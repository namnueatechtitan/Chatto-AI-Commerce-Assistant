import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { Prisma, TicketStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { LineChannelRuntimeService } from "../line-webhooks/line-channel-runtime.service";
import { LineProviderAdapter } from "../merchant-line/line-provider.adapter";
import { AiAvailabilityService } from "./ai-availability.service";
import { loadActivationReadiness } from "../merchant-activation/activation-readiness";
import { informationSelect } from "../store-information/store-information.service";

import { effectivePermissions } from "../store-information/merchant-permissions";

type Db = Prisma.TransactionClient;
const openTickets: TicketStatus[] = ["OPEN", "ASSIGNED", "IN_PROGRESS"];
@Injectable()
export class ConversationManagementService {
  constructor(private readonly prisma: PrismaService, private readonly runtime: LineChannelRuntimeService,
    private readonly provider: LineProviderAdapter, private readonly availability: AiAvailabilityService = new AiAvailabilityService()) {}

  async member(db: Db, userId: string, merchantId: string, write = false) {
    const member = await db.merchantUser.findFirst({ where: { userId, merchantId, status: "ACTIVE", user: { status: "ACTIVE" } },
      include: { role: true, user: { select: { name: true } }, merchant: { select: { status: true } } } });
    if (!member) throw new NotFoundException("Merchant not found");
    if(member.role.status!=="active" || !["Owner","Staff"].includes(member.role.name) || (member.role.name!=="Owner" && !(await effectivePermissions(db,merchantId,member.roleId))["chat.manage"])) throw new ForbiddenException("Chat permission denied");
    if (write && (member.role.status !== "active" || !["Owner", "Staff"].includes(member.role.name) || !["ACTIVE", "TRIAL"].includes(member.merchant.status)))
      throw new ForbiddenException("Conversation write access is unavailable");
    return member;
  }
  private async room(db: Db, merchantId: string, conversationId: string) {
    const room = await db.conversation.findFirst({ where: { merchantId, mainConversationId: null,
      OR: [{ id: conversationId }, { previousConversations: { some: { merchantId, id: conversationId } } }],
      customer: { merchantId }, channel: { merchantId, platform: { code: { equals: "line", mode: "insensitive" } } } },
      include: { customer: true, channel: true } });
    if (!room) throw new NotFoundException("Conversation not found");
    return room;
  }
  private canTakeover(member: Awaited<ReturnType<ConversationManagementService["member"]>>, room: Awaited<ReturnType<ConversationManagementService["room"]>>) {
    return member.role.status === "active" && ["Owner", "Staff"].includes(member.role.name) && ["ACTIVE", "TRIAL"].includes(member.merchant.status) &&
      ["AI_ACTIVE", "HANDOVER_REQUESTED"].includes(room.status) && (!room.assignedStaffId || room.assignedStaffId === member.id || member.role.name === "Owner");
  }
  private canReturn(member: Awaited<ReturnType<ConversationManagementService["member"]>>, room: Awaited<ReturnType<ConversationManagementService["room"]>>) {
    return member.role.status === "active" && ["Owner", "Staff"].includes(member.role.name) && ["ACTIVE", "TRIAL"].includes(member.merchant.status) &&
      (room.status === "HUMAN_ACTIVE" || room.status === "RESOLVED" && room.ownerType === "HUMAN") &&
      (room.assignedStaffId === member.id || member.role.name === "Owner");
  }
  private revision(room: { controlRevision: number }, expected: number) {
    if (!Number.isSafeInteger(expected) || expected < 0 || expected !== room.controlRevision)
      throw new ConflictException({ code: "CONTROL_CHANGED", message: "Conversation control changed" });
  }
  private canSend(member: Awaited<ReturnType<ConversationManagementService["member"]>>, room: Awaited<ReturnType<ConversationManagementService["room"]>>) {
    return member.role.status === "active" && ["Owner", "Staff"].includes(member.role.name) && ["ACTIVE", "TRIAL"].includes(member.merchant.status) &&
      room.status === "HUMAN_ACTIVE" && room.assignedStaffId === member.id && !room.customer.isBlocked &&
      room.channel.status === "CONNECTED" && room.channel.isConnected && !!room.channel.webhookVerifiedAt &&
      !!room.channel.credentialsVerifiedAt && process.env.LINE_REPLY_ENABLED === "true";
  }
  // Same lock order as webhook ingestion and AI delivery. Takeover cannot pass an in-flight LINE send.
  private locked<T>(userId: string, merchantId: string, conversationId: string,
    action: (db: Db, room: Awaited<ReturnType<ConversationManagementService["room"]>>, member: Awaited<ReturnType<ConversationManagementService["member"]>>) => Promise<T>) {
    return this.prisma.$transaction(async db => {
      await db.$executeRawUnsafe("SELECT pg_advisory_xact_lock(hashtext($1))", "merchant-line:" + merchantId.toLowerCase());
      await db.$queryRawUnsafe("SELECT mu.id FROM merchant_users mu JOIN merchants m ON m.id=mu.merchant_id JOIN roles r ON r.id=mu.role_id JOIN users u ON u.id=mu.user_id WHERE mu.merchant_id=$1::uuid AND mu.user_id=$2::uuid FOR SHARE OF mu,m,r,u", merchantId, userId);
      const member = await this.member(db, userId, merchantId, true);
      const snapshot = await this.room(db, merchantId, conversationId);
      await db.$queryRawUnsafe("SELECT id FROM channels WHERE id=$1::uuid AND merchant_id=$2::uuid FOR UPDATE", snapshot.channelId, merchantId);
      await db.$queryRawUnsafe("SELECT id FROM conversations WHERE id=$1::uuid AND merchant_id=$2::uuid FOR UPDATE", snapshot.id, merchantId);
      const room = await this.room(db, merchantId, snapshot.id);
      return action(db, room, member);
    }, { timeout: 12000, maxWait: 12000 });
  }
  async detail(userId: string, merchantId: string, conversationId: string, issueId?: string) {
    return this.prisma.$transaction(async db => {
      const member = await this.member(db, userId, merchantId);
      const room = await this.room(db, merchantId, conversationId);
      const scope = { merchantId, conversationId: room.id };
      const [preference, notes, ticket, assignee, members] = await Promise.all([
        db.conversationPreference.findUnique({ where: { merchantId_conversationId_merchantUserId: { ...scope, merchantUserId: member.id } } }),
        db.conversationNote.findMany({ where: scope, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
          select: { id: true, content: true, createdAt: true, author: { select: { user: { select: { name: true } } } } } }),
        db.handoverTicket.findFirst({ where: { merchantId, customerId: room.customerId, ...(issueId ? { id: issueId } : {}),
          conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { id: true, aiSummary: true, reason: true, status: true, updatedAt: true, createdAt: true } }),
        room.assignedStaffId ? db.merchantUser.findFirst({ where: { merchantId, id: room.assignedStaffId }, select: { id: true, user: { select: { name: true } } } }) : null,
        member.role.name === "Owner" ? db.merchantUser.findMany({ where: { merchantId, status: "ACTIVE", user: { status: "ACTIVE" }, role: { name: { in: ["Owner", "Staff"] } } },
          orderBy: { id: "asc" }, take: 100, select: { id: true, user: { select: { name: true } } } }) : [],
      ]);
      if (issueId && !ticket) throw new NotFoundException("Issue not found in this conversation");
      return { merchantId, conversationId: room.id, status: room.status, controlRevision: room.controlRevision,
        customer: { customerId: room.customerId, displayName: room.customer.displayName?.trim() || "ลูกค้า LINE", pictureUrl: room.customer.profilePictureUrl,
          email: room.customer.email, phone: room.customer.phone },
        favorite: preference?.favorite ?? false, assignee: assignee ? { id: assignee.id, name: assignee.user.name } : null,
        members: members.map(value => ({ id: value.id, name: value.user.name })),
        notes: notes.map(note => ({ id: note.id, content: note.content, createdAt: note.createdAt, authorName: note.author.user.name })),
        issue: ticket ? { id: ticket.id, summary: ticket.aiSummary, reason: ticket.reason, status: ticket.status, updatedAt: ticket.updatedAt, createdAt: ticket.createdAt } : null,
        permissions: { canTakeover: this.canTakeover(member, room) || member.role.status === "active" && ["Owner", "Staff"].includes(member.role.name) && ["ACTIVE", "TRIAL"].includes(member.merchant.status) && room.status === "HUMAN_ACTIVE" && room.assignedStaffId === member.id && !!ticket && ["OPEN", "ASSIGNED"].includes(ticket.status), canSend: this.canSend(member, room),
          canReturnToAi: this.canReturn(member, room),
          canResolveIssue: member.role.status === "active" && ["ACTIVE", "TRIAL"].includes(member.merchant.status) && room.status === "HUMAN_ACTIVE" && ticket?.status === "IN_PROGRESS" && (room.assignedStaffId === member.id || member.role.name === "Owner"),
          canAssign: member.role.status === "active" && member.role.name === "Owner" && ["ACTIVE", "TRIAL"].includes(member.merchant.status),
          canNote: member.role.status === "active" && ["Owner", "Staff"].includes(member.role.name) && ["ACTIVE", "TRIAL"].includes(member.merchant.status) } };
    }, { isolationLevel: "RepeatableRead" });
  }
  favorite(userId: string, merchantId: string, id: string, favorite: boolean) {
    return this.locked(userId, merchantId, id, async (db, room, member) => db.conversationPreference.upsert({
      where: { merchantId_conversationId_merchantUserId: { merchantId, conversationId: room.id, merchantUserId: member.id } },
      create: { merchantId, conversationId: room.id, merchantUserId: member.id, favorite }, update: { favorite }, select: { favorite: true } }));
  }
  markRead(userId: string, merchantId: string, id: string, messageId: string) {
    return this.prisma.$transaction(async db => {
      const member = await this.member(db, userId, merchantId);
      const room = await this.room(db, merchantId, id);
      const message = await db.message.findFirst({ where: { id: messageId, merchantId,
        conversation: { merchantId, customerId: room.customerId, channelId: room.channelId, OR: [{ id: room.id }, { mainConversationId: room.id }] } }, select: { receivedAt: true } });
      if (!message) throw new NotFoundException("Message not found");
      await db.$executeRaw`INSERT INTO conversation_preferences(merchant_id,conversation_id,merchant_user_id,last_read_at)
        VALUES(${merchantId}::uuid,${room.id}::uuid,${member.id}::uuid,${message.receivedAt}) ON CONFLICT(merchant_id,conversation_id,merchant_user_id)
        DO UPDATE SET last_read_at=greatest(conversation_preferences.last_read_at,excluded.last_read_at)`;
      return { read: true };
    });
  }
  note(userId: string, merchantId: string, id: string, content: string, requestId: string) {
    return this.locked(userId, merchantId, id, async (db, room, member) => {
      const previous = await db.conversationNote.findUnique({ where: { id: requestId } });
      if (previous) {
        if (previous.merchantId !== merchantId || previous.conversationId !== room.id || previous.merchantUserId !== member.id || previous.content !== content)
          throw new ConflictException("Request identity already used");
        return { id: previous.id };
      }
      return db.conversationNote.create({ data: { id: requestId, merchantId, conversationId: room.id, merchantUserId: member.id, content }, select: { id: true } });
    });
  }
  takeover(userId: string, merchantId: string, id: string, expectedRevision: number, issueId?: string) {
    return this.locked(userId, merchantId, id, async (db, room, member) => {
      if (issueId) {
        const ticket = await db.handoverTicket.findFirst({ where: { id: issueId, merchantId, customerId: room.customerId, status: { in: openTickets },
          conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } } });
        if (!ticket || ticket.status === "IN_PROGRESS" && !(room.status === "HUMAN_ACTIVE" && room.assignedStaffId === member.id && ticket.assignedMerchantUserId === member.id)) throw new ConflictException("Issue changed; refresh and retry");
      }
      if (room.status === "HUMAN_ACTIVE" && room.assignedStaffId === member.id) {
        if (expectedRevision !== room.controlRevision && expectedRevision !== room.controlRevision - 1) this.revision(room, expectedRevision);
        if (issueId) {
          const changed = await db.handoverTicket.updateMany({ where: { id: issueId, merchantId, status: { in: ["OPEN", "ASSIGNED"] } }, data: { status: "IN_PROGRESS", assignedMerchantUserId: member.id } });
          if (changed.count) {
            await db.handoverAssignment.create({ data: { merchantId, ticketId: issueId, assignedAgentId: userId, assignedById: userId, status: "takeover" } });
            await this.event(db, merchantId, room.id, `รับดูแลปัญหาโดย ${member.user.name}`, userId);
          }
        }
        return { conversationId: room.id, status: room.status };
      }
      this.revision(room, expectedRevision);
      if (!this.canTakeover(member, room)) throw new ConflictException("Conversation cannot be taken over; refresh and retry");
      await this.fence(db, merchantId, room.id);
      const claimedTickets = await db.handoverTicket.findMany({ where: { merchantId, customerId: room.customerId, status: { in: ["OPEN", "ASSIGNED"] },
        ...(issueId ? { id: issueId } : {}), conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } }, select: { id: true } });
      await db.conversation.update({ where: { id: room.id, merchantId }, data: { status: "HUMAN_ACTIVE", ownerType: "HUMAN", assignedStaffId: member.id, controlRevision: { increment: 1 } } });
      await db.handoverTicket.updateMany({ where: { merchantId, customerId: room.customerId, status: { in: ["OPEN", "ASSIGNED"] },
        ...(issueId ? { id: issueId } : {}), conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } },
        data: { status: "IN_PROGRESS", assignedMerchantUserId: member.id } });
      for (const ticket of claimedTickets) await db.handoverAssignment.create({ data: {
        merchantId, ticketId: ticket.id, assignedAgentId: userId, assignedById: userId, status: "takeover",
      } });
      await this.event(db, merchantId, room.id, room.status === "AI_ACTIVE" ? `รับช่วงต่อจาก AI โดย ${member.user.name}` : `รับช่วงต่อโดย ${member.user.name}`, userId,
        { from: room.status, to: "HUMAN_ACTIVE", revision: room.controlRevision + 1, reason: room.status === "AI_ACTIVE" ? "MANUAL_TAKEOVER" : "ACCEPT_ESCALATION" });
      return { conversationId: room.id, status: "HUMAN_ACTIVE" };
    });
  }
  private async fence(db: Db, merchantId: string, conversationId: string) {
      // Includes jobs not yet issued to the LLM and human sends reserved before a control change.
      await db.$executeRaw`UPDATE line_webhook_events e SET processed_at=clock_timestamp(),raw_payload='{"version":1,"phase":"control_changed"}'::jsonb
        WHERE e.merchant_id=${merchantId}::uuid AND e.processed_at IS NULL AND EXISTS(SELECT 1 FROM messages m
          WHERE m.merchant_id=e.merchant_id AND m.conversation_id=${conversationId}::uuid AND m.metadata->'line'->>'sourceWebhookEventId'=e.webhook_event_id)`;
      await db.aiExecution.updateMany({ where: { merchantId, conversationId, authorizationState: "live", decisionState: "pending" },
        data: { authorizationState: "revoked", resourceState: "released", decisionState: "suppressed", rowVersion: { increment: 1 } } });
      await db.aiExecution.updateMany({ where: { merchantId, conversationId, authorizationState: "closed", decisionState: "accepted", deliveryState: "reserved" },
        data: { deliveryState: "suppressed", rowVersion: { increment: 1 } } });
      await db.$executeRaw`UPDATE messages SET metadata=jsonb_set(metadata,'{line,delivery}','"suppressed"'::jsonb,true)
        WHERE merchant_id=${merchantId}::uuid AND conversation_id=${conversationId}::uuid AND sender_type IN ('ai','human_agent') AND metadata->'line'->>'delivery'='reserved'`;
  }
  returnToAi(userId: string, merchantId: string, id: string, expectedRevision: number) {
    return this.locked(userId, merchantId, id, async (db, room, member) => {
      if (room.status === "AI_ACTIVE" && room.controlRevision === expectedRevision + 1 && await db.message.findFirst({ where: {
        merchantId, conversationId: room.id, senderId: userId, senderType: "SYSTEM", metadata: { path: ["control", "revision"], equals: room.controlRevision },
      } })) return { conversationId: room.id, status: room.status };
      this.revision(room, expectedRevision);
      if (!this.canReturn(member, room)) throw new ForbiddenException("Only the assignee or Owner may return control");
      if (room.customer.isBlocked) throw new ConflictException({ code: "CUSTOMER_BLOCKED", message: "Customer is blocked" });
      if (await db.handoverTicket.count({ where: { merchantId, customerId: room.customerId, status: { in: openTickets },
        conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } } }))
        throw new ConflictException({ code: "UNRESOLVED_ISSUE", message: "Resolve outstanding issues before returning to AI" });
      await db.$queryRaw`SELECT id FROM ai_settings WHERE merchant_id=${merchantId}::uuid FOR SHARE`;
      const merchant = await db.merchant.findUniqueOrThrow({ where: { id: merchantId }, select: informationSelect });
      const owner = await db.merchantUser.findFirst({ where: { merchantId, status: "ACTIVE", role: { name: "Owner", status: "active" }, user: { status: "ACTIVE" } } });
      const readiness = await loadActivationReadiness(db, merchant, !!owner);
      if (!readiness.aiEnabled) throw new ConflictException({ code: "AI_DISABLED", message: "Merchant AI is disabled" });
      if (!readiness.ready || readiness.channel.channelUuid !== room.channelId)
        throw new ConflictException({ code: "AI_NOT_READY", message: "Merchant settings or LINE channel are not ready" });
      await this.availability.assertReady();
      await this.fence(db, merchantId, room.id);
      await db.conversation.update({ where: { id: room.id, merchantId }, data: { status: "AI_ACTIVE", ownerType: "AI", assignedStaffId: null, controlRevision: { increment: 1 } } });
      await this.event(db, merchantId, room.id, `ส่งกลับให้ Chatto AI ดูแลการสนทนาแล้ว โดย ${member.user.name}`, userId,
        { from: room.status, to: "AI_ACTIVE", revision: room.controlRevision + 1, reason: "RETURN_TO_AI" });
      return { conversationId: room.id, status: "AI_ACTIVE" };
    });
  }
  assign(userId: string, merchantId: string, id: string, memberId: string) {
    return this.locked(userId, merchantId, id, async (db, room, member) => {
      if (member.role.name !== "Owner") throw new ForbiddenException("Only Owner can change assignment");
      await db.$queryRawUnsafe("SELECT mu.id FROM merchant_users mu JOIN roles r ON r.id=mu.role_id JOIN users u ON u.id=mu.user_id WHERE mu.merchant_id=$1::uuid AND mu.id=$2::uuid FOR SHARE OF mu,r,u", merchantId, memberId);
      const target = await db.merchantUser.findFirst({ where: { id: memberId, merchantId, status: "ACTIVE", user: { status: "ACTIVE" }, role: { status: "active", name: { in: ["Owner", "Staff"] } } }, include: { user: { select: { name: true } } } });
      if (!target) throw new NotFoundException("Merchant member not found");
      if (!["HANDOVER_REQUESTED", "HUMAN_ACTIVE"].includes(room.status)) throw new ConflictException("Conversation is not in a human handover workflow");
      if (room.assignedStaffId === target.id) return { assigned: true };
      await this.fence(db, merchantId, room.id);
      await db.conversation.update({ where: { id: room.id, merchantId }, data: { assignedStaffId: target.id, controlRevision: { increment: 1 } } });
      const tickets = await db.handoverTicket.findMany({ where: { merchantId, customerId: room.customerId, status: { in: openTickets },
        conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } }, select: { id: true } });
      for (const ticket of tickets) {
        await db.handoverTicket.update({ where: { id: ticket.id, merchantId }, data: { assignedMerchantUserId: target.id } });
        await db.handoverAssignment.create({ data: { merchantId, ticketId: ticket.id, assignedAgentId: target.userId, assignedById: userId, status: "assigned" } });
      }
      await this.event(db, merchantId, room.id, `มอบหมายให้ ${target.user.name}`, userId);
      return { assigned: true };
    });
  }
  private event(db: Db, merchantId: string, conversationId: string, content: string, senderId: string, control?: Prisma.InputJsonObject) {
    return db.message.create({ data: { merchantId, conversationId, senderType: "SYSTEM", messageType: "SYSTEM_EVENT", content, senderId,
      ...(control ? { metadata: { control: { ...control, actorUserId: senderId, merchantId, conversationId } } } : {}) } });
  }
  resolve(userId: string, merchantId: string, id: string, issueId: string) {
    return this.locked(userId, merchantId, id, async (db, room, member) => {
      if (room.assignedStaffId !== member.id && member.role.name !== "Owner") throw new ForbiddenException("Only the assignee or Owner can resolve this issue");
      const ticket = await db.handoverTicket.findFirst({ where: { merchantId, id: issueId, customerId: room.customerId,
        conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } } });
      if (!ticket) throw new NotFoundException("Issue not found");
      if (["RESOLVED", "CLOSED"].includes(ticket.status)) return { resolved: true };
      if (ticket.status !== "IN_PROGRESS" || room.status !== "HUMAN_ACTIVE") throw new ConflictException("Take over the issue before resolving it");
      await db.handoverTicket.update({ where: { id: ticket.id, merchantId }, data: { status: "RESOLVED" } });
      const remaining = await db.handoverTicket.count({ where: { merchantId, customerId: room.customerId, status: { in: openTickets },
        conversation: { merchantId, OR: [{ id: room.id }, { mainConversationId: room.id }] } } });
      if (!remaining) {
        await this.fence(db, merchantId, room.id);
        await db.conversation.update({ where: { id: room.id, merchantId }, data: { status: "RESOLVED", controlRevision: { increment: 1 } } });
      }
      await this.event(db, merchantId, room.id, `แก้ไขปัญหาแล้วโดย ${member.user.name}`, userId);
      return { resolved: true };
    });
  }
  async send(userId: string, merchantId: string, id: string, content: string, requestId: string) {
    const reserved = await this.locked(userId, merchantId, id, async (db, room, member) => {
      const previous = await db.message.findUnique({ where: { id: requestId } });
      if (previous) {
        if (previous.merchantId !== merchantId || previous.conversationId !== room.id || previous.senderId !== userId || previous.senderType !== "HUMAN_AGENT" || previous.content !== content)
          throw new ConflictException("Request identity already used");
        return { previous: true, message: previous, room };
      }
      if (!this.canSend(member, room)) throw new ForbiddenException("Take over this conversation before sending");
      if (!/^U[0-9a-f]{32}$/.test(room.customer.externalUserId)) throw new ServiceUnavailableException("LINE recipient is unavailable");
      const message = await db.message.create({ data: { id: requestId, merchantId, conversationId: room.id, senderType: "HUMAN_AGENT", senderId: userId,
        messageType: "TEXT", content, metadata: { line: { delivery: "reserved" }, human: { senderName: member.user.name } } } });
      return { previous: false, message, room };
    });
    if (reserved.previous) return this.sendResult(reserved.message);
    const room = reserved.room;
    try {
      // Revalidate the revision, channel, membership and assignee immediately before provider I/O.
      return await this.runtime.locked({ merchantId, channelId: room.channelId, revision: room.channel.credentialRevision, botUserId: room.channel.lineBotUserId! }, async (db, channel) => {
        await db.$queryRawUnsafe("SELECT mu.id FROM merchant_users mu JOIN roles r ON r.id=mu.role_id JOIN users u ON u.id=mu.user_id WHERE mu.merchant_id=$1::uuid AND mu.user_id=$2::uuid FOR SHARE OF mu,r,u", merchantId, userId);
        const currentMember = await this.member(db, userId, merchantId, true);
        const current = await this.room(db, merchantId, room.id);
        const stored = await db.message.findFirstOrThrow({ where: { id: requestId, merchantId, conversationId: room.id } });
        if (this.sendResult(stored).deliveryStatus !== "reserved") return this.sendResult(stored);
        const metadata = reserved.message.metadata as Prisma.JsonObject;
        if (!this.canSend(currentMember, current) || current.controlRevision !== room.controlRevision) {
          const message = await db.message.update({ where: { id: requestId, merchantId }, data: { metadata: { ...metadata, line: { delivery: "suppressed" } } } });
          return this.sendResult(message);
        }
        // No automatic provider retries: an interrupted reservation stays uncertain, never falsely successful.
        const result = await this.provider.push(this.runtime.accessToken(channel), current.customer.externalUserId, content, requestId);
        if (result.statusCode === 401) await db.channel.update({ where: { id: channel.id, merchantId }, data: {
          status: "ERROR", isConnected: false, credentialsVerifiedAt: null, webhookVerifiedAt: null, credentialRevision: { increment: 1 },
        } });
        const message = await db.message.update({ where: { id: requestId, merchantId }, data: { metadata: { ...metadata, line: { delivery: result.outcome } } } });
        return this.sendResult(message);
      });
    } catch {
      const metadata = reserved.message.metadata as Prisma.JsonObject;
      await this.prisma.message.updateMany({ where: { id: requestId, merchantId, metadata: { path: ["line", "delivery"], equals: "reserved" } }, data: { metadata: { ...metadata, line: { delivery: "unknown" } } } }).catch(() => undefined);
      return { messageId: requestId, deliveryStatus: "unknown" };
    }
  }
  private sendResult(message: { id: string; metadata: Prisma.JsonValue | null }) {
    const value = message.metadata as { line?: { delivery?: string } } | null;
    return { messageId: message.id, deliveryStatus: value?.line?.delivery ?? "unknown" };
  }
  async stats(userId: string, merchantId: string) {
    const member = await this.member(this.prisma, userId, merchantId);
    const [row] = await this.prisma.$queryRaw<Array<{ total: number; unread: number }>>`
      SELECT count(*)::int total,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM messages m JOIN conversations h ON h.id=m.conversation_id AND h.merchant_id=m.merchant_id
        WHERE m.merchant_id=c.merchant_id AND h.customer_id=c.customer_id AND h.channel_id=c.channel_id AND (h.id=c.id OR h.main_conversation_id=c.id)
        AND m.sender_type='customer' AND (p.last_read_at IS NULL OR m.received_at>p.last_read_at)))::int unread
      FROM conversations c JOIN channels ch ON ch.id=c.channel_id AND ch.merchant_id=c.merchant_id JOIN platforms pl ON pl.id=ch.platform_id
      LEFT JOIN conversation_preferences p ON p.merchant_id=c.merchant_id AND p.conversation_id=c.id AND p.merchant_user_id=${member.id}::uuid
      WHERE c.merchant_id=${merchantId}::uuid AND c.main_conversation_id IS NULL AND lower(btrim(pl.code))='line'`;
    return { merchantId, total: row.total, unread: row.unread };
  }
  async issues(userId: string, merchantId: string, status: string, page: number, size: number) {
    return this.prisma.$transaction(async db => {
      const member = await this.member(db, userId, merchantId);
      const base = Prisma.sql`FROM handover_tickets t JOIN conversations c ON c.id=t.conversation_id AND c.merchant_id=t.merchant_id AND c.customer_id=t.customer_id
        JOIN conversations main ON main.id=coalesce(c.main_conversation_id,c.id) AND main.merchant_id=c.merchant_id AND main.customer_id=c.customer_id AND main.channel_id=c.channel_id
        JOIN customers u ON u.id=t.customer_id AND u.merchant_id=t.merchant_id
        LEFT JOIN merchant_users a ON a.id=main.assigned_staff_id AND a.merchant_id=t.merchant_id
        LEFT JOIN users agent ON agent.id=a.user_id WHERE t.merchant_id=${merchantId}::uuid`;
      const [counts] = await db.$queryRaw<Array<{ all: number; waiting: number; handling: number; resolved: number }>>`SELECT count(*)::int "all",
        count(*) FILTER(WHERE t.status IN ('open','assigned'))::int waiting,count(*) FILTER(WHERE t.status='in_progress')::int handling,
        count(*) FILTER(WHERE t.status IN ('resolved','closed'))::int resolved ${base}`;
      const filter = status === "waiting" ? Prisma.sql`AND t.status IN ('open','assigned')` : status === "handling" ? Prisma.sql`AND t.status='in_progress'` : status === "resolved" ? Prisma.sql`AND t.status IN ('resolved','closed')` : Prisma.empty;
      const total = status === "all" ? counts.all : counts[status as "waiting" | "handling" | "resolved"];
      const pages = Math.max(1, Math.ceil(total / size)), currentPage = Math.min(page, pages);
      const rows = await db.$queryRaw<Array<{ id: string; conversationId: string; displayName: string | null; pictureUrl: string | null; reason: string; summary: string | null; status: string; createdAt: Date; controlRevision: number; roomStatus: string; assigneeId: string | null; assigneeName: string | null }>>`
        SELECT t.id,main.control_revision "controlRevision",main.id "conversationId",u.display_name "displayName",u.profile_picture_url "pictureUrl",t.reason,t.ai_summary summary,t.status::text status,t.created_at "createdAt",main.status::text "roomStatus",main.assigned_staff_id "assigneeId",agent.name "assigneeName"
        ${base} ${filter} ORDER BY t.created_at DESC,t.id DESC LIMIT ${size} OFFSET ${(currentPage - 1) * size}`;
      const canWrite = member.role.status === "active" && ["Owner", "Staff"].includes(member.role.name) && ["ACTIVE", "TRIAL"].includes(member.merchant.status);
      return { merchantId, counts, total, page: currentPage, pageSize: size, pages, items: rows.map(row => ({ ...row,
        displayName: row.displayName?.trim() || "ลูกค้า LINE", status: row.status.toUpperCase(),
        canTakeover: canWrite && ["open", "assigned"].includes(row.status) && (row.roomStatus === "handover_requested" &&
          (!row.assigneeId || row.assigneeId === member.id || member.role.name === "Owner") || row.roomStatus === "human_active" && row.assigneeId === member.id) })) };
    }, { isolationLevel: "RepeatableRead" });
  }
}
