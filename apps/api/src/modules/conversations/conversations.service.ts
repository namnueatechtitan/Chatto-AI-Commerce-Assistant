import { Injectable, NotFoundException, Optional } from "@nestjs/common";
import { MessageType, Prisma, SenderType } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service";
import { MerchantsService } from "../merchants.module";
import { LatestMessageDto } from "./dto/latest-message.dto";
import { LineCustomerProfileService } from "../line-profiles/line-customer-profile.service";
import { cursorScope, decodeCursor, encodeCursor, inboxMessage, InboxConversation, InboxQuery } from "./inbox-types";

interface RoomRow {
  id: string; customerId: string; channelId: string; displayName: string | null;
  pictureUrl: string | null; status: string; activityAt: Date;
  unread: boolean; favorite: boolean;
}

@Injectable()
export class ConversationsService {
  private readonly latestMessagesLimit = 20;

  constructor(
    private readonly prismaService: PrismaService,
    private readonly merchants: MerchantsService,
    @Optional() private readonly profiles?: LineCustomerProfileService,
  ) {}

  async list(userId: string, merchantId: string, query: InboxQuery) {
    await this.merchants.findForMember(userId, merchantId, "chat.manage");
    const scope = cursorScope(["rooms", merchantId, query.channelId ?? "", query.search, ...(query.unread ? ["unread", userId] : [])]);
    const cursor = decodeCursor(query.cursor, scope);
    const unread = Prisma.sql`EXISTS(SELECT 1 FROM messages incoming JOIN conversations thread ON thread.id=incoming.conversation_id AND thread.merchant_id=incoming.merchant_id
      WHERE incoming.merchant_id=c.merchant_id AND thread.customer_id=c.customer_id AND thread.channel_id=c.channel_id
      AND (thread.id=c.id OR thread.main_conversation_id=c.id) AND incoming.sender_type='customer'
      AND (preference.last_read_at IS NULL OR incoming.received_at>preference.last_read_at))`;
    const rows = await this.prismaService.$queryRaw<RoomRow[]>(Prisma.sql`
      SELECT c.id, c.customer_id AS "customerId", c.channel_id AS "channelId", u.display_name AS "displayName",
        u.profile_picture_url AS "pictureUrl", c.status::text AS status,
        coalesce(c.last_message_at,c.created_at) AS "activityAt",coalesce(preference.favorite,false) favorite,${unread} unread
      FROM conversations c
      JOIN customers u ON u.id=c.customer_id AND u.merchant_id=c.merchant_id AND u.channel_id=c.channel_id
      JOIN channels ch ON ch.id=c.channel_id AND ch.merchant_id=c.merchant_id
      JOIN platforms p ON p.id=ch.platform_id
      JOIN merchant_users viewer ON viewer.merchant_id=c.merchant_id AND viewer.user_id=${userId}::uuid AND viewer.status='active'
      LEFT JOIN conversation_preferences preference ON preference.merchant_id=c.merchant_id AND preference.conversation_id=c.id AND preference.merchant_user_id=viewer.id
      WHERE c.merchant_id=${merchantId}::uuid AND c.main_conversation_id IS NULL AND lower(btrim(p.code))='line'
      ${query.channelId ? Prisma.sql`AND c.channel_id=${query.channelId}::uuid` : Prisma.empty}
      ${query.unread ? Prisma.sql`AND ${unread}` : Prisma.empty}
      ${query.search ? Prisma.sql`AND (position(lower(${query.search}) in lower(coalesce(u.display_name,'')))>0 OR EXISTS (
        SELECT 1 FROM messages m JOIN conversations history ON history.id=m.conversation_id AND history.merchant_id=m.merchant_id
        WHERE m.merchant_id=c.merchant_id AND history.customer_id=c.customer_id AND history.channel_id=c.channel_id
          AND (history.id=c.id OR history.main_conversation_id=c.id) AND m.message_type='text'
          AND position(lower(${query.search}) in lower(m.content))>0))` : Prisma.empty}
      ${cursor ? Prisma.sql`AND (coalesce(c.last_message_at,c.created_at),c.id)<(${new Date(cursor.at)},${cursor.id}::uuid)` : Prisma.empty}
      ORDER BY coalesce(c.last_message_at,c.created_at) DESC,c.id DESC LIMIT ${query.limit + 1}
    `);
    const page = rows.slice(0, query.limit);
    const items = await Promise.all(page.map(async row => {
      const message = await this.prismaService.message.findFirst({ where: { merchantId,
        conversation: { merchantId, customerId: row.customerId, channelId: row.channelId,
          OR: [{ id: row.id }, { mainConversationId: row.id }] } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, senderType: true, content: true, createdAt: true, metadata: true, messageType: true, receivedAt: true },
      });
      this.profiles?.schedule({ merchantId, customerId: row.customerId, channelId: row.channelId });
      return { conversationId: row.id, customerId: row.customerId,
        displayName: row.displayName?.trim() || "ลูกค้า LINE", pictureUrl: row.pictureUrl,
        channelId: row.channelId, channel: "LINE" as const, status: row.status.toUpperCase(), favorite: row.favorite, unread: row.unread,
        lastMessage: message ? inboxMessage(message) : null, lastMessageAt: row.activityAt.toISOString() } satisfies InboxConversation;
    }));
    const last = page.at(-1);
    return { items, nextCursor: rows.length > query.limit && last ? encodeCursor(last.id, last.activityAt, scope) : null };
  }

  async history(userId: string, merchantId: string, conversationId: string, value: { cursor?: string; limit: number }) {
    await this.merchants.findForMember(userId, merchantId, "chat.manage");
    // Old conversation links resolve to the canonical room without moving immutable AI records.
    const room = await this.prismaService.conversation.findFirst({ where: {
      merchantId, mainConversationId: null,
      OR: [{ id: conversationId }, { previousConversations: { some: { id: conversationId, merchantId } } }],
      customer: { merchantId }, channel: { merchantId, platform: { code: { equals: "line", mode: "insensitive" } } },
    }, select: { id: true, customerId: true, channelId: true, status: true,
      customer: { select: { displayName: true, profilePictureUrl: true } } } });
    if (!room) throw new NotFoundException("Conversation not found");
    const scope = cursorScope(["history", merchantId, room.channelId, room.id]);
    const cursor = decodeCursor(value.cursor, scope);
    const rows = await this.prismaService.message.findMany({ where: {
      merchantId, conversation: { merchantId, customerId: room.customerId, channelId: room.channelId,
        OR: [{ id: room.id }, { mainConversationId: room.id }] },
      ...(cursor ? { OR: [{ createdAt: { lt: new Date(cursor.at) } }, { createdAt: new Date(cursor.at), id: { lt: cursor.id } }] } : {}),
    }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: value.limit + 1,
    select: { id: true, senderType: true, content: true, createdAt: true, metadata: true, messageType: true, receivedAt: true } });
    const page = rows.slice(0, value.limit), oldest = page.at(-1);
    this.profiles?.schedule({ merchantId, customerId: room.customerId, channelId: room.channelId });
    return { conversationId: room.id, customer: { customerId: room.customerId,
      displayName: room.customer.displayName?.trim() || "ลูกค้า LINE", pictureUrl: room.customer.profilePictureUrl },
      status: room.status, items: page.reverse().map(inboxMessage),
      nextCursor: rows.length > value.limit && oldest ? encodeCursor(oldest.id, oldest.createdAt, scope) : null };
  }

  async findLatestMessages(userId: string, merchantId: string): Promise<LatestMessageDto[]> {
    // Reuse the existing read policy: an active membership, regardless of write role.
    await this.merchants.findForMember(userId, merchantId, "chat.manage");
    const messages = await this.prismaService.message.findMany({
      where: {
        merchantId,
        senderType: SenderType.CUSTOMER,
        messageType: MessageType.TEXT,
        conversation: {
          merchantId,
          customer: { merchantId },
          channel: {
            merchantId,
            platform: {
              is: {
                code: {
                  equals: "line",
                  mode: "insensitive",
                },
              },
            },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: this.latestMessagesLimit,
      select: {
        id: true,
        content: true,
        createdAt: true,
        conversation: {
          select: {
            customer: {
              select: {
                displayName: true,
                externalUserId: true,
                profilePictureUrl: true,
              },
            },
          },
        },
      },
    });

    return messages.map((message: (typeof messages)[number]) => ({
      id: message.id,
      customerName:
        message.conversation.customer.displayName?.trim() ||
        message.conversation.customer.externalUserId ||
        "Customer",
      customerAvatar:
        message.conversation.customer.profilePictureUrl ?? undefined,
      message: message.content,
      timestamp: message.createdAt.toISOString(),
      // TODO: Replace with persisted read-state when that field exists in the schema.
      unread: true,
      channel: "LINE",
    }));
  }
}
