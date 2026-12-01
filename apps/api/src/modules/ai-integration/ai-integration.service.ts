import { BadGatewayException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { LocalQaResponseSchema, type LocalQaResponse } from "@chatto/shared/ai-contract";
import { configuredServiceToken } from "../../auth/service-token";
import { LocalAiAuthorityService, type LocalLineChatInput } from "./local-ai-authority.service";

@Injectable()
export class AiIntegrationService {
  constructor(private readonly authority: LocalAiAuthorityService) {}

  async chat(job: LocalLineChatInput): Promise<LocalQaResponse> {
    if (process.env.AI_RUNTIME_ENABLED !== "true") throw new ServiceUnavailableException("Local AI is disabled");
    const serviceToken = configuredServiceToken("AI_SERVICE_TOKEN");
    const workDeadline = new Date(Date.now() + this.workBudget());
    const { request, headers } = await this.authority.issue(job, workDeadline);
    const budget = workDeadline.getTime() - Date.now();
    if (budget <= 0) throw new ServiceUnavailableException("Local AI deadline expired");
    try {
      const base = new URL(process.env.AI_SERVICE_BASE_URL ?? "http://127.0.0.1:5000");
      if (base.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]", "ai-service", "host.docker.internal"].includes(base.hostname) ||
        base.pathname !== "/" || base.username || base.password || base.search || base.hash) throw new Error("Invalid local AI URL");
      const url = new URL("/local/chat", base);
      const response = await fetch(url, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(budget),
        headers: { ...headers, Authorization: `Bearer ${serviceToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      if (!response.ok) throw new Error("AI service unavailable");
      const result = LocalQaResponseSchema.parse(await response.json());
      if (result.execution_id !== request.execution.id || result.request_id !== job.eventId || result.merchant_id !== job.merchantId ||
        result.conversation_id !== job.conversationId || result.message_id !== job.messageId || Date.now() >= workDeadline.getTime()) {
        throw new Error("Invalid AI response identity");
      }
      return result;
    } catch {
      throw new BadGatewayException("Local AI could not complete the reply");
    }
  }

  private workBudget(): number {
    const configured = Number(process.env.AI_SERVICE_TIMEOUT_MS);
    return Number.isInteger(configured) && configured >= 1000 && configured <= 45000 ? configured : 32000;
  }
}
