import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import type { History, LocalQaResponse } from "@chatto/shared/ai-contract";
import { hashToken } from "../../auth/auth-session.service";
import { PrismaService } from "../../prisma/prisma.service";
import { LocalAiAuthorityService } from "../ai-integration/local-ai-authority.service";
import { AiIntegrationService } from "../ai-integration/ai-integration.service";
import { AiAvailabilityService } from "../conversations/ai-availability.service";
import { requireMerchantPermission } from "../store-information/merchant-permissions";
import { readKnowledgeVersion } from "../internal-ai/local-knowledge.service";

export interface PlaygroundActor {
  userId: string;
  authSessionId: string;
}
type Db = Prisma.TransactionClient;
type TestMessage = History & {
  diagnostics?: {
    model: string;
    latencyMs: number;
    sourceCount: number;
    decision: string;
    reason: string;
    policyRevision: string;
  };
};
@Injectable()
export class AiPlaygroundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: LocalAiAuthorityService,
    private readonly ai: AiIntegrationService,
    private readonly availability: AiAvailabilityService,
  ) {}

  async actor(userId: string, token: string): Promise<PlaygroundActor> {
    const row = await this.prisma.authSession.findFirst({
      where: {
        tokenHash: hashToken(token),
        userId,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (!row) throw new ForbiddenException("Session expired");
    return { userId, authSessionId: row.id };
  }
  private async access(db: Db, actor: PlaygroundActor, merchantId: string) {
    const member = await requireMerchantPermission(
      db,
      actor.userId,
      merchantId,
      "ai.configure",
    );
    if (
      !(await db.authSession.findFirst({
        where: {
          id: actor.authSessionId,
          userId: actor.userId,
          expiresAt: { gt: new Date() },
        },
      }))
    )
      throw new ForbiddenException("Session expired");
    if (
      !(await db.merchant.findFirst({
        where: { id: merchantId, status: { in: ["ACTIVE", "TRIAL"] } },
      }))
    )
      throw new ForbiddenException("Store unavailable");
    return member;
  }
  private async session(
    db: Db,
    actor: PlaygroundActor,
    merchantId: string,
    id: string,
  ) {
    await this.access(db, actor, merchantId);
    const row = await db.aiPlaygroundSession.findFirst({
      where: {
        id,
        merchantId,
        userId: actor.userId,
        authSessionId: actor.authSessionId,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
      },
    });
    if (!row) throw new NotFoundException("Test session unavailable");
    return row;
  }
  async readiness(actor: PlaygroundActor, merchantId: string) {
    await this.access(this.prisma, actor, merchantId);
    try {
      await this.availability.assertReady(false);
      return { ready: true };
    } catch {
      return { ready: false, code: "AI_UNAVAILABLE" };
    }
  }
  create(actor: PlaygroundActor, merchantId: string) {
    return this.prisma.$transaction(async (db) => {
      await db.$executeRawUnsafe(
        "SELECT pg_advisory_xact_lock(hashtext($1))",
        "playground-user:" + actor.userId,
      );
      const member = await this.access(db, actor, merchantId);
      if (
        (await db.aiPlaygroundSession.count({
          where: {
            userId: actor.userId,
            createdAt: { gt: new Date(Date.now() - 3600000) },
          },
        })) >= 20
      )
        throw new ServiceUnavailableException({ code: "TEST_RATE_LIMIT" });
      const row = await db.aiPlaygroundSession.create({
        data: {
          merchantId,
          userId: actor.userId,
          membershipId: member.id,
          authSessionId: actor.authSessionId,
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      return { sessionId: row.id, messages: [], expiresAt: row.expiresAt };
    });
  }
  async read(actor: PlaygroundActor, merchantId: string, id: string) {
    const row = await this.session(this.prisma, actor, merchantId, id);
    return {
      sessionId: row.id,
      messages: row.history,
      expiresAt: row.expiresAt,
      pending: !!row.pendingExecutionId,
    };
  }
  reset(actor: PlaygroundActor, merchantId: string, id: string) {
    return this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT id FROM ai_playground_sessions WHERE id=${id}::uuid FOR UPDATE`;
      const row = await this.session(db, actor, merchantId, id);
      if (row.pendingExecutionId)
        await this.revoke(db, row.pendingExecutionId, "suppressed");
      await db.aiPlaygroundSession.update({
        where: { id },
        data: {
          status: "RESET",
          history: [],
          pendingExecutionId: null,
          pendingQuestion: null,
          pendingRequestId: null,
        },
      });
      return { reset: true };
    });
  }
  private revoke(db: Db, id: string, state: "failed" | "suppressed") {
    return db.aiExecution.updateMany({
      where: {
        id,
        purpose: "ai_playground",
        authorizationState: "live",
        decisionState: "pending",
      },
      data: {
        authorizationState: "revoked",
        resourceState: "released",
        decisionState: state,
        rowVersion: { increment: 1 },
      },
    });
  }
  async send(
    actor: PlaygroundActor,
    merchantId: string,
    id: string,
    requestId: string,
    text: string,
    signal: AbortSignal,
  ) {
    signal.throwIfAborted();
    const started = await this.prisma.$transaction(
      async (db) => {
        // One test globally; tests do not fill the production model queue.
        await db.$executeRawUnsafe(
          "SELECT pg_advisory_xact_lock(hashtext($1))",
          "playground-admission",
        );
        await db.$queryRaw`SELECT id FROM ai_playground_sessions WHERE id=${id}::uuid FOR UPDATE`;
        const row = await this.session(db, actor, merchantId, id),
          history = row.history as unknown as TestMessage[];
        const existing = history.findIndex(
          (message) => message.id === requestId,
        );
        if (existing >= 0) {
          if (
            history[existing].sender_type !== "customer" ||
            history[existing].content !== text ||
            history[existing + 1]?.sender_type !== "ai"
          )
            throw new ConflictException({ code: "TEST_REQUEST_CONFLICT" });
          return { cached: { sessionId: id, messages: history } };
        }
        if (history.length >= 40)
          throw new ConflictException({ code: "TEST_RESET_REQUIRED" });
        if (row.pendingExecutionId) {
          const pending = await db.aiExecution.findUnique({
            where: { id: row.pendingExecutionId },
          });
          if (
            pending?.authorizationState === "live" &&
            pending.workDeadline > new Date()
          )
            throw new ConflictException({ code: "AI_BUSY" });
          await this.revoke(db, row.pendingExecutionId, "failed");
        }
        if (
          await db.aiExecution.count({
            where: {
              purpose: "ai_playground",
              authorizationState: "live",
              workDeadline: { gt: new Date() },
            },
          })
        )
          throw new ServiceUnavailableException({ code: "AI_BUSY" });
        if (
          (await db.aiExecution.count({
            where: {
              purpose: "ai_playground",
              actorUserId: actor.userId,
              createdAt: { gt: new Date(Date.now() - 60000) },
            },
          })) >= 12
        )
          throw new ServiceUnavailableException({ code: "TEST_RATE_LIMIT" });
        await db.$queryRaw`SELECT id FROM merchants WHERE id=${merchantId}::uuid FOR SHARE`;
        const issued = await this.authority.issuePlayground(
          db,
          row,
          text,
          requestId,
          new Date(Date.now() + 45000),
        );
        await db.aiPlaygroundSession.update({
          where: { id },
          data: {
            pendingExecutionId: issued.request.execution.id,
            pendingQuestion: text,
            pendingRequestId: requestId,
          },
        });
        return { issued };
      },
      { timeout: 7000, maxWait: 3000 },
    );
    if (started.cached) return started.cached;
    const issued = started.issued!;
    try {
      const response = await this.ai.playground(
        issued.request,
        issued.headers,
        signal,
      );
      signal.throwIfAborted();
      return await this.prisma.$transaction(async (db) => {
        await db.$queryRaw`SELECT id FROM ai_playground_sessions WHERE id=${id}::uuid FOR UPDATE`;
        const row = await this.session(db, actor, merchantId, id);
        const execution = await db.aiExecution.findFirst({
          where: {
            id: issued.request.execution.id,
            merchantId,
            purpose: "ai_playground",
            authorizationState: "live",
            decisionState: "pending",
          },
        });
        if (row.pendingExecutionId !== execution?.id || !execution)
          throw new ConflictException({ code: "TEST_CANCELLED" });
        await this.authority.validatePlayground(db, execution);
        if (
          response.knowledge_version !== null &&
          (await readKnowledgeVersion(db, merchantId)) !==
            response.knowledge_version
        )
          throw new ConflictException({ code: "CONFIG_CHANGED" });
        await db.aiExecution.update({
          where: { id: execution.id },
          data: { decisionState: "validating", rowVersion: { increment: 1 } },
        });
        await db.aiExecution.update({
          where: { id: execution.id },
          data: {
            decisionState: "accepted",
            authorizationState: "closed",
            resourceState: "released",
            rowVersion: { increment: 1 },
          },
        });
        const messages = [
          ...(row.history as unknown as TestMessage[]),
          {
            id: requestId,
            sender_type: "customer",
            content: text,
            created_at: issued.request.message.timestamp,
            decision: null,
            response_class: null,
          },
          this.message(response, execution.policyRevision.toString()),
        ];
        await db.aiPlaygroundSession.update({
          where: { id },
          data: {
            history: messages as unknown as Prisma.InputJsonArray,
            pendingExecutionId: null,
            pendingQuestion: null,
            pendingRequestId: null,
          },
        });
        return { sessionId: id, messages };
      });
    } catch (error) {
      await this.prisma
        .$transaction(async (db) => {
          await this.revoke(
            db,
            issued.request.execution.id,
            signal.aborted ? "suppressed" : "failed",
          );
          await db.aiPlaygroundSession.updateMany({
            where: {
              id,
              merchantId,
              userId: actor.userId,
              pendingExecutionId: issued.request.execution.id,
            },
            data: {
              pendingExecutionId: null,
              pendingQuestion: null,
              pendingRequestId: null,
            },
          });
        })
        .catch(() => undefined);
      throw error;
    }
  }
  private message(
    response: LocalQaResponse,
    policyRevision: string,
  ): TestMessage {
    return {
      id: randomUUID(),
      sender_type: "ai",
      content: response.reply.text,
      created_at: new Date().toISOString(),
      decision: response.decision,
      response_class: "merchant_qa",
      diagnostics: {
        model: response.generation.model,
        latencyMs: response.generation.latency_ms,
        sourceCount: response.evidence.length,
        decision: response.decision,
        reason: response.reason_code,
        policyRevision,
      },
    };
  }
}
