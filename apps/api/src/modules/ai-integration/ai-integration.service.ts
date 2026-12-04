import { BadGatewayException, GatewayTimeoutException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { LocalQaResponseSchema, type LocalQaResponse, type LocalQaRequest, type PlaygroundChatRequest, type TransportHeaders } from "@chatto/shared/ai-contract";
import { configuredServiceToken } from "../../auth/service-token";
import { LocalAiAuthorityService, type LocalLineChatInput } from "./local-ai-authority.service";
import { bindAiTrace, traceContent, traceError, traceEvent, withAiTrace } from "@chatto/shared/ai-trace";

@Injectable()
export class AiIntegrationService {
  constructor(private readonly authority: LocalAiAuthorityService) {}

  async chat(job: LocalLineChatInput): Promise<LocalQaResponse> {
    return withAiTrace({ traceId: job.eventId, merchantId: job.merchantId,
      conversationId: job.conversationId, messageId: job.messageId }, "api", async () => {
    if (process.env.AI_RUNTIME_ENABLED !== "true") throw new ServiceUnavailableException("Local AI is disabled");
    const workDeadline = new Date(Date.now() + this.workBudget());
    const { request, headers } = await this.authority.issue(job, workDeadline);
    return this.execute(request,headers);
    });
  }

  playground(request:PlaygroundChatRequest,headers:TransportHeaders,signal:AbortSignal){
    return this.execute(request,headers,signal);
  }

  private async execute(request:LocalQaRequest,headers:TransportHeaders,signal?:AbortSignal):Promise<LocalQaResponse>{
    return withAiTrace({ traceId: request.request_id, merchantId: request.merchant_id,
      conversationId: request.conversation_id, messageId: request.message.id, executionId: request.execution.id }, "api", async () => {
    bindAiTrace({ executionId: request.execution.id });
    if(process.env.AI_RUNTIME_ENABLED!=="true")throw new ServiceUnavailableException("Local AI is disabled");
    const serviceToken=configuredServiceToken("AI_SERVICE_TOKEN");
    const budget = request.execution.deadline_at_ms - Date.now();
    if (budget <= 0) throw new ServiceUnavailableException("Local AI deadline expired");
    try {
      const base = new URL(process.env.AI_SERVICE_BASE_URL ?? "http://127.0.0.1:5000");
      if (base.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]", "ai-service", "host.docker.internal"].includes(base.hostname) ||
        base.pathname !== "/" || base.username || base.password || base.search || base.hash) throw new Error("Invalid local AI URL");
      const url = new URL(request.purpose==="ai_playground"?"/local/playground":"/local/chat", base);
      traceEvent("backend_context", () => ({ purpose: request.purpose, endpoint: url.origin + url.pathname,
        context: traceContent("context", () => ({ ai_context: request.ai_context, policy: request.policy,
          ai_options: request.ai_options, message: request.message })),
        provenance: "LocalAiAuthorityService.issue/issuePlayground: database message, bounded history, MerchantAiSettingsService, AiPolicyResolver" }));
      const response = await fetch(url, {
        method: "POST", redirect: "error", signal: signal?AbortSignal.any([signal,AbortSignal.timeout(budget)]):AbortSignal.timeout(budget),
        headers: { ...headers, Authorization: `Bearer ${serviceToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      if (!response.ok){const body=await response.json().catch(()=>null) as {error?:{code?:string}}|null;
        traceEvent("ai_service_rejected", () => ({ http_status: response.status,
          reason_code: ["CAPACITY_EXCEEDED", "DEADLINE_EXCEEDED", "DEPENDENCY_UNAVAILABLE", "UNAUTHORIZED", "SCOPE_FORBIDDEN", "INVALID_REQUEST", "MODEL_UNAVAILABLE"].includes(body?.error?.code ?? "") ? body!.error!.code : "UNAVAILABLE" }));
        if(body?.error?.code==="CAPACITY_EXCEEDED")throw new ServiceUnavailableException({code:"AI_BUSY",message:"AI is busy"});throw new Error("AI service unavailable");}
      const result = LocalQaResponseSchema.parse(await response.json());
      if (result.execution_id !== request.execution.id || result.request_id !== request.request_id || result.merchant_id !== request.merchant_id ||
        result.conversation_id !== request.conversation_id || result.message_id !== request.message.id || Date.now() >= request.execution.deadline_at_ms) {
        throw new Error("Invalid AI response identity");
      }
      traceEvent("backend_response_validation", () => ({ identity_valid: true, deadline_valid: true,
        decision: result.decision, route: result.route, reason_code: result.reason_code,
        response: traceContent("context", () => result) }));
      return result;
    } catch(error) {
      traceError("ai_transport_error", error);
      if(error instanceof ServiceUnavailableException)throw error;
      if(error instanceof Error&&["TimeoutError","AbortError"].includes(error.name))throw new GatewayTimeoutException({code:"AI_TIMEOUT",message:"Local AI timed out"});
      throw new BadGatewayException("Local AI could not complete the reply");
    }
    });
  }

  private workBudget(): number {
    const configured = Number(process.env.AI_SERVICE_TIMEOUT_MS);
    return Number.isInteger(configured) && configured >= 1000 && configured <= 45000 ? configured : 32000;
  }
}
