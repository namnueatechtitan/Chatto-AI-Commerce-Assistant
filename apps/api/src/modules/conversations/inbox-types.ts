import { BadRequestException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { isUUID } from "class-validator";

export interface InboxMessage {
  id: string;
  senderType: "CUSTOMER" | "AI" | "MERCHANT" | "SYSTEM";
  content: string;
  timestamp: string;
  deliveryStatus: string | null;
  senderName?: string;
  messageType?: string;
  receivedAt?: string;
}
export interface InboxCustomer { customerId: string; displayName: string; pictureUrl: string | null }
export interface InboxConversation extends InboxCustomer {
  favorite?: boolean;
  unread?: boolean;
  conversationId: string;
  channelId: string;
  channel: "LINE";
  status: string;
  lastMessage: InboxMessage | null;
  lastMessageAt: string;
}
export interface InboxQuery { channelId?: string; search: string; cursor?: string; limit: number; unread?: boolean }
export interface PageCursor { id: string; at: string; scope: string }

export function cursorScope(parts: string[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("base64url");
}
export function encodeCursor(id: string, at: Date, scope: string): string {
  return Buffer.from(JSON.stringify({ id, at: at.toISOString(), scope })).toString("base64url");
}
export function decodeCursor(value: string | undefined, scope: string): PageCursor | null {
  if (value === undefined) return null;
  try {
    if (!value || value.length > 1024 || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error();
    const cursor = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as PageCursor;
    if (!cursor || cursor.scope !== scope || !isUUID(cursor.id) || typeof cursor.at !== "string" ||
        new Date(cursor.at).toISOString() !== cursor.at) throw new Error();
    return cursor;
  } catch { throw new BadRequestException("Invalid inbox cursor"); }
}

export function inboxMessage(row: { id: string; senderType: string; content: string; createdAt: Date; metadata: unknown; messageType?: string; receivedAt?: Date }): InboxMessage {
  const delivery = (row.metadata as { line?: { delivery?: unknown } } | null)?.line?.delivery;
  const statuses = ["reserved", "sending", "delivered", "rejected", "unknown", "suppressed"];
  const senderName = (row.metadata as { human?: { senderName?: unknown } } | null)?.human?.senderName;
  const labels: Record<string, string> = { IMAGE: "ส่งรูปภาพ", STICKER: "ส่งสติกเกอร์", PRODUCT_CARD: "ส่งข้อมูลสินค้า", ORDER_SUMMARY: "ส่งข้อมูลออเดอร์", PAYMENT_QR: "ส่ง QR" };
  return { id: row.id, senderType: row.senderType === "HUMAN_AGENT" ? "MERCHANT" :
    row.senderType === "AI" || row.senderType === "CUSTOMER" ? row.senderType : "SYSTEM",
    content: row.messageType && labels[row.messageType] ? labels[row.messageType] : row.content, timestamp: row.createdAt.toISOString(),
    ...(typeof senderName === "string" && senderName.length <= 255 ? { senderName } : {}),
    ...(row.messageType ? { messageType: row.messageType } : {}),
    ...(row.receivedAt ? { receivedAt: row.receivedAt.toISOString() } : {}),
    deliveryStatus: typeof delivery === "string" && statuses.includes(delivery) ? delivery : null };
}
