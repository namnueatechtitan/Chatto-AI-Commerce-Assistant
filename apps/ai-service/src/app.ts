import express, { type ErrorRequestHandler, type Request, type Response } from "express";
import { ChatRequestSchema, ErrorSchema, TransportHeadersSchema, CONTRACT_VERSION, MAX_BODY_BYTES, type ContractError } from "@chatto/shared/ai-contract";
import { hasValidServiceToken } from "./service-auth";
import { productionServiceCredentialsValid } from "./service-token-policy";
import { assertLocalOnlyConfiguration } from "./modules/llm";

type ErrorCode = ContractError["error"]["code"];
function fail(response: Response, status: number, code: ErrorCode): void {
  response.status(status).json(ErrorSchema.parse({ schema_version: CONTRACT_VERSION, error: {
    code, request_id: null, execution_id: null, retryable: false,
  } }));
}
// No pipeline, model transport, SDK registry or Backend client is imported here.
export function createApp(): express.Express {
  assertLocalOnlyConfiguration();
  const app = express();
  app.disable("x-powered-by");
  app.get("/health", (_request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.json({ status: "ok", ready: false, execution_enabled: false });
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
  const chat = (request: Request, response: Response): void => {
    const raw: unknown = request.body;
    if (typeof raw !== "object" || raw === null || !("schema_version" in raw) || raw.schema_version !== CONTRACT_VERSION) {
      fail(response, 400, "CONTRACT_UNSUPPORTED"); return;
    }
    const parsed = ChatRequestSchema.safeParse(raw);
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
    // Shape/equality does not authenticate the capability. P3?P5 remain unavailable.
    fail(response, 503, "DEPENDENCY_UNAVAILABLE");
  };
  app.post(["/mcp/chat", "/ai/chat", "/mock-reply"], chat);
  app.use((_request, response) => fail(response, 503, "DEPENDENCY_UNAVAILABLE"));
  const errors: ErrorRequestHandler = (_error, _request, response, _next) => {
    fail(response, 400, "INVALID_REQUEST");
  };
  app.use(errors);
  return app;
}
