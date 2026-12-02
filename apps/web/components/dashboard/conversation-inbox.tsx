"use client";
import { ArrowLeft, LockKeyhole, Search, Send } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useConversationHistory, useConversationInbox } from "../../hooks/use-conversation-inbox";
import type { ConversationOwnership } from "../../lib/dashboard-model";
import type { InboxConversation } from "../../types/inbox";
import { CustomerAvatar, OwnershipBadge } from "./conversation-workspace";
import { LiveMessagesError } from "./LiveMessagesError";
import styles from "./merchant-dashboard.module.css";

function ownership(status: string): ConversationOwnership | undefined {
  return status === "AI_ACTIVE" ? "AI" : status === "HANDOVER_REQUESTED" ? "WAITING_HANDOVER" : status === "HUMAN_ACTIVE" ? "HUMAN" : undefined;
}
function timestamp(value: string) {
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
const deliveryLabels: Record<string, string> = {
  reserved: "สร้างแล้ว รอส่ง", sending: "กำลังส่ง", delivered: "ส่งสำเร็จ",
  rejected: "ส่งไม่สำเร็จ", unknown: "ยังยืนยันการส่งไม่ได้", suppressed: "ระงับการส่ง",
};

function HistoryPanel({ merchantId, room, merchantName, onBack }: {
  merchantId: string; room: InboxConversation; merchantName: string; onBack: () => void;
}) {
  const history = useConversationHistory(merchantId, room.conversationId);
  const body = useRef<HTMLDivElement>(null), viewport = useRef<{ height: number; top: number } | null>(null);
  const nearBottom = useRef(true), previousLast = useRef<string | undefined>(undefined);
  const lastId = history.messages.at(-1)?.id;
  useLayoutEffect(() => {
    const element = body.current;
    if (!element) return;
    if (viewport.current) {
      element.scrollTop = viewport.current.top + element.scrollHeight - viewport.current.height;
      viewport.current = null;
    } else if (lastId !== previousLast.current && nearBottom.current) element.scrollTop = element.scrollHeight;
    previousLast.current = lastId;
  }, [lastId, history.messages.length]);
  const customer = history.customer ?? room;
  return <section className={styles.chatPanel} aria-label="ประวัติการสนทนา">
    <header className={styles.chatHeader}>
      <button className={`${styles.iconButton} ${styles.mobileBack}`} aria-label="กลับไปรายการสนทนา" onClick={onBack}><ArrowLeft size={18} /></button>
      <CustomerAvatar message={{ customerAvatar: customer.pictureUrl ?? undefined }} />
      <div className={styles.customerHeading}><strong>{customer.displayName}</strong><span><span className={styles.lineBadge}>LINE</span></span></div>
      <OwnershipBadge ownership={ownership(history.status ?? room.status)} />
      <button className={styles.primaryButton} disabled title="ระบบรับช่วงต่อยังไม่พร้อมใช้งาน">รับช่วงต่อ</button>
    </header>
    <div className={styles.chatBody} ref={body} onScroll={event => {
      const element = event.currentTarget;
      nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
    }} aria-busy={history.isLoading}>
      {history.isLoading ? <p className={styles.dateLabel} role="status">กำลังโหลดประวัติการสนทนา…</p>
        : history.error ? <LiveMessagesError message={history.error} requiresLogin={history.requiresLogin} onRetry={history.refresh} />
        : <>
          {history.hasNextPage && <button className={`${styles.outlineButton} ${styles.loadMore}`} disabled={history.isFetchingNextPage} onClick={() => {
            if (body.current) viewport.current = { height: body.current.scrollHeight, top: body.current.scrollTop };
            void history.loadMore().then(result => { if (result.isError) viewport.current = null; });
          }}>{history.isFetchingNextPage ? "กำลังโหลด…" : "โหลดข้อความก่อนหน้า"}</button>}
          {!history.messages.length && <p className={styles.dateLabel}>ยังไม่มีข้อความที่บันทึกไว้</p>}
          {history.messages.map(message => <div data-message-id={message.id} data-sender={message.senderType}
            className={message.senderType === "CUSTOMER" ? styles.inbound : message.senderType === "SYSTEM" ? styles.systemMessage : styles.outbound} key={message.id}>
            <span>{message.senderType === "CUSTOMER" ? customer.displayName : message.senderType === "AI" ? "AI" : message.senderType === "MERCHANT" ? `${merchantName} · แอดมิน` : "ระบบ"}</span>
            <p>{message.content}</p>
            <time dateTime={message.timestamp}>{timestamp(message.timestamp)}</time>
            {message.deliveryStatus && <small className={styles.deliveryStatus} data-delivery={message.deliveryStatus}>{deliveryLabels[message.deliveryStatus] ?? message.deliveryStatus}</small>}
          </div>)}
        </>}
    </div>
    <form className={styles.composer} onSubmit={event => event.preventDefault()}>
      <label htmlFor="inbox-draft"><LockKeyhole size={15} aria-hidden="true" />การตอบข้อความโดยแอดมินยังไม่พร้อมใช้งาน</label>
      <textarea id="inbox-draft" rows={2} disabled placeholder="ยังไม่สามารถส่งข้อความจากหน้านี้ได้" />
      <div><small>แสดงเฉพาะประวัติที่ระบบบันทึกไว้</small><button className={styles.primaryButton} disabled type="submit">ส่ง<Send size={15} /></button></div>
    </form>
  </section>;
}

export function ConversationInbox({ merchantId, merchantName, feed, search, onSearch }: {
  merchantId: string; merchantName: string; feed: ReturnType<typeof useConversationInbox>;
  search: string; onSearch: (value: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null), [detailOpen, setDetailOpen] = useState(false);
  const selected = feed.items.find(room => room.conversationId === selectedId) ?? feed.items[0];
  useEffect(() => {
    if (!selectedId && feed.items[0]) setSelectedId(feed.items[0].conversationId);
  }, [selectedId, feed.items]);
  return <div className={`${styles.workspace} ${detailOpen && selected ? styles.detailOpen : ""}`} data-preview={false}>
    <section className={styles.conversationList} aria-label="รายการสนทนา">
      <div className={styles.tabs}>การสนทนา ({feed.items.length}{feed.hasNextPage ? "+" : ""})</div>
      <label className={styles.search}><Search size={15} aria-hidden="true" /><input type="search" maxLength={200} aria-label="ค้นหาลูกค้าหรือข้อความ" placeholder="ชื่อลูกค้า หรือข้อความ" value={search} onChange={event => onSearch(event.target.value)} /></label>
      <div className={styles.listRows} aria-busy={feed.isLoading || feed.searching}>
        {feed.isLoading ? <p className={styles.empty} role="status">กำลังโหลดการสนทนา…</p>
          : feed.error ? <LiveMessagesError onRetry={feed.refresh} message={feed.error} requiresLogin={feed.requiresLogin} />
          : feed.items.length ? feed.items.map(room => <button data-conversation-id={room.conversationId} className={`${styles.conversationRow} ${selected?.conversationId === room.conversationId ? styles.selectedRow : ""}`} key={room.conversationId} aria-pressed={selected?.conversationId === room.conversationId} onClick={() => { setSelectedId(room.conversationId); setDetailOpen(true); }}>
            <CustomerAvatar message={{ customerAvatar: room.pictureUrl ?? undefined }} />
            <span className={styles.rowContent}><span><strong>{room.displayName}</strong><time dateTime={room.lastMessageAt}>{timestamp(room.lastMessageAt)}</time></span>
              <span className={styles.messagePreview}>{room.lastMessage?.senderType === "AI" ? "AI: " : room.lastMessage?.senderType === "MERCHANT" ? "แอดมิน: " : ""}{room.lastMessage?.content || "ยังไม่มีข้อความ"}</span>
              <span><span className={styles.lineBadge}>LINE</span><OwnershipBadge ownership={ownership(room.status)} /></span>
            </span>
          </button>) : <p className={styles.empty}>{search.trim() ? "ไม่พบการสนทนาที่ค้นหา" : "ยังไม่มีการสนทนาผ่าน LINE"}</p>}
        {feed.hasNextPage && <button className={`${styles.outlineButton} ${styles.loadMore}`} disabled={feed.isFetchingNextPage} onClick={feed.loadMore}>{feed.isFetchingNextPage ? "กำลังโหลด…" : "โหลดการสนทนาเพิ่มเติม"}</button>}
      </div>
    </section>
    {selected ? <HistoryPanel key={selected.conversationId} merchantId={merchantId} room={selected} merchantName={merchantName} onBack={() => setDetailOpen(false)} /> : <p className={styles.empty}>เลือกการสนทนาเพื่อดูประวัติ</p>}
  </div>;
}
