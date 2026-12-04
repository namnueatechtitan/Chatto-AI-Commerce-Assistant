import { BadRequestException, HttpException, Injectable, Optional, ServiceUnavailableException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { AiIntegrationService } from "../ai-integration/ai-integration.service";
import { LocalAiAuthorityService } from "../ai-integration/local-ai-authority.service";
import { LineProviderAdapter } from "../merchant-line/line-provider.adapter";
import { LineChannelRuntimeService, TrustedLineChannel } from "./line-channel-runtime.service";
import { activeAiEpoch } from "../merchant-activation/activation-readiness";
import { LineCustomerProfileService, ProfileIdentity } from "../line-profiles/line-customer-profile.service";
import type { LineWebhookEvent, LineWebhookHandleResult, LineWebhookTextMessageEvent } from "./types/line-webhook.types";
import { bindAiTrace, traceContent, traceError, traceEvent, withAiTrace } from "@chatto/shared/ai-trace";

interface LineJob extends TrustedLineChannel {
  eventId: string;
  customerId: string;
  conversationId: string;
  messageId: string;
  activationEpoch: string;
}

// Qualify provider IDs by channel in the existing global unique column.
export function scopedLineEventId(channelId: string, event: LineWebhookEvent): string {
  const identity = event.webhookEventId || JSON.stringify({ type: event.type, timestamp: event.timestamp,
    source: event.source, messageId: "message" in event ? (event.message as { id?: string })?.id : undefined });
  return "line_" + createHash("sha256").update(JSON.stringify([channelId.toLowerCase(), identity])).digest("hex");
}

@Injectable()
export class LineWebhooksService {
  constructor(private readonly prisma: PrismaService, private readonly runtime: LineChannelRuntimeService,
    private readonly ai: AiIntegrationService, private readonly provider: LineProviderAdapter,
    private readonly authority: LocalAiAuthorityService,
    @Optional() private readonly profiles?: LineCustomerProfileService) {}

  // Retire the global-secret/default-merchant route; preserve historical rows.
  async handleWebhook(..._legacy: unknown[]): Promise<LineWebhookHandleResult> {
    throw new ServiceUnavailableException("Use the verified channel-specific LINE webhook URL");
  }

  async receive(channelId: string, signature: string | undefined, rawBody: Buffer | undefined): Promise<LineWebhookHandleResult> {
    try { return await this.receiveVerified(channelId, signature, rawBody); }
    catch (error) {
      if (error instanceof HttpException) throw error;
      // Nest's default 500 logger can print Prisma argument dumps containing text.
      throw new ServiceUnavailableException("LINE processing is temporarily unavailable");
    }
  }

  private async receiveVerified(channelId: string, signature: string | undefined, rawBody: Buffer | undefined): Promise<LineWebhookHandleResult> {
    const authenticated = await this.runtime.authenticate(channelId, signature, rawBody);
    let body: { events: LineWebhookEvent[]; destination?: string };
    try { body = JSON.parse(rawBody!.toString("utf8")) as typeof body; }
    catch { throw new BadRequestException("Invalid LINE webhook payload"); }
    if (!body || !Array.isArray(body.events) || body.events.length > 100 || body.events.some(event => !this.validEvent(event)))
      throw new BadRequestException("Invalid LINE webhook payload");
    // Includes LINE Console's signed events:[] readiness probe.
    const context = await this.runtime.accept(authenticated, body.destination);
    const result: LineWebhookHandleResult = { ok: true, receivedEvents: body.events.length,
      processedEvents: 0, ignoredEvents: 0, duplicateEvents: 0 };
    for (const event of body.events) {
      await withAiTrace({ traceId: scopedLineEventId(context.channelId, event), merchantId: context.merchantId }, "api", async () => {
      traceEvent("incoming_line_webhook", () => ({ event_type: event.type,
        provider_timestamp: new Date(event.timestamp).toISOString(),
        customer_message: this.textEvent(event) ? traceContent("context", () => event.message.text) : null,
        channel_id: context.channelId, authenticated: true }));
      const outcome = await this.ingest(context, event);
      if (outcome === "duplicate") result.duplicateEvents++;
      else if (!outcome) result.ignoredEvents++;
      else {
        result.processedEvents++;
        // Await bounded AI I/O instead of leaving an untracked background task.
        await this.respond(outcome, event as LineWebhookTextMessageEvent);
      }
      });
    }
    return result;
  }

  private validEvent(event: LineWebhookEvent): boolean {
    return Boolean(event && typeof event === "object" && typeof event.type === "string" && event.type.length <= 100 &&
      Number.isFinite(event.timestamp) && event.timestamp >= 0 && event.timestamp <= 8640000000000000 &&
      event.source && typeof event.source.type === "string" &&
      (event.webhookEventId === undefined || typeof event.webhookEventId === "string" && event.webhookEventId.length > 0 && event.webhookEventId.length <= 255));
  }

  private textEvent(event: LineWebhookEvent): event is LineWebhookTextMessageEvent {
    if (event.type !== "message" || event.source.type !== "user") return false;
    const message = event.message as { type?: unknown; id?: unknown; text?: unknown } | undefined;
    return Boolean(message?.type === "text" && typeof message.id === "string" && message.id.length > 0 && message.id.length <= 255 &&
      typeof message.text === "string" && message.text.trim().length > 0 && message.text.length <= 10000 && typeof event.replyToken === "string" &&
      event.replyToken.length > 0 && event.replyToken.length <= 255 && typeof event.source.userId === "string" &&
      event.source.userId.length > 0 && event.source.userId.length <= 255 && event.mode !== "standby");
  }

  private async ingest(context: TrustedLineChannel, event: LineWebhookEvent): Promise<LineJob | "duplicate" | null> {
    const started = Date.now();
    const eventId = scopedLineEventId(context.channelId, event);
    let profile: ProfileIdentity | undefined;
    let reason = "UNSUPPORTED_EVENT";
    let resolution: Record<string, unknown> = {};
    const result = await this.runtime.locked(context, async db => {
      const previous = await db.lineWebhookEvent.findUnique({ where: { webhookEventId: eventId } });
      if (previous) {
        reason = "DUPLICATE_EVENT";
        if (previous.merchantId !== context.merchantId || previous.channelId !== context.channelId)
          throw new BadRequestException("Invalid LINE event relationship");
        await db.lineWebhookEvent.updateMany({ where: { id: previous.id, merchantId: context.merchantId, channelId: context.channelId }, data: { isDuplicate: true } });
        return "duplicate";
      }
      await db.lineWebhookEvent.create({ data: { merchantId: context.merchantId, channelId: context.channelId,
        webhookEventId: eventId, eventType: event.type,
        rawPayload: { version: 1, revision: context.revision, phase: "received" } } });
      if (!this.textEvent(event)) {
        await db.lineWebhookEvent.update({ where: { webhookEventId: eventId, merchantId: context.merchantId },
          data: { processedAt: new Date(), rawPayload: { version: 1, revision: context.revision, phase: "ignored" } } });
        return null;
      }
      let customer = await db.customer.findUnique({ where: { channelId_externalUserId: {
        channelId: context.channelId, externalUserId: event.source.userId } } });
      if (customer && customer.merchantId !== context.merchantId) throw new BadRequestException("Invalid LINE channel relationships");
      customer ??= await db.customer.create({ data: { merchantId: context.merchantId, channelId: context.channelId, externalUserId: event.source.userId } });
      profile = { merchantId: context.merchantId, channelId: context.channelId, customerId: customer.id };
      let conversation = await db.conversation.findFirst({ where: { merchantId: context.merchantId, customerId: customer.id,
        channelId: context.channelId, mainConversationId: null,
        customer: { merchantId: context.merchantId, channelId: context.channelId }, channel: { merchantId: context.merchantId } } });
      conversation ??= await db.conversation.create({ data: { merchantId: context.merchantId, customerId: customer.id,
        channelId: context.channelId, status: "AI_ACTIVE", lastMessageAt: new Date(event.timestamp) } });
      const existingMessage = await db.message.findFirst({ where: { merchantId: context.merchantId,
        externalMessageId: event.message.id, senderType: "CUSTOMER", conversation: { merchantId: context.merchantId, channelId: context.channelId } }, select: { id: true } });
      if (existingMessage) {
        reason = "DUPLICATE_MESSAGE";
        await db.lineWebhookEvent.update({ where: { webhookEventId: eventId, merchantId: context.merchantId },
          data: { isDuplicate: true, processedAt: new Date(), rawPayload: { version: 1, revision: context.revision, phase: "duplicate_message" } } });
        return "duplicate";
      }
      // Keep the same room on a new interaction. Never override human/handover state.
      if (!customer.isBlocked && ["RESOLVED", "CLOSED"].includes(conversation.status)) {
        conversation = await db.conversation.update({ where: { id: conversation.id, merchantId: context.merchantId },
          data: { status: "AI_ACTIVE", ownerType: null, assignedStaffId: null, controlRevision: { increment: 1 } } });
      }
      const message = await db.message.create({ data: { merchantId: context.merchantId, conversationId: conversation.id,
        senderType: "CUSTOMER", messageType: "TEXT", content: event.message.text, externalMessageId: event.message.id,
        createdAt: new Date(event.timestamp),
        metadata: { line: { sourceWebhookEventId: eventId } } } });
      resolution = { conversation_id: conversation.id, message_id: message.id,
        conversation_status: conversation.status, customer_blocked: customer.isBlocked };
      // The database trigger advances canonical activity with greatest(old, timestamp).
      if (customer.isBlocked || conversation.status !== "AI_ACTIVE") {
        reason = customer.isBlocked ? "CUSTOMER_BLOCKED" : "CONVERSATION_NOT_AI_ACTIVE";
        await db.lineWebhookEvent.update({ where: { webhookEventId: eventId, merchantId: context.merchantId },
          data: { processedAt: new Date(), rawPayload: { version: 1, revision: context.revision, phase: "human_or_blocked" } } });
        return null;
      }
      const activationEpoch = await activeAiEpoch(db, context.merchantId);
      if (!activationEpoch) {
        reason = "AI_DISABLED";
        await this.markAiDisabled(db, context, eventId);
        return null;
      }
      reason = "AI_ELIGIBLE";
      return { ...context, eventId, customerId: customer.id, conversationId: conversation.id, messageId: message.id, activationEpoch };
    });
    bindAiTrace({ conversationId: typeof resolution.conversation_id === "string" ? resolution.conversation_id : undefined,
      messageId: typeof resolution.message_id === "string" ? resolution.message_id : undefined });
    traceEvent("tenant_resolution", () => ({ merchant_id: context.merchantId, store_id: context.merchantId,
      store_id_source: "Merchant.id (same tenant identifier)", resolution: "verified_channel_row",
      ...resolution, ai_eligible: Boolean(result && result !== "duplicate"), reason, duration_ms: Date.now() - started }));
    // Schedule only after commit; a profile outage never holds the webhook/AI lock.
    if (profile) this.profiles?.schedule(profile);
    return result;
  }

  private async ownedJob(db: Prisma.TransactionClient, job: LineJob, handover = false) {
    const event = await db.lineWebhookEvent.findFirst({ where: { webhookEventId: job.eventId, merchantId: job.merchantId, channelId: job.channelId } });
    const message = await db.message.findFirst({ where: { id: job.messageId, merchantId: job.merchantId, conversationId: job.conversationId,
      senderType: "CUSTOMER", conversation: { merchantId: job.merchantId, channelId: job.channelId, customerId: job.customerId,
        mainConversationId: null,
        status: handover ? "HANDOVER_REQUESTED" : "AI_ACTIVE",
        customer: { merchantId: job.merchantId, channelId: job.channelId, isBlocked: false }, channel: { merchantId: job.merchantId } } } });
    const metadata = message?.metadata as { line?: { sourceWebhookEventId?: unknown } } | null;
    if (!event || event.processedAt || !message || metadata?.line?.sourceWebhookEventId !== job.eventId ||
      (event.rawPayload as { revision?: unknown })?.revision !== job.revision)
      throw new BadRequestException("Invalid LINE processing context");
    return { event, message };
  }

  private markAiDisabled(db: Prisma.TransactionClient, context: TrustedLineChannel, eventId: string) {
    return db.lineWebhookEvent.update({ where: { webhookEventId: eventId, merchantId: context.merchantId, channelId: context.channelId },
      data: { processedAt: new Date(), rawPayload: { version: 1, revision: context.revision, phase: "ai_disabled" } } });
  }

  private async respond(job: LineJob, input: LineWebhookTextMessageEvent): Promise<void> {
    try {
      const claimed = await this.runtime.locked(job, async db => {
        const { event } = await this.ownedJob(db, job);
        if ((event.rawPayload as { phase?: unknown }).phase !== "received") return null;
        if (process.env.LINE_REPLY_ENABLED !== "true" || process.env.AI_RUNTIME_ENABLED !== "true" ||
          await activeAiEpoch(db, job.merchantId) !== job.activationEpoch) {
          await this.markAiDisabled(db, job, job.eventId);
          return null;
        }
        await db.lineWebhookEvent.update({ where: { id: event.id, merchantId: job.merchantId },
          data: { rawPayload: { version: 1, revision: job.revision, phase: "ai_started" } } });
        return true;
      });
      if (!claimed) {
        traceEvent("ai_ineligible", () => ({ reason: "RUNTIME_FLAG_OR_ACTIVATION_CHANGED_OR_EVENT_ALREADY_CLAIMED" }));
        return;
      }
      const response = await this.ai.chat(job);
      const lineMetadata = { sourceWebhookEventId: job.eventId, channelId: job.channelId, credentialRevision: job.revision };
      const aiMetadata = { requestId: response.request_id, executionId: response.execution_id,
        decision: response.decision, route: response.route, generation: response.generation };
      const outbound = await this.runtime.locked(job, async db => {
        await this.ownedJob(db, job);
        // Pause during an in-flight LLM call suppresses both reservation and delivery.
        if (await activeAiEpoch(db, job.merchantId) !== job.activationEpoch) {
          traceEvent("line_reply", () => ({ status: "suppressed", reason: "ACTIVATION_CHANGED" }));
          await this.authority.fail(job.merchantId, job.eventId, db, "suppressed");
          await this.markAiDisabled(db, job, job.eventId);
          return null;
        }
        if (!await this.authority.reserve(db, job, response)) {
          traceEvent("line_reply", () => ({ status: "suppressed", reason: "AUTHORITY_HANDOVER_RESERVATION", decision: response.decision }));
          await db.lineWebhookEvent.update({ where: { webhookEventId: job.eventId, merchantId: job.merchantId },
            data: { processedAt: new Date(), rawPayload: { version: 1, revision: job.revision, phase: "handover" } } });
          return null;
        }
        traceEvent("line_response_authorized", () => ({ decision: response.decision, route: response.route,
          knowledge_version: response.knowledge_version, authority_reservation: "accepted" }));
        const message = await db.message.create({ data: { merchantId: job.merchantId, conversationId: job.conversationId,
          senderType: "AI", messageType: "TEXT", content: response.reply.text.slice(0, 5000),
          metadata: { line: { ...lineMetadata, delivery: "reserved" }, ai: aiMetadata } } });
        // Commit intent before sending. A crash/timeout cannot trigger an automatic
        // second reply. Ambiguous deliveries require operator reconciliation.
        await db.lineWebhookEvent.update({ where: { webhookEventId: job.eventId, merchantId: job.merchantId },
          data: { rawPayload: { version: 1, revision: job.revision, phase: "reply_reserved" } } });
        return message;
      });
      if (!outbound) return;
      await this.runtime.locked(job, async (db, channel) => {
        const { event } = await this.ownedJob(db, job, response.decision === "handover");
        if ((event.rawPayload as { phase?: unknown }).phase !== "reply_reserved") return;
        if (await activeAiEpoch(db, job.merchantId) !== job.activationEpoch || !await this.authority.deliverable(db, job, response)) {
          traceEvent("line_reply", () => ({ status: "suppressed", reason: "ACTIVATION_OR_DELIVERY_AUTHORITY_CHANGED" }));
          await db.message.update({ where: { id: outbound.id, merchantId: job.merchantId },
            data: { metadata: { line: { ...lineMetadata, delivery: "suppressed" }, ai: aiMetadata } } });
          await this.authority.delivery(db, response.execution_id, "suppressed");
          await this.markAiDisabled(db, job, job.eventId);
          return;
        }
        await this.authority.delivery(db, response.execution_id, "sending");
        const replyStarted = Date.now();
        traceEvent("line_reply_request", () => ({ final_response: traceContent("context", () => outbound.content),
          transport: "LINE Messaging API reply", execution_id: response.execution_id }));
        const delivery = await this.provider.reply(this.runtime.accessToken(channel), input.replyToken, outbound.content);
        traceEvent("line_reply", () => ({ status: delivery.outcome, http_status: delivery.statusCode ?? null,
          duration_ms: Date.now() - replyStarted, response_timestamp: new Date().toISOString(),
          final_response: traceContent("context", () => outbound.content),
          success: delivery.outcome === "delivered", meaning: "LINE API accepted; customer read receipt unavailable" }));
        await this.authority.delivery(db, response.execution_id, delivery.outcome);
        // Definitive provider authentication failure invalidates this revision's
        // readiness. Keep the ownership reservation until explicit disconnect.
        if (delivery.statusCode === 401) {
          await db.channel.update({ where: { id: channel.id, merchantId: job.merchantId }, data: {
            status: "ERROR", isConnected: false, credentialsVerifiedAt: null, webhookVerifiedAt: null,
            credentialRevision: { increment: 1 },
          } });
        }
        await db.message.update({ where: { id: outbound.id, merchantId: job.merchantId },
          data: { metadata: { line: { ...lineMetadata, delivery: delivery.outcome,
            ...(delivery.statusCode ? { statusCode: delivery.statusCode } : {}) }, ai: aiMetadata } } });
        await db.lineWebhookEvent.update({ where: { id: event.id, merchantId: job.merchantId },
          data: { processedAt: new Date(), rawPayload: { version: 1, revision: job.revision, phase: delivery.outcome } } });
      });
    } catch (error) {
      traceError("line_processing_error", error);
      // Never log customer text or provider errors. Reserved replies remain
      // uncertain for reconciliation; failed/stale AI requests are not repeated.
      await this.authority.fail(job.merchantId, job.eventId).catch(() => undefined);
      await this.prisma.lineWebhookEvent.updateMany({ where: { webhookEventId: job.eventId, merchantId: job.merchantId,
        channelId: job.channelId, processedAt: null, rawPayload: { path: ["phase"], equals: "ai_started" } },
        data: { processedAt: new Date(), rawPayload: { version: 1, revision: job.revision, phase: "failed_or_stale" } } }).catch(() => undefined);
    }
  }
}
