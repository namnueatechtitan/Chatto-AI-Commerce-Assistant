import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { type AiExecution, type AiPlaygroundSession, type Prisma } from "@prisma/client";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import {
  canonicalHash, CONTRACT_VERSION, HistorySchema, MerchantChatRequestSchema, PlaygroundChatRequestSchema, requestDigest, TransportHeadersSchema,
  type History, type LocalQaResponse, type MerchantChatRequest, type PlaygroundChatRequest, type Policy, type TransportHeaders,
} from "@chatto/shared/ai-contract";
import { assertServiceToken } from "../../auth/service-token";
import { PrismaService } from "../../prisma/prisma.service";
import { activeAiEpoch } from "../merchant-activation/activation-readiness";
import { AiPolicyResolver } from "../merchant-ai-settings/ai-policy.resolver";
import { MerchantAiSettingsService } from "../merchant-ai-settings/merchant-ai-settings.service";
import type { MerchantAiSettings } from "../merchant-ai-settings/merchant-ai-settings.types";
import { openingStatus } from "../store-information/business-hours";
import { readKnowledgeVersion } from "../internal-ai/local-knowledge.service";
import { requireMerchantPermission } from "../store-information/merchant-permissions";
import { traceContent, traceEvent } from "@chatto/shared/ai-trace";

export interface LocalLineChatInput {
  merchantId: string;
  channelId: string;
  customerId: string;
  conversationId: string;
  messageId: string;
  eventId: string;
  revision: number;
  activationEpoch: string;
}

type Operation = Policy["allowed_operations"][number];
const retrievalOperations: Operation[] = ["knowledge.version", "knowledge.snapshot", "knowledge.query"];
const runtimeEpoch = randomUUID();
const workerId = "line-worker";
const runtimeId = "chatto-line";
const playgroundRuntimeId = "chatto-playground";
const hashCapability = (capability: string) => createHash("sha256").update(capability).digest("hex");

@Injectable()
export class LocalAiAuthorityService {
  private readonly policyResolver = new AiPolicyResolver();

  constructor(private readonly prisma: PrismaService, private readonly settings: MerchantAiSettingsService) {}

  issue(job: LocalLineChatInput, workDeadline: Date): Promise<{ request: MerchantChatRequest; headers: TransportHeaders }> {
    return this.prisma.$transaction(async db => {
      await db.$executeRawUnsafe("SELECT pg_advisory_xact_lock(hashtext($1))", "merchant-line:" + job.merchantId.toLowerCase());
      const { merchant, message } = await this.lineScope(db, job);
      const profile = await this.settings.getSettingsForMerchant(job.merchantId, db);
      const policy = this.policy(profile, message.content, merchant.aiPolicyRevision);
      const history = policy.allows_history ? await this.history(db, job, message.createdAt) : [];
      const status=policy.allows_knowledge_evidence ? openingStatus(merchant.businessSchedule,merchant.timeZone) : null;
      const businessHours=status?.known ? {
        evaluated_at:status.evaluatedAt!,knowledge_version:await readKnowledgeVersion(db,job.merchantId),
        text:profile.language==="th"
          ? `ณ ${status.evaluatedAt} (${merchant.timeZone}) ร้าน${status.open?"เปิดอยู่":"ปิดอยู่"} วันนี้ (${status.day}) ${status.start?`เปิด ${status.start}–${status.end}`:"ปิดทำการทั้งวัน"}`
          : `As of ${status.evaluatedAt} (${merchant.timeZone}), the store is ${status.open?"open":"closed"}. Today's hours: ${status.start?`${status.start}–${status.end}`:"closed all day"}.`,
      } : undefined;
      const id = randomUUID();
      const capability = randomBytes(32).toString("base64url");
      const owner = { runtime_id: runtimeId, runtime_epoch: runtimeEpoch, execution_id: id, worker_id: workerId, owner_fence: randomUUID() };
      const decisionDeadline = new Date(workDeadline.getTime() + 2000);
      const deliveryDeadline = new Date(decisionDeadline.getTime() + 6000);
      const draft: MerchantChatRequest = {
        schema_version: CONTRACT_VERSION, request_id: job.eventId, merchant_id: job.merchantId,
        channel: "line", channel_id: job.channelId, conversation_id: job.conversationId,
        customer: { id: job.customerId }, message: { id: job.messageId, text: message.content, timestamp: message.createdAt.toISOString() },
        ai_options: { backend_retrieval: true, language: profile.language, top_k: 5, response_class: "merchant_qa" },
        execution: { id, deadline_at_ms: workDeadline.getTime(), decision_deadline_at_ms: decisionDeadline.getTime(),
          delivery_deadline_at_ms: deliveryDeadline.getTime(), activation_epoch: job.activationEpoch, credential_revision: job.revision,
          policy_identity: policy.identity, policy_revision: policy.revision, request_digest: "", purpose: "chat_line", owner },
        policy,
        ai_context: {
          policy_denied: policy.denied, vector_sync_allowed: false, conversation_history: history,
          ...(businessHours?{business_hours:businessHours}:{}),
          merchant_settings: {
            merchant_id: job.merchantId, store_name: merchant.shopName, bot_name: profile.assistantName,
            default_language: profile.language, ai_tone: profile.tone, rules: profile.rules.map(rule => rule.text),
            enabled_features: { product_qa: true, recommendation: profile.capabilities.recommendProducts,
              checkout: false, memory: profile.capabilities.rememberCustomerInterest, human_handover: true },
            ai_profile: profile,
          },
        },
        purpose: "chat_line", response_class: "merchant_qa",
      };
      draft.execution.request_digest = requestDigest(draft);
      const parsed = MerchantChatRequestSchema.safeParse(draft);
      if (!parsed.success || workDeadline.getTime() <= Date.now()) throw new ServiceUnavailableException("Invalid local AI context");
      await db.aiExecution.create({ data: {
        id, merchantId: job.merchantId, requestId: job.eventId, purpose: "chat_line", requestDigest: draft.execution.request_digest,
        capabilityHash: hashCapability(capability), channelId: job.channelId, customerId: job.customerId,
        conversationId: job.conversationId, inboundMessageId: job.messageId, policyIdentity: policy.identity,
        policyRevision: merchant.aiPolicyRevision, allowedOperations: policy.allowed_operations, responseClass: "merchant_qa",
        activationEpoch: new Date(job.activationEpoch), credentialRevision: job.revision,
        workDeadline, decisionDeadline, deliveryDeadline, decisionState: "pending", deliveryState: "unreserved", runtimeId, runtimeEpoch,
      } });
      await db.aiExecution.update({ where: { id }, data: { authorizationState: "live", resourceState: "owned",
        workerId, ownerFence: owner.owner_fence, rowVersion: { increment: 1 } } });
      return { request: parsed.data, headers: {
        "x-request-id": job.eventId, "x-merchant-id": job.merchantId, "x-ai-execution-id": id,
        "x-ai-execution-capability": capability, "x-ai-owner-fence": owner.owner_fence, "x-ai-worker-id": workerId,
      } };
    });
  }

  async require(headers: IncomingHttpHeaders, operation?: Operation) {
    assertServiceToken(typeof headers.authorization === "string" ? headers.authorization : undefined);
    const binding = TransportHeadersSchema.safeParse({
      "x-request-id": headers["x-request-id"], "x-merchant-id": headers["x-merchant-id"],
      "x-ai-execution-id": headers["x-ai-execution-id"], "x-ai-execution-capability": headers["x-ai-execution-capability"],
      "x-ai-owner-fence": headers["x-ai-owner-fence"], "x-ai-worker-id": headers["x-ai-worker-id"],
    });
    if (!binding.success) throw new ForbiddenException("Invalid AI execution binding");
    const input = binding.data;
    return this.prisma.$transaction(async db => {
      const execution = await db.aiExecution.findFirst({ where: {
        id: input["x-ai-execution-id"], merchantId: input["x-merchant-id"], requestId: input["x-request-id"],
        capabilityHash: hashCapability(input["x-ai-execution-capability"]), ownerFence: input["x-ai-owner-fence"],
        workerId: input["x-ai-worker-id"], purpose:{in:["chat_line","ai_playground"]}, runtimeId:{in:[runtimeId,playgroundRuntimeId]}, runtimeEpoch,
        authorizationState: "live", resourceState: "owned", workDeadline: { gt: new Date() },
      } });
      if (!execution) throw new ForbiddenException("AI execution is unavailable");
      if(execution.runtimeId!==(execution.purpose==="ai_playground"?playgroundRuntimeId:runtimeId))throw new ForbiddenException("Invalid execution purpose");
      const policy = execution.purpose==="ai_playground" ? (await this.validatePlayground(db,execution)).policy : await this.currentPolicy(db, execution, this.job(execution));
      if (operation && !policy.allowed_operations.includes(operation)) throw new ForbiddenException("AI operation is unavailable");
      return { merchantId: execution.merchantId, deadlineAtMs: execution.workDeadline.getTime(),
        policy, requestDigest: execution.requestDigest };
    }, { isolationLevel: "RepeatableRead" });
  }

  async reserve(db: Prisma.TransactionClient, job: LocalLineChatInput, response: LocalQaResponse): Promise<boolean> {
    const execution = await db.aiExecution.findFirst({ where: { id: response.execution_id,
      merchantId: job.merchantId, requestId: job.eventId, inboundMessageId: job.messageId, purpose:"chat_line", runtimeId, runtimeEpoch,
      authorizationState: "live", resourceState: "owned", decisionState: "pending", decisionDeadline: { gt: new Date() } } });
    if (!execution) throw new ForbiddenException("AI decision is unavailable");
    await this.currentPolicy(db, execution, job);
    if (!(await this.currentKnowledge(db, job.merchantId, response.knowledge_version)))
      throw new ForbiddenException("Merchant knowledge changed during AI processing");
    await db.aiExecution.update({ where: { id: execution.id }, data: { decisionState: "validating", rowVersion: { increment: 1 } } });
    await db.aiActionLog.create({ data: { merchantId: job.merchantId, conversationId: job.conversationId, customerId: job.customerId,
      executionId: execution.id, logicalDecisionKey: `${job.merchantId}:${job.messageId}:ai_reply`, actionType: "ai_reply_decision",
      status: response.decision === "handover" ? "HUMAN_REVIEW_REQUIRED" : "VALIDATED", confidence: response.reply.confidence,
      outputJson: { decision: response.decision, route: response.route, reason: response.reason_code,
        evidenceIds: response.evidence.map(source => source.source_id), knowledgeVersion: response.knowledge_version },
    } });
    await db.aiExecution.update({ where: { id: execution.id }, data: { authorizationState: "closed", resourceState: "released",
      decisionState: "accepted", deliveryState: "reserved", rowVersion: { increment: 1 } } });
    if (response.decision !== "handover") return true;
    // The reservation and handover commit together under the existing per-merchant LINE lock.
    await db.handoverTicket.create({ data: { merchantId: job.merchantId, conversationId: job.conversationId,
      customerId: job.customerId, reason: response.reason_code } });
    await db.conversation.update({ where: { id: job.conversationId, merchantId: job.merchantId },
      data: { status: "HANDOVER_REQUESTED", controlRevision: { increment: 1 } } });
    const profile = await this.settings.getSettingsForMerchant(job.merchantId, db);
    if (profile.fallbackBehavior !== "handoff_immediately") return true;
    await this.delivery(db, execution.id, "suppressed");
    return false;
  }

  async deliverable(db: Prisma.TransactionClient, job: LocalLineChatInput, response: LocalQaResponse): Promise<boolean> {
    const execution = await db.aiExecution.findFirst({ where: { id: response.execution_id, merchantId: job.merchantId,
      requestId: job.eventId, inboundMessageId: job.messageId, purpose:"chat_line", deliveryState: "reserved", deliveryDeadline: { gt: new Date() } } });
    if (!execution || execution.activationEpoch?.toISOString() !== job.activationEpoch || execution.credentialRevision !== job.revision)
      return false;
    const merchant = await db.merchant.findUnique({ where: { id: job.merchantId }, select: { aiPolicyRevision: true } });
    return merchant?.aiPolicyRevision === execution.policyRevision &&
      await this.currentKnowledge(db, job.merchantId, response.knowledge_version) && execution.deliveryDeadline.getTime() > Date.now();
  }

  async delivery(db: Prisma.TransactionClient, executionId: string, state: "sending" | "delivered" | "rejected" | "unknown" | "suppressed") {
    await db.aiExecution.update({ where: { id: executionId }, data: { deliveryState: state, rowVersion: { increment: 1 } } });
  }

  async fail(merchantId: string, requestId: string, db: Prisma.TransactionClient = this.prisma,
    decisionState: "failed" | "suppressed" = "failed"): Promise<void> {
    await db.aiExecution.updateMany({ where: { merchantId, requestId, runtimeId, runtimeEpoch,
      authorizationState: "live", decisionState: "pending" }, data: { authorizationState: "revoked", resourceState: "released",
      decisionState, rowVersion: { increment: 1 } } });
  }

  private async currentKnowledge(db: Prisma.TransactionClient, merchantId: string, version: string | null): Promise<boolean> {
    if (version === null) return true;
    // Keep a matching committed revision current through the LINE reservation or send.
    const [row] = await db.$queryRaw<Array<{ revision: bigint }>>`
      SELECT revision FROM merchant_knowledge_revisions WHERE merchant_id = ${merchantId}::uuid FOR SHARE`;
    return row?.revision.toString() === version;
  }

  private async currentPolicy(db: Prisma.TransactionClient, execution: AiExecution, job: LocalLineChatInput): Promise<Policy> {
    const { merchant, message } = await this.lineScope(db, job);
    if (merchant.aiPolicyRevision !== execution.policyRevision) throw new ForbiddenException("Merchant AI policy changed");
    const profile = await this.settings.getSettingsForMerchant(job.merchantId, db);
    const policy = this.policy(profile, message.content, merchant.aiPolicyRevision);
    if (policy.identity !== execution.policyIdentity) throw new ForbiddenException("Merchant AI policy changed");
    return policy;
  }

  private job(execution: AiExecution): LocalLineChatInput {
    const { merchantId, channelId, customerId, conversationId, inboundMessageId, requestId, credentialRevision, activationEpoch } = execution;
    if (!channelId || !customerId || !conversationId || !inboundMessageId || !credentialRevision || !activationEpoch)
      throw new ForbiddenException("Invalid AI execution scope");
    return { merchantId, channelId, customerId, conversationId, messageId: inboundMessageId, eventId: requestId,
      revision: credentialRevision, activationEpoch: activationEpoch.toISOString() };
  }

  private async lineScope(db: Prisma.TransactionClient, job: LocalLineChatInput) {
    const [merchant, message, epoch, event] = await Promise.all([
      db.merchant.findFirst({ where: { id: job.merchantId, status: { in: ["ACTIVE", "TRIAL"] } },
        select: { shopName: true, aiPolicyRevision: true, businessSchedule:true, timeZone:true } }),
      db.message.findFirst({ where: { id: job.messageId, merchantId: job.merchantId,
        conversationId: job.conversationId, senderType: "CUSTOMER", messageType: "TEXT",
        conversation: { merchantId: job.merchantId, customerId: job.customerId, channelId: job.channelId, status: "AI_ACTIVE", mainConversationId: null,
          customer: { merchantId: job.merchantId, channelId: job.channelId, isBlocked: false },
          channel: { merchantId: job.merchantId, credentialRevision: job.revision, status: "CONNECTED", isConnected: true } },
      }, select: { content: true, metadata: true, createdAt: true } }),
      activeAiEpoch(db, job.merchantId),
      db.lineWebhookEvent.findFirst({ where: { webhookEventId: job.eventId, merchantId: job.merchantId,
        channelId: job.channelId, processedAt: null, rawPayload: { path: ["phase"], equals: "ai_started" } }, select: { id: true } }),
    ]);
    const metadata = message?.metadata as { line?: { sourceWebhookEventId?: string } } | null;
    if (!merchant || !message || !event || metadata?.line?.sourceWebhookEventId !== job.eventId || epoch !== job.activationEpoch)
      throw new ForbiddenException("LINE AI scope is unavailable");
    return { merchant, message };
  }

  policy(profile: MerchantAiSettings, message: string, revision: bigint): Policy {
    const resolved = this.policyResolver.resolve(profile, message);
    const value: Omit<Policy, "identity"> = {
      mode: "conservative-v1", denied: resolved.denied, revision: revision.toString(),
      disabled_capabilities: (Object.keys(profile.capabilities) as Array<keyof MerchantAiSettings["capabilities"]>)
        .filter(name => !profile.capabilities[name]),
      allowed_operations: ["execution.checkpoint", ...(resolved.products || resolved.knowledge ? retrievalOperations : [])],
      allows_product_evidence: resolved.products, allows_knowledge_evidence: resolved.knowledge,
      allows_history: resolved.history, general_knowledge_allowed: profile.fallbackBehavior === "general_knowledge",
    };
    return { ...value, identity: canonicalHash({ profile, policy: value }) };
  }

  async validatePlayground(
    db: Prisma.TransactionClient,
    execution: AiExecution,
  ) {
    if (
      execution.purpose !== "ai_playground" ||
      execution.runtimeId !== playgroundRuntimeId ||
      execution.runtimeEpoch !== runtimeEpoch ||
      execution.workDeadline <= new Date()
    )
      throw new ForbiddenException("Test execution unavailable");
    const session = await db.aiPlaygroundSession.findFirst({
      where: {
        merchantId: execution.merchantId,
        pendingExecutionId: execution.id,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
        userId: execution.actorUserId!,
        membershipId: execution.actorMembershipId!,
        authSessionId: execution.sessionAuthorityId!,
      },
    });
    if (!session?.pendingQuestion)
      throw new ForbiddenException("Test session unavailable");
    await requireMerchantPermission(
      db,
      session.userId,
      session.merchantId,
      "ai.configure",
    );
    const auth = await db.authSession.findFirst({
      where: {
        id: session.authSessionId,
        userId: session.userId,
        expiresAt: { gt: new Date() },
      },
    });
    if (!auth) throw new ForbiddenException("Session revoked");
    const merchant = await db.merchant.findFirst({
      where: { id: session.merchantId, status: { in: ["ACTIVE", "TRIAL"] } },
      select: { aiPolicyRevision: true },
    });
    if (!merchant || merchant.aiPolicyRevision !== execution.policyRevision)
      throw new ForbiddenException("AI settings changed");
    const policy = this.policy(
      await this.settings.getSettingsForMerchant(session.merchantId, db),
      session.pendingQuestion,
      merchant.aiPolicyRevision,
    );
    if (policy.identity !== execution.policyIdentity)
      throw new ForbiddenException("AI policy changed");
    return { session, policy };
  }

  async issuePlayground(
    db: Prisma.TransactionClient,
    session: AiPlaygroundSession,
    text: string,
    messageId: string,
    deadline: Date,
  ) {
    const member = await requireMerchantPermission(
      db,
      session.userId,
      session.merchantId,
      "ai.configure",
    );
    if (
      !(await db.authSession.findFirst({
        where: {
          id: session.authSessionId,
          userId: session.userId,
          expiresAt: { gt: new Date() },
        },
      }))
    )
      throw new ForbiddenException("Session revoked");
    const merchant = await db.merchant.findFirst({
      where: { id: session.merchantId, status: { in: ["ACTIVE", "TRIAL"] } },
      select: {
        shopName: true,
        aiPolicyRevision: true,
        businessSchedule: true,
        timeZone: true,
      },
    });
    if (!merchant) throw new ForbiddenException("Store unavailable");
    const profile = await this.settings.getSettingsForMerchant(
        session.merchantId,
        db,
      ),
      policy = this.policy(profile, text, merchant.aiPolicyRevision);
    const stored = session.history as unknown as Array<
      History & { diagnostics?: unknown }
    >;
    const history = policy.allows_history
      ? stored
          .slice(-8)
          .map((row) =>
            HistorySchema.parse({
              id: row.id,
              sender_type: row.sender_type,
              content: row.content,
              created_at: row.created_at,
              decision: row.decision,
              response_class: row.response_class,
            }),
          )
      : [];
    const id = randomUUID(),
      capability = randomBytes(32).toString("base64url"),
      owner = {
        runtime_id: playgroundRuntimeId,
        runtime_epoch: runtimeEpoch,
        execution_id: id,
        worker_id: "playground",
        owner_fence: randomUUID(),
      };
    const status = policy.allows_knowledge_evidence
      ? openingStatus(merchant.businessSchedule, merchant.timeZone)
      : null;
    const businessHours = status?.known
      ? {
          evaluated_at: status.evaluatedAt!,
          knowledge_version: await readKnowledgeVersion(db, session.merchantId),
          text:
            profile.language === "th"
              ? `ณ ${status.evaluatedAt} (${merchant.timeZone}) ร้าน${status.open ? "เปิดอยู่" : "ปิดอยู่"} วันนี้ (${status.day}) ${status.start ? `เปิด ${status.start}–${status.end}` : "ปิดทำการทั้งวัน"}`
              : `As of ${status.evaluatedAt} (${merchant.timeZone}), the store is ${status.open ? "open" : "closed"}. Today's hours: ${status.start ? `${status.start}–${status.end}` : "closed all day"}.`,
        }
      : undefined;
    const draft: PlaygroundChatRequest = {
      schema_version: CONTRACT_VERSION,
      purpose: "ai_playground",
      request_id: messageId,
      merchant_id: session.merchantId,
      conversation_id: session.id,
      message: { id: messageId, text, timestamp: new Date().toISOString() },
      ai_options: {
        backend_retrieval: true,
        language: profile.language,
        top_k: 5,
        response_class: "merchant_qa",
      },
      execution: {
        id,
        deadline_at_ms: deadline.getTime(),
        policy_identity: policy.identity,
        policy_revision: policy.revision,
        request_digest: "",
        purpose: "ai_playground",
        owner,
      },
      policy,
      ai_context: {
        policy_denied: policy.denied,
        vector_sync_allowed: false,
        conversation_history: history,
        ...(businessHours ? { business_hours: businessHours } : {}),
        merchant_settings: {
          merchant_id: session.merchantId,
          store_name: merchant.shopName,
          bot_name: profile.assistantName,
          default_language: profile.language,
          ai_tone: profile.tone,
          rules: profile.rules.map((r) => r.text),
          enabled_features: {
            product_qa: true,
            recommendation: profile.capabilities.recommendProducts,
            checkout: false,
            memory: profile.capabilities.rememberCustomerInterest,
            human_handover: true,
          },
          ai_profile: profile,
        },
      },
      response_class: "merchant_qa",
    };
    draft.execution.request_digest = requestDigest(draft);
    const request = PlaygroundChatRequestSchema.parse(draft);
    await db.aiExecution.create({
      data: {
        id,
        merchantId: session.merchantId,
        requestId: messageId,
        purpose: "ai_playground",
        requestDigest: request.execution.request_digest,
        capabilityHash: hashCapability(capability),
        actorUserId: session.userId,
        actorMembershipId: member.id,
        sessionAuthorityId: session.authSessionId,
        policyIdentity: policy.identity,
        policyRevision: merchant.aiPolicyRevision,
        allowedOperations: policy.allowed_operations,
        responseClass: "merchant_qa",
        workDeadline: deadline,
        decisionDeadline: deadline,
        deliveryDeadline: deadline,
        decisionState: "pending",
        deliveryState: "not_applicable",
        runtimeId: playgroundRuntimeId,
        runtimeEpoch,
      },
    });
    await db.aiExecution.update({
      where: { id },
      data: {
        authorizationState: "live",
        resourceState: "owned",
        workerId: owner.worker_id,
        ownerFence: owner.owner_fence,
        rowVersion: { increment: 1 },
      },
    });
    return {
      request,
      headers: {
        "x-request-id": messageId,
        "x-merchant-id": session.merchantId,
        "x-ai-execution-id": id,
        "x-ai-execution-capability": capability,
        "x-ai-owner-fence": owner.owner_fence,
        "x-ai-worker-id": owner.worker_id,
      } satisfies TransportHeaders,
    };
  }

  private async history(db: Prisma.TransactionClient, job: LocalLineChatInput, before: Date): Promise<History[]> {
    const messages = await db.message.findMany({ where: { merchantId: job.merchantId,
      conversation: { merchantId: job.merchantId, customerId: job.customerId, channelId: job.channelId,
        OR: [{ id: job.conversationId }, { mainConversationId: job.conversationId }] },
      createdAt: { lt: before }, messageType: "TEXT", OR: [
        { senderType: "CUSTOMER" },
        { senderType: "AI", metadata: { path: ["line", "delivery"], equals: "delivered" } },
        { senderType: "HUMAN_AGENT", metadata: { path: ["line", "delivery"], equals: "delivered" } },
      ] }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 8,
    select: { id: true, content: true, createdAt: true, senderType: true, metadata: true } });
    const result: History[] = messages.reverse().filter(row => row.content.trim().length > 0 && row.content.length <= 12000)
      .map(row => {
        const decision = (row.metadata as { ai?: { decision?: string } } | null)?.ai?.decision;
        return { id: row.id, content: row.content, created_at: row.createdAt.toISOString(),
          sender_type: row.senderType === "AI" ? "ai" : row.senderType === "HUMAN_AGENT" ? "human_agent" : "customer",
          decision: decision === "answer" || decision === "clarify" || decision === "handover" ? decision : null,
          response_class: null };
      });
    traceEvent("backend_history_selection", () => ({ provenance: "LocalAiAuthorityService.history / Message",
      filters: { merchant_id: job.merchantId, conversation_id: job.conversationId, includes_historical_threads: true,
        before: before.toISOString(), customer_and_delivered_ai_or_human_only: true, take: 8 },
      selected: traceContent("context", () => result), selected_count: result.length, queried_count: messages.length,
      excluded: traceContent("context", () => messages.filter(row => !result.some(selected => selected.id === row.id))
        .map(row => ({ id: row.id, content: row.content, reason: "empty_or_over_12000_characters" }))),
      older_database_rows_not_loaded: true, exact_older_row_count: null }));
    return result;
  }
}
