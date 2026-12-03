"use client";
import { useEffect, useRef, useState } from "react";
import { Link2, LockKeyhole, Send, Smile } from "lucide-react";
import { useConversationActions } from "../../hooks/use-conversation-management";
import styles from "./conversations.module.css";

export function HumanMessageComposer({ merchantId, conversationId, canSend, draftState, requestIdRef }: { merchantId: string; conversationId: string; canSend: boolean; draftState?: [string, (value: string) => void]; requestIdRef?: { current: string | null } }) {
  const localDraft = useState("");
  const [draft, setDraft] = draftState ?? localDraft;
  const [emojiOpen, setEmojiOpen] = useState(false), [feedback, setFeedback] = useState<string | null>(null);
  const localRequestId = useRef<string | null>(null);
  const requestId = requestIdRef ?? localRequestId;
  const actions = useConversationActions(merchantId, conversationId);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (actions.pending || !restoreFocus.current) return;
    restoreFocus.current = false;
    const input = textarea.current;
    if (canSend && input && (document.activeElement === document.body || input.form?.contains(document.activeElement))) {
      input.focus({ preventScroll: true });
    }
  }, [actions.pending, canSend]);
  async function send() {
    if (!canSend || !draft.trim() || actions.pending) return;
    requestId.current ??= crypto.randomUUID();
    restoreFocus.current = true;
    const result = await actions.change<{ deliveryStatus: string }>("send", { content: draft.trim(), requestId: requestId.current });
    if (result?.deliveryStatus === "delivered") { setDraft(""); requestId.current = null; setFeedback("LINE รับข้อความแล้ว"); }
    else if (result) setFeedback(result.deliveryStatus === "rejected" ? "LINE ปฏิเสธข้อความ ข้อความยังไม่ถูกส่ง" : "ยังยืนยันการส่งไม่ได้ ตรวจสอบสถานะในประวัติก่อนส่งใหม่");
  }
  return <form className={styles.composer} aria-busy={actions.pending} onSubmit={event => { event.preventDefault(); void send(); }}>
    <label className={styles.composerLabel}><LockKeyhole size={15} aria-hidden="true" />{canSend ? "ข้อความถึงลูกค้า · Shift+Enter ขึ้นบรรทัดใหม่" : "รับช่วงต่อก่อน เพื่อพิมพ์ตอบลูกค้า"}
      <textarea ref={textarea} aria-label="ข้อความถึงลูกค้า" maxLength={5000} rows={2} value={draft} disabled={!canSend || actions.pending}
        placeholder={canSend ? "พิมพ์ข้อความตอบลูกค้า..." : "รับช่วงต่อก่อน เพื่อพิมพ์ตอบลูกค้า"}
        onChange={event => { setDraft(event.target.value); requestId.current = null; setFeedback(null); }}
        onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} />
    </label>
    <div className={styles.composerTools}><div><button type="button" disabled title="ยังไม่รองรับไฟล์แนบ" aria-label="แนบไฟล์ (ยังไม่รองรับ)"><Link2 size={18} /></button><button type="button" disabled={!canSend || actions.pending} aria-expanded={emojiOpen} aria-label="เพิ่มอีโมจิ" onClick={() => setEmojiOpen(value => !value)}><Smile size={18} /></button>
      {emojiOpen && canSend && <span>{["😊", "🙏", "👍", "❤️"].map(emoji => <button type="button" key={emoji} onClick={() => { setDraft(draft + emoji); requestId.current = null; setEmojiOpen(false); }}>{emoji}</button>)}</span>}</div>
      <button type="submit" className={styles.primary} disabled={!canSend || !draft.trim() || actions.pending}>{actions.pending ? "กำลังส่ง…" : "ส่ง"}<Send size={15} /></button>
    </div>
    {(actions.error || feedback) && <p role={actions.error ? "alert" : "status"} className={styles.feedback}>{actions.error || feedback}</p>}
  </form>;
}
