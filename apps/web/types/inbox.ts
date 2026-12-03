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
  unread?: boolean;
  favorite?: boolean;
  conversationId: string;
  channelId: string;
  channel: "LINE";
  status: string;
  lastMessage: InboxMessage | null;
  lastMessageAt: string;
}
export interface InboxPage { items: InboxConversation[]; nextCursor: string | null }
export interface InboxHistory {
  conversationId: string;
  customer: InboxCustomer;
  status: string;
  items: InboxMessage[];
  nextCursor: string | null;
}
