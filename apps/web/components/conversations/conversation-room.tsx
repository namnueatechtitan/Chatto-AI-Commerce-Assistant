"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Mail, MapPin, Phone, Star } from "lucide-react";
import { useConversationHistory } from "../../hooks/use-conversation-inbox";
import { useConversationActions, useManagedConversation } from "../../hooks/use-conversation-management";
import { changeConversation } from "../../lib/conversation-management-api";
import { CustomerAvatar } from "../dashboard/conversation-workspace";
import { HumanMessageComposer } from "./human-message-composer";
import { ConversationControl } from "./conversation-control";
import styles from "./conversations.module.css";
import { ChattoAIAvatar } from "../ai/chatto-ai-avatar";

export function StatusBadge({ status }: { status: string }) {
  const label = status === "HANDOVER_REQUESTED" || ["OPEN", "ASSIGNED"].includes(status) ? "รอรับช่วงต่อ" : status === "HUMAN_ACTIVE" || status === "IN_PROGRESS" ? "แอดมินดูแลอยู่" : ["RESOLVED", "CLOSED"].includes(status) ? "แก้ไขแล้ว" : "AI ดูแลอยู่";
  const tone = label === "รอรับช่วงต่อ" ? styles.waiting : label === "แอดมินดูแลอยู่" ? styles.handling : styles.resolved;
  return <span className={`${styles.badge} ${tone}`}>{label}</span>;
}
const thaiDay = (value: string) => new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
const thaiTime = (value: string) => new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const deliveryLabels: Record<string, string> = { reserved: "รอตรวจสอบการส่ง", sending: "กำลังส่ง", delivered: "LINE รับข้อความแล้ว", rejected: "ส่งไม่สำเร็จ", unknown: "ยังยืนยันการส่งไม่ได้", suppressed: "ระงับการส่ง" };

export function ConversationRoom({ merchantId, id, issueId, onBack }: { merchantId: string; id: string; issueId?: string; onBack: () => void }) {
  const detail = useManagedConversation(merchantId, id, issueId);
  const history = useConversationHistory(merchantId, id);
  const actions = useConversationActions(merchantId, id);
  const [note, setNote] = useState(""), [saved, setSaved] = useState(false), [assignee, setAssignee] = useState("");
  const draftState = useState("");
  const sendRequestId = useRef<string | null>(null);
  const noteId = useRef<string | null>(null);
  const viewport = useRef<HTMLDivElement>(null), previousHeight = useRef<{ height: number; top: number } | null>(null);
  const nearBottom = useRef(true), previousLast = useRef<string | undefined>(undefined), readId = useRef<string | undefined>(undefined);
  const lastId = history.messages.at(-1)?.id;
  const lastActivity = `${lastId ?? ""}:${detail.data?.issue?.id ?? ""}`;
  const latestReceived = history.messages.reduce<(typeof history.messages)[number] | undefined>((last, item) => !last || (item.receivedAt ?? item.timestamp) > (last.receivedAt ?? last.timestamp) ? item : last, undefined);
  useLayoutEffect(() => {
    const body = viewport.current;
    if (!body) return;
    if (previousHeight.current) { body.scrollTop = previousHeight.current.top + body.scrollHeight - previousHeight.current.height; previousHeight.current = null; }
    else if (previousLast.current !== lastActivity && nearBottom.current) body.scrollTop = body.scrollHeight;
    previousLast.current = lastActivity;
  }, [lastActivity, history.messages.length, detail.data]);
  function read() {
    if (!detail.data || !latestReceived || !viewport.current?.getClientRects().length || document.visibilityState !== "visible" || !nearBottom.current || readId.current === latestReceived.id) return;
    readId.current = latestReceived.id;
    void changeConversation(merchantId, id, "read", { messageId: latestReceived.id }).then(() => actions.refresh()).catch(() => { readId.current = undefined; });
  }
  useEffect(() => { read(); const visible = () => read(); document.addEventListener("visibilitychange", visible); window.addEventListener("focus", visible); return () => { document.removeEventListener("visibilitychange", visible); window.removeEventListener("focus", visible); }; }, [latestReceived?.id, detail.data?.conversationId]);
  if (detail.error) return <section className={styles.room}><button onClick={onBack}>← กลับ</button><p role="alert">{detail.error.message}</p><button onClick={() => void detail.refetch()}>ลองใหม่</button></section>;
  if (!detail.data) return <section className={styles.room}><p role="status" className={styles.empty}>กำลังโหลดการสนทนา…</p></section>;
  const data = detail.data;
  const ticket = data.issue;
  const escalationEvent = ticket && <div className={styles.systemEvent} data-issue-event={ticket.id}>AI ส่งต่อให้แอดมิน · เหตุผล: {ticket.reason}<time dateTime={ticket.createdAt}>{thaiDay(ticket.createdAt)} {thaiTime(ticket.createdAt)}</time></div>;
  async function saveNote() {
    if (!note.trim()) return;
    noteId.current ??= crypto.randomUUID();
    if (await actions.change("note", { content: note.trim(), requestId: noteId.current })) { setNote(""); noteId.current = null; setSaved(true); }
  }
  return <>
    <section className={styles.room} aria-label="การสนทนาที่เลือก">
      <header className={styles.roomHeader}><button className={styles.mobileBack} aria-label="กลับไปรายการแชท" onClick={onBack}><ArrowLeft size={18} /></button><CustomerAvatar message={{ customerAvatar: data.customer.pictureUrl ?? undefined }} /><strong>{data.customer.displayName}</strong><span className={styles.line}>LINE</span>
        <div className={styles.headerActions}><StatusBadge status={data.status} /><button aria-label="แชทโปรด" aria-pressed={data.favorite} disabled={actions.pending} onClick={() => void actions.change("favorite", { favorite: !data.favorite })}><Star size={18} fill={data.favorite ? "currentColor" : "none"} /></button>
          <ConversationControl data={data} /></div>
      </header>
      {actions.error && <p className={styles.feedback} role="alert">{actions.error}</p>}
      {data.permissions.canResolveIssue && ticket && <details className={styles.resolve}><summary>แก้ไขปัญหานี้แล้ว</summary><p>ยืนยันว่าจัดการปัญหาลูกค้าเรียบร้อยแล้ว</p><button className={styles.outline} disabled={actions.pending} onClick={() => void actions.change("resolve", { issueId: ticket.id })}>ยืนยันแก้ไขแล้ว</button></details>}
      <div className={styles.summary}><strong><ChattoAIAvatar size={20}/>สรุปโดย AI :</strong><span>{ticket?.summary || "ยังไม่มีสรุปที่บันทึกไว้"}</span>{ticket?.summary && <small>สรุปที่บันทึกไว้ อาจไม่รวมข้อความล่าสุด</small>}</div>
      <dl className={styles.orderBar}>{["สินค้า", "ออเดอร์", "ยอดรวม", "สถานะ"].map(label => <div key={label}><dt>{label}</dt><dd>ไม่มีข้อมูลออเดอร์ที่เชื่อมโยง</dd></div>)}</dl>
      <div className={styles.timeline} ref={viewport} aria-busy={history.isLoading} onScroll={event => { const el = event.currentTarget; nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; if (nearBottom.current) read(); }}>
        {history.error ? <p role="alert">{history.error}<button onClick={history.refresh}>ลองใหม่</button></p> : history.isLoading ? <p role="status">กำลังโหลดข้อความ…</p> : <>
          {history.hasNextPage && <button className={styles.loadMore} disabled={history.isFetchingNextPage} onClick={() => { if (viewport.current) previousHeight.current = { height: viewport.current.scrollHeight, top: viewport.current.scrollTop }; void history.loadMore().then(result => { if (result.isError) previousHeight.current = null; }); }}>โหลดข้อความก่อนหน้า</button>}
          {!history.messages.length && <p className={styles.empty}>ยังไม่มีข้อความ</p>}
          {history.messages.map((message, index) => <div key={message.id}>
            {ticket && ticket.createdAt <= message.timestamp && (index ? history.messages[index - 1].timestamp < ticket.createdAt : !history.hasNextPage || ticket.createdAt >= message.timestamp) && escalationEvent}
            {(index === 0 || thaiDay(history.messages[index - 1].timestamp) !== thaiDay(message.timestamp)) && <p className={styles.day}>{thaiDay(message.timestamp)}</p>}
            <div data-message-id={message.id} data-sender={message.senderType} className={message.senderType === "SYSTEM" ? styles.systemEvent : message.senderType === "CUSTOMER" ? styles.inbound : styles.outbound}>
              {message.senderType === "CUSTOMER" && <div className={styles.messageAvatar}><CustomerAvatar message={{ customerAvatar: data.customer.pictureUrl ?? undefined }} /></div>}
              {message.senderType !== "SYSTEM" && <span className={message.senderType==="AI"?styles.aiAttribution:undefined}>{message.senderType === "CUSTOMER" ? data.customer.displayName : message.senderType === "AI" ? <><ChattoAIAvatar size={28}/>Chatto</> : `${message.senderName || "แอดมิน"} · ผู้ดูแล`}</span>}
              <p>{message.content}</p><time dateTime={message.timestamp}>{thaiTime(message.timestamp)}</time>{message.deliveryStatus && <small>{deliveryLabels[message.deliveryStatus] ?? "ไม่ทราบสถานะการส่ง"}</small>}
            </div>
          </div>)}
          {ticket && (!history.messages.length || ticket.createdAt > history.messages[history.messages.length - 1].timestamp) && escalationEvent}
        </>}
      </div>
      <HumanMessageComposer key={data.conversationId} merchantId={merchantId} conversationId={data.conversationId} canSend={data.permissions.canSend} draftState={draftState} requestIdRef={sendRequestId} />
    </section>
    <details className={styles.customerPanel} open><summary>ข้อมูลลูกค้า</summary><div className={styles.customerIdentity}><CustomerAvatar message={{ customerAvatar: data.customer.pictureUrl ?? undefined }} /><h2>{data.customer.displayName}</h2><p>LINE</p><div className={styles.contacts}>{data.customer.email ? <a href={`mailto:${encodeURIComponent(data.customer.email)}`} aria-label="อีเมลลูกค้า"><Mail size={16} /></a> : <button disabled aria-label="ไม่มีอีเมล"><Mail size={16} /></button>}{data.customer.phone ? <a href={`tel:${encodeURIComponent(data.customer.phone)}`} aria-label="โทรศัพท์ลูกค้า"><Phone size={16} /></a> : <button disabled aria-label="ไม่มีเบอร์โทรศัพท์"><Phone size={16} /></button>}<button disabled aria-label="ไม่มีที่อยู่"><MapPin size={16} /></button></div></div>
      <section className={styles.detailsCard}><h3>ผู้ดูแล</h3><p>{data.assignee?.name || "ยังไม่มีผู้ดูแล"}</p>{data.permissions.canAssign && <><select aria-label="เลือกผู้ดูแล" value={assignee} onChange={event => setAssignee(event.target.value)}><option value="">เลือกผู้ดูแล</option>{data.members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select><button disabled={!assignee || actions.pending} onClick={() => void actions.change("assign", { memberId: assignee })}>บันทึกผู้ดูแล</button></>}</section>
      <section className={styles.detailsCard}><h3>เพิ่มโน้ต</h3><p className={styles.muted}>ภายในร้านเท่านั้น ไม่ส่งไป LINE</p><textarea aria-label="โน้ตภายใน" placeholder="เพิ่มโน้ตที่นี่..." maxLength={4000} value={note} disabled={!data.permissions.canNote || actions.pending} onChange={event => { setNote(event.target.value); noteId.current = null; setSaved(false); }} /><button disabled={!data.permissions.canNote || !note.trim() || actions.pending} onClick={() => void saveNote()}>บันทึกโน้ต</button>{saved && <p role="status">บันทึกแล้ว</p>}<div className={styles.notes}>{data.notes.length ? data.notes.map(note => <article key={note.id}><p>{note.content}</p><small>{note.authorName} · {thaiDay(note.createdAt)} {thaiTime(note.createdAt)}</small></article>) : <p className={styles.muted}>ยังไม่มีโน้ต</p>}</div></section>
    </details>
  </>;
}
