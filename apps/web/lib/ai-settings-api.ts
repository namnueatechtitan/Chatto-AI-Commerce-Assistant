import type {
  AiContextPayload,
  AiSettingsResponse,
} from "./ai-context-settings";
export interface SavedAiSettings extends AiSettingsResponse {
  policyRevision: string;
  configured:boolean;
}
export interface AiFaq {
  id?: string;
  question: string;
  answer: string;
}
export interface AiFaqSnapshot {
  faqs: AiFaq[];
  knowledgeRevision: string;
}
export interface AiSupport {
  products: number;
  documents: number;
  stock: string;
  prices: string;
  promotions: string;
  memory: string;
}
export interface PlaygroundMessage {
  id: string;
  sender_type: "customer" | "ai";
  content: string;
  created_at: string;
  decision: "answer" | "clarify" | "handover" | null;
  diagnostics?: {
    model: string;
    latencyMs: number;
    sourceCount: number;
    decision: string;
    reason: string;
    policyRevision: string;
  };
}
export interface PlaygroundTranscript {
  sessionId: string;
  messages: PlaygroundMessage[];
}
export class AiSettingsError extends Error {
  constructor(
    public status: number,
    public code?: string,
  ) {
    super(
      code === "AI_TIMEOUT"
        ? "AI ใช้เวลานานเกินกำหนด กรุณาลองอีกครั้ง"
        : code === "AI_BUSY"
          ? "AI กำลังประมวลผลคำขออื่น กรุณาลองใหม่อีกสักครู่"
          : code === "TEST_RATE_LIMIT"
            ? "ทดลองหลายครั้งแล้ว กรุณารอสักครู่ก่อนลองใหม่"
            : code === "TEST_RESET_REQUIRED"
              ? "ครบจำนวนข้อความทดลองแล้ว กรุณาเริ่มบทสนทนาใหม่"
              : status === 401
                ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่"
                : status === 403 || status === 404
                  ? "ไม่มีสิทธิ์หรือเซสชันทดลองนี้ไม่พร้อมใช้งาน"
                  : status === 409
                    ? "ข้อมูลหรือการตั้งค่าเปลี่ยนแล้ว กรุณาโหลดค่าที่บันทึกล่าสุดก่อนลองใหม่"
                    : status === 400
                      ? "กรุณาตรวจสอบข้อมูลและความยาวข้อความ"
                      : "AI หรือเครือข่ายยังไม่พร้อมใช้งาน กรุณาลองใหม่",
    );
  }
}
async function request<T>(
  merchantId: string,
  path: string,
  method: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(merchantId))
    throw new AiSettingsError(400);
  const response = await fetch(`/api/merchants/${merchantId}/${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([
          signal,
          AbortSignal.timeout(path.endsWith("/messages") ? 50000 : 30000),
        ])
      : AbortSignal.timeout(30000),
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch((error:unknown)=>{
    if(signal?.aborted)throw error;
    throw new AiSettingsError(503,error instanceof Error&&error.name==="TimeoutError"?"AI_TIMEOUT":"NETWORK_UNAVAILABLE");
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      code?: string;
    } | null;
    throw new AiSettingsError(response.status, error?.code);
  }
  return response.json().catch(()=>{throw new AiSettingsError(503);}) as Promise<T>;
}
export const readAiSettings = (id: string, signal?: AbortSignal) =>
  request<SavedAiSettings>(id, "ai-settings", "GET", undefined, signal);
export const saveAiSettings = (
  id: string,
  value: Partial<AiContextPayload> & { policyRevision: string },
) => request<SavedAiSettings>(id, "ai-settings", "PATCH", value);
export const readAiSupport = (id: string, signal?: AbortSignal) =>
  request<AiSupport>(id, "ai-settings/support", "GET", undefined, signal);
export const readAiFaqs = (id: string, signal?: AbortSignal) =>
  request<AiFaqSnapshot>(id, "ai-settings/faqs", "GET", undefined, signal);
export const saveAiFaqs = (id: string, value: AiFaqSnapshot) =>
  request<AiFaqSnapshot>(id, "ai-settings/faqs", "PATCH", value);
export const playgroundReadiness = (id: string, signal?: AbortSignal) =>
  request<{ ready: boolean }>(
    id,
    "ai-playground/readiness",
    "GET",
    undefined,
    signal,
  );
export const createPlayground = (id: string, signal: AbortSignal) =>
  request<PlaygroundTranscript>(
    id,
    "ai-playground/sessions",
    "POST",
    {},
    signal,
  );
export const sendPlayground = (
  id: string,
  sessionId: string,
  requestId: string,
  text: string,
  signal: AbortSignal,
) =>
  request<PlaygroundTranscript>(
    id,
    `ai-playground/sessions/${sessionId}/messages`,
    "POST",
    { requestId, text },
    signal,
  );
export const resetPlayground = (id: string, sessionId: string) =>
  request<{ reset: boolean }>(
    id,
    `ai-playground/sessions/${sessionId}/reset`,
    "POST",
    {},
  );
