import express, { type ErrorRequestHandler, type Request, type Response } from "express";
import { ChatRequestSchema, PlaygroundChatRequestSchema, ErrorSchema, TransportHeadersSchema, CONTRACT_VERSION, MAX_BODY_BYTES, type ContractError } from "@chatto/shared/ai-contract";
import { hasValidServiceToken } from "./service-auth";
import { productionServiceCredentialsValid } from "./service-token-policy";
import { assertLocalOnlyConfiguration, localRuntimeEnabled } from "./modules/llm";
import { OllamaClient } from "./modules/llm/ollama-client";
import { operationControl, RequestBudget } from "./request-budget";
import { QaAdmission, QaCapacityExceeded } from "./modules/qa/admission";
import { HttpKnowledgeBackend } from "./modules/qa/backend";
import { QaEngine } from "./modules/qa/engine";
import { traceContent, traceEvent, withAiTrace } from "@chatto/shared/ai-trace";

type ErrorCode = ContractError["error"]["code"];
function fail(response: Response, status: number, code: ErrorCode): void {
  response.status(status).json(ErrorSchema.parse({ schema_version: CONTRACT_VERSION, error: {
    code, request_id: null, execution_id: null, retryable: false,
  } }));
}
export function createApp(): express.Express {
  assertLocalOnlyConfiguration();
  const app = express();
  const runtimeEnabled = localRuntimeEnabled();
  const ollama = runtimeEnabled ? new OllamaClient() : undefined;
  const engine = ollama ? new QaEngine(ollama) : undefined;
  const admission = new QaAdmission();
  let modelReadinessUntil = 0;
  app.disable("x-powered-by");
  app.get("/health", (_request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const enabled = runtimeEnabled && Boolean(process.env.AI_SERVICE_TOKEN?.trim() && process.env.INTERNAL_SERVICE_TOKEN?.trim()) &&
      productionServiceCredentialsValid();
    response.json({ status: "ok", ready: enabled && modelReadinessUntil > Date.now(), execution_enabled: enabled });
  });
  app.use((request, response, next) => {
    response.setHeader("Cache-Control", "private, no-store");
    if (!process.env.AI_SERVICE_TOKEN?.trim() || !productionServiceCredentialsValid()) {
      fail(response, 503, "DEPENDENCY_UNAVAILABLE"); return;
    }
    if (!hasValidServiceToken(request)) { fail(response, 401, "UNAUTHORIZED"); return; }
    const origin = request.get("origin");
    const allowed = (process.env.AI_ALLOWED_ORIGINS ?? "").split(",").map(value => value.trim()).filter(Boolean);
    if (origin && !allowed.includes(origin)) { fail(response, 403, "SCOPE_FORBIDDEN"); return; }
    next();
  });
  app.use(express.json({ limit: MAX_BODY_BYTES, strict: true, inflate: false }));
  app.get("/readiness", async (_request, response) => {
    if (!ollama || !process.env.INTERNAL_SERVICE_TOKEN?.trim()) {
      fail(response, 503, "DEPENDENCY_UNAVAILABLE"); return;
    }
    const probe = operationControl(1500);
    try {
      const ready = await ollama.hasRequiredModels(probe.signal).catch(() => false);
      modelReadinessUntil = ready ? Date.now() + 15000 : 0;
      if (ready) response.json({ status: "ok", ready: true, execution_enabled: true });
      else fail(response, 503, "MODEL_UNAVAILABLE");
    } finally { probe.dispose(); }
  });
  const chat = async (request: Request, response: Response): Promise<void> => {
    const raw: unknown = request.body;
    if (typeof raw !== "object" || raw === null || !("schema_version" in raw) || raw.schema_version !== CONTRACT_VERSION) {
      fail(response, 400, "CONTRACT_UNSUPPORTED"); return;
    }
    const parsed = request.path==="/local/playground" ? PlaygroundChatRequestSchema.safeParse(raw) : ChatRequestSchema.safeParse(raw);
    if (!parsed.success) { fail(response, 400, "INVALID_REQUEST"); return; }
    const headers = TransportHeadersSchema.safeParse(Object.fromEntries([
      "x-request-id", "x-merchant-id", "x-ai-execution-id", "x-ai-execution-capability", "x-ai-owner-fence", "x-ai-worker-id",
    ].map(key => [key, request.get(key)])));
    if (!headers.success) { fail(response, 400, "INVALID_REQUEST"); return; }
    const input = parsed.data, owner = input.execution.owner, h = headers.data;
    if (h["x-request-id"] !== input.request_id || h["x-merchant-id"] !== input.merchant_id ||
      h["x-ai-execution-id"] !== input.execution.id || h["x-ai-owner-fence"] !== owner.owner_fence || h["x-ai-worker-id"] !== owner.worker_id) {
      fail(response, 403, "SCOPE_FORBIDDEN"); return;
    }
    if (!["/local/chat","/local/playground"].includes(request.path) || !engine || input.response_class !== "merchant_qa" ||
      !process.env.INTERNAL_SERVICE_TOKEN?.trim()) {
      fail(response, 503, "DEPENDENCY_UNAVAILABLE"); return;
    }
    const budget = new RequestBudget(input.execution.deadline_at_ms, input.purpose==="ai_playground"?45000:30000);
    let release: (() => void) | undefined;
    const disconnected = () => { if (!response.writableEnded) budget.cancel(); };
    response.once("close", disconnected);
    try {
      release = await admission.acquire(budget.signal,input.purpose!=="ai_playground");
      budget.signal.throwIfAborted();
      const backend = new HttpKnowledgeBackend(input, h);
      await backend.authorize(budget.signal);
      await withAiTrace({ traceId: input.request_id, merchantId: input.merchant_id,
        conversationId: input.conversation_id, messageId: input.message.id, executionId: input.execution.id }, "ai-service", async () => {
        traceEvent("ai_service_context", () => ({ purpose: input.purpose,
          context: traceContent("context", () => ({ ai_context: input.ai_context, policy: input.policy,
            ai_options: input.ai_options, message: input.message })), provenance: "authorized LocalQaRequest from backend" }));
        const result = await engine.answer(input, backend, budget);
        if (!response.destroyed) response.json(result);
      }, false);
    } catch (error) {
      const code = error instanceof QaCapacityExceeded ? "CAPACITY_EXCEEDED"
        : budget.signal.aborted ? "DEADLINE_EXCEEDED" : "DEPENDENCY_UNAVAILABLE";
      if (!response.destroyed) fail(response, 503, code);
    } finally {
      response.removeListener("close", disconnected);
      budget.dispose();
      release?.();
    }
  };
  app.post(["/local/chat", "/local/playground", "/mcp/chat", "/ai/chat", "/mock-reply"], chat);
  app.use((_request, response) => fail(response, 503, "DEPENDENCY_UNAVAILABLE"));
  const errors: ErrorRequestHandler = (_error, _request, response, _next) => {
    fail(response, 400, "INVALID_REQUEST");
  };
  app.use(errors);
  return app;
}
