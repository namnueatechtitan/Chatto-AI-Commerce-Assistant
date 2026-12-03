export interface ManagedConversation {
  merchantId: string; conversationId: string; status: string; favorite: boolean; controlRevision: number;
  customer: { customerId: string; displayName: string; pictureUrl: string | null; email: string | null; phone: string | null };
  assignee: { id: string; name: string } | null; members: { id: string; name: string }[];
  notes: { id: string; content: string; createdAt: string; authorName: string }[];
  issue: { id: string; summary: string | null; reason: string; status: string; updatedAt: string; createdAt: string } | null;
  permissions: { canTakeover: boolean; canReturnToAi: boolean; canSend: boolean; canAssign: boolean; canNote: boolean; canResolveIssue: boolean };
}
export type IssueFilter = "all" | "waiting" | "handling" | "resolved";
export interface CustomerIssue {
  id: string; conversationId: string; displayName: string; pictureUrl: string | null; reason: string; summary: string | null;
  status: string; createdAt: string; assigneeName: string | null; canTakeover: boolean; controlRevision: number;
}
export interface IssuePage {
  merchantId: string; total: number; page: number; pageSize: number; pages: number;
  counts: Record<IssueFilter, number>; items: CustomerIssue[];
}
export class ConversationActionError extends Error {
  constructor(public readonly status: number, code?: string) {
    const explanations: Record<string, string> = {
      AI_DISABLED: "AI ของร้านถูกปิดอยู่ กรุณาเปิด AI ในการตั้งค่าก่อน",
      AI_NOT_READY: "ข้อมูลร้าน การตั้งค่า AI หรือ LINE OA ยังไม่พร้อม กรุณาตรวจสอบการตั้งค่า",
      AI_UNAVAILABLE: "บริการ AI ยังไม่พร้อมใช้งาน ขณะนี้ผู้ดูแลยังควบคุมแชทอยู่ กรุณาลองใหม่ภายหลัง",
      UNRESOLVED_ISSUE: "ยังมีปัญหาลูกค้าที่ต้องให้ผู้ดูแลจัดการ กรุณาแก้ไขปัญหาก่อนส่งกลับ AI",
      CUSTOMER_BLOCKED: "ลูกค้ารายนี้ถูกบล็อก จึงยังส่งกลับให้ AI ดูแลไม่ได้",
      CONTROL_CHANGED: "ผู้ดูแลหรือสถานะแชทเปลี่ยนแล้ว กรุณาตรวจสอบสถานะล่าสุดแล้วลองอีกครั้ง",
    };
    super(code && explanations[code] || (status === 401 ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" : status === 403 ? "ไม่มีสิทธิ์ทำรายการนี้ หรือยังไม่ได้รับช่วงต่อ"
      : status === 404 ? "ไม่พบข้อมูลหรือไม่มีสิทธิ์เข้าถึง" : status === 409 ? "สถานะเปลี่ยนแล้ว กรุณาโหลดใหม่ก่อนทำรายการ"
      : status === 400 ? "ตรวจสอบข้อมูลก่อนทำรายการ" : "ทำรายการไม่สำเร็จ กรุณาลองใหม่"));
  }
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function request<T>(merchantId: string, suffix: string, signal?: AbortSignal, body?: Record<string, unknown>): Promise<T> {
  if (!uuid.test(merchantId)) throw new ConversationActionError(400);
  const response = await fetch(`/api/conversations/management/${suffix}${suffix.includes("?") ? "&" : "?"}merchantId=${encodeURIComponent(merchantId)}`, {
    method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
    signal: signal ?? AbortSignal.timeout(30000), headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) { const value = await response.json().catch(() => null) as { code?: unknown } | null; throw new ConversationActionError(response.status, typeof value?.code === "string" ? value.code : undefined); }
  const result = await response.json() as T;
  if (!body && (result as { merchantId?: string }).merchantId !== merchantId) throw new ConversationActionError(404);
  return result;
}
function identity(id: string) { if (!uuid.test(id)) throw new ConversationActionError(400); return encodeURIComponent(id); }
export const getConversationDetail = (merchantId: string, id: string, signal?: AbortSignal, issueId?: string) => request<ManagedConversation>(merchantId, identity(id) + (issueId ? `?issueId=${identity(issueId)}` : ""), signal);
export const getConversationStats = (merchantId: string, signal?: AbortSignal) => request<{ merchantId: string; total: number; unread: number }>(merchantId, "stats", signal);
export const getCustomerIssues = (merchantId: string, filter: IssueFilter, page: number, size: number, signal?: AbortSignal) =>
  request<IssuePage>(merchantId, `issues?status=${filter}&page=${page}&pageSize=${size}`, signal);
export const changeConversation = <T = unknown>(merchantId: string, id: string, action: "takeover" | "return-to-ai" | "assign" | "resolve" | "note" | "favorite" | "read" | "send", body: Record<string, unknown>) =>
  request<T>(merchantId, `${identity(id)}/${action}`, undefined, body);
