import {
  ErrorSchema,
  MAX_BODY_BYTES,
  type LocalQaRequest,
  type TransportHeaders,
} from "@chatto/shared/ai-contract";
import {
  LocalQaAuthorizationSchema,
  LocalQaAuthorizeSchema,
  LocalQaQueryRequestSchema,
  LocalQaQuerySchema,
  LocalQaSnapshotRequestSchema,
  LocalQaSnapshotSchema,
  LocalQaVersionSchema,
} from "@chatto/shared/ai-contract";
import { readBoundedJson } from "../../bounded-json";
import { configuredServiceToken } from "../../service-auth";
import { traceContent, traceEvent } from "@chatto/shared/ai-trace";

export class BackendCallbackError extends Error {
  constructor(readonly status: number, readonly code?: string) { super("BACKEND_CALLBACK_FAILED"); }
}

export class HttpKnowledgeBackend {
  private readonly baseUrl: URL;

  constructor(private readonly request: LocalQaRequest, private readonly headers: TransportHeaders) {
    const url = new URL(process.env.INTERNAL_API_BASE_URL ?? "http://127.0.0.1:4000");
    if (url.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]", "api", "host.docker.internal"].includes(url.hostname) ||
      url.pathname !== "/" || url.username || url.password || url.search || url.hash) {
      throw new Error("Invalid internal API URL");
    }
    this.baseUrl = url;
  }

  async authorize(signal: AbortSignal): Promise<void> {
    LocalQaAuthorizationSchema.parse(await this.callback("authorize",
      LocalQaAuthorizeSchema.parse({ request_digest: this.request.execution.request_digest }), signal));
  }

  async version(signal: AbortSignal): Promise<string> {
    const response = LocalQaVersionSchema.parse(await this.callback("version", {}, signal));
    this.assertMerchant(response.merchant_id);
    traceEvent("knowledge_version", () => ({ version: response.version, provenance: "MerchantKnowledgeRevision via authenticated callback" }));
    return response.version;
  }

  async snapshot(version: string, signal: AbortSignal) {
    const response = LocalQaSnapshotSchema.parse(await this.callback("snapshot",
      LocalQaSnapshotRequestSchema.parse({ version }), signal));
    this.assertMerchant(response.merchant_id);
    this.assertMerchant(response.products.merchant_id);
    this.assertMerchant(response.knowledge_base.merchant_id);
    if (response.version !== version ||
      response.products.products.some(product => product.merchant_id !== response.merchant_id) ||
      response.knowledge_base.knowledge_base.some(document => document.merchant_id !== response.merchant_id)) {
      throw new Error("STALE_OR_MISMATCHED_KNOWLEDGE");
    }
    traceEvent("knowledge_snapshot", () => ({ version, provenance: "LocalKnowledgeService: active merchant products / FAQ / store_profile",
      product_count: response.products.products.length, knowledge_count: response.knowledge_base.knowledge_base.length,
      snapshot: traceContent("retrieval", () => response) }));
    return response;
  }

  async query(sql: string, version: string, signal: AbortSignal) {
    const response = LocalQaQuerySchema.parse(await this.callback("query",
      LocalQaQueryRequestSchema.parse({ sql, version }), signal));
    this.assertMerchant(response.merchant_id);
    if (response.version !== version) throw new Error("STALE_KNOWLEDGE");
    traceEvent("readonly_query_result", () => ({ version, tenant_filter: this.request.merchant_id,
      sql: traceContent("context", () => sql), result: traceContent("retrieval", () => response),
      provenance: "ReadonlyQueryService + compileReadonlyQuery + tenant-bound projection" }));
    return response;
  }

  private assertMerchant(merchantId: string): void {
    if (merchantId !== this.request.merchant_id) throw new Error("TENANT_SCOPE_MISMATCH");
  }

  private async callback(path: "authorize" | "version" | "snapshot" | "query", body: object, signal: AbortSignal): Promise<unknown> {
    const response = await fetch(new URL(`/internal/ai/local/${path}`, this.baseUrl), {
      method: "POST",
      headers: {
        ...this.headers,
        authorization: `Bearer ${configuredServiceToken("INTERNAL_SERVICE_TOKEN")}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      redirect: "error",
      cache: "no-store",
      signal,
    });
    if (!response.ok) {
      const data = await readBoundedJson(response, 16 * 1024).catch(() => undefined);
      const parsed = ErrorSchema.safeParse(data);
      throw new BackendCallbackError(response.status, parsed.success ? parsed.data.error.code : undefined);
    }
    return readBoundedJson(response, MAX_BODY_BYTES);
  }
}
