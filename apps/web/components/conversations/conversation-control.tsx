"use client";
import { useEffect, useRef, useState } from "react";
import { Bot } from "lucide-react";
import type { ManagedConversation } from "../../lib/conversation-management-api";
import { useConversationActions } from "../../hooks/use-conversation-management";
import styles from "./conversations.module.css";

export function ConversationControl({ data }: { data: ManagedConversation }) {
  const actions = useConversationActions(data.merchantId, data.conversationId);
  const [confirmation, setConfirmation] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (confirmation !== null) dialog.current?.showModal(); else dialog.current?.close(); }, [confirmation]);
  async function returnToAi() {
    if (confirmation === null) return;
    if (await actions.change("return-to-ai", { expectedRevision: confirmation })) setConfirmation(null);
  }
  return <div className={styles.controls}>
    {data.assignee && <small>ผู้ดูแล: {data.assignee.name}</small>}
    {data.permissions.canTakeover && <button className={styles.primary} disabled={actions.pending} onClick={() => void actions.change("takeover", {
      expectedRevision: data.controlRevision, ...(data.issue && ["OPEN", "ASSIGNED"].includes(data.issue.status) ? { issueId: data.issue.id } : {}),
    })}>{actions.pending ? "กำลังรับช่วง…" : "รับช่วงต่อ"}</button>}
    {data.permissions.canReturnToAi && <button className={styles.outline} disabled={actions.pending} onClick={() => setConfirmation(data.controlRevision)}><Bot size={16} />ส่งกลับให้ AI ดูแล</button>}
    {actions.error && confirmation === null && <p className={styles.feedback} role="alert">{actions.error}</p>}
    <dialog ref={dialog} className={styles.controlDialog} aria-label="ส่งกลับให้ AI ดูแลลูกค้า?" onCancel={event => { event.preventDefault(); if (!actions.pending) setConfirmation(null); }}>
      <h2>ส่งกลับให้ AI ดูแลลูกค้า?</h2>
      <p>Chatto AI จะกลับมาตอบข้อความใหม่โดยอัตโนมัติ โดยใช้บริบทการสนทนาเดิม คุณสามารถรับช่วงต่ออีกครั้งได้ทุกเมื่อ</p>
      {actions.error && <p role="alert" className={styles.feedback}>{actions.error}</p>}
      <div><button className={styles.outline} disabled={actions.pending} onClick={() => setConfirmation(null)}>ยกเลิก</button><button className={styles.primary} disabled={actions.pending} onClick={() => void returnToAi()}>{actions.pending ? "กำลังส่งกลับ…" : "ยืนยัน"}</button></div>
    </dialog>
  </div>;
}
