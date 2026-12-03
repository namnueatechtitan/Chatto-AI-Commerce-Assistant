"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, Star } from "lucide-react";
import { useDashboardMerchant } from "../dashboard/dashboard-shell";
import { CustomerAvatar } from "../dashboard/conversation-workspace";
import { useConversationInbox } from "../../hooks/use-conversation-inbox";
import { useConversationActions, useConversationStats, useCustomerIssues } from "../../hooks/use-conversation-management";
import type { CustomerIssue, IssueFilter } from "../../lib/conversation-management-api";
import { ConversationRoom, StatusBadge } from "./conversation-room";
import styles from "./conversations.module.css";

export function relativeTime(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "เมื่อสักครู่";
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} ชม.ที่แล้ว`;
  return new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
function IssueAction({ issue, merchantId, open }: { issue: CustomerIssue; merchantId: string; open: () => void }) {
  const actions = useConversationActions(merchantId, issue.conversationId);
  return <><button className={issue.canTakeover ? styles.primary : styles.outline} disabled={actions.pending} onClick={() => { if (issue.canTakeover) void actions.change("takeover", { issueId: issue.id, expectedRevision: issue.controlRevision }).then(result => { if (result) open(); }); else open(); }}>{issue.canTakeover ? actions.pending ? "กำลังรับช่วง…" : "รับช่วงต่อ" : "ดูแชท"}</button>{actions.error && <p role="alert" className={styles.feedback}>{actions.error}</p>}</>;
}
function CustomerIssues({ merchantId, open }: { merchantId: string; open: (conversationId: string, issueId: string) => void }) {
  const params = useSearchParams(), router = useRouter();
  const raw = params.get("status") ?? "all";
  const filter: IssueFilter = ["all", "waiting", "handling", "resolved"].includes(raw) ? raw as IssueFilter : "all";
  const page = Math.max(1, Math.min(999999, Number(params.get("page")) || 1));
  const size = [15, 30, 50].includes(Number(params.get("pageSize"))) ? Number(params.get("pageSize")) : 15;
  const issues = useCustomerIssues(merchantId, filter, page, size);
  function change(values: Record<string, string>) { const query = new URLSearchParams(params); Object.entries(values).forEach(([key, value]) => query.set(key, value)); router.push(`/dashboard/conversations?${query}`, { scroll: false }); }
  const data = issues.data;
  return <section className={styles.issuesPanel} aria-labelledby="issues-heading"><div className={styles.issuesHeading}><h2 id="issues-heading">ปัญหาที่ลูกค้าแจ้งเข้ามา</h2><span className={`${styles.badge} ${styles.waiting}`}>{data ? data.counts.waiting : "—"} รายการรอรับช่วงต่อ</span></div>
    <div className={styles.issueFilters} aria-label="กรองปัญหาลูกค้า">{([['all','ทั้งหมด'],['waiting','รอรับช่วงต่อ'],['handling','แอดมินกำลังดูแล'],['resolved','แก้ไขแล้ว']] as const).map(([key, label]) => <button key={key} aria-pressed={filter === key} onClick={() => change({ status: key, page: "1" })}>{label} ({data?.counts[key] ?? "—"})</button>)}</div>
    {issues.error ? <p role="alert" className={styles.empty}>{issues.error.message}<button onClick={() => void issues.refetch()}>ลองใหม่</button></p> : issues.isLoading ? <p className={styles.empty} role="status">กำลังโหลดปัญหาลูกค้า…</p> : !data?.items.length ? <p className={styles.empty}>ยังไม่มีปัญหาลูกค้าในสถานะนี้</p> : <div className={styles.issuesTable}><table><thead><tr><th>ลูกค้า</th><th>ปัญหา</th><th>ออเดอร์</th><th>แจ้งเมื่อ</th><th>สถานะ</th><th><span className={styles.srOnly}>การดำเนินการ</span></th></tr></thead><tbody>{data.items.map(issue => <tr key={issue.id} data-issue-id={issue.id}><td><div className={styles.issueCustomer}><CustomerAvatar message={{ customerAvatar: issue.pictureUrl ?? undefined }} /><div><strong>{issue.displayName}</strong><small>LINE</small></div></div></td><td><strong>{issue.reason}</strong><p>{issue.summary || "ไม่มีรายละเอียดสรุปที่บันทึกไว้"}</p><span className={`${styles.badge} ${styles.waiting}`}>AI ส่งต่อ: {issue.reason}</span></td><td><span className={styles.muted}>ไม่มีออเดอร์ที่เชื่อมโยง</span></td><td><time dateTime={issue.createdAt}>{relativeTime(issue.createdAt)}</time></td><td><StatusBadge status={issue.status} />{issue.assigneeName && <small>{issue.assigneeName}</small>}</td><td><IssueAction merchantId={merchantId} issue={issue} open={() => open(issue.conversationId, issue.id)} /></td></tr>)}</tbody></table></div>}
    {data && <footer className={styles.pagination}><label>แถวต่อหน้า <select aria-label="จำนวนรายการต่อหน้า" value={size} onChange={event => change({ pageSize: event.target.value, page: "1" })}>{[15,30,50].map(size => <option key={size}>{size}</option>)}</select></label><span>{data.total ? (data.page - 1) * size + 1 : 0}–{Math.min(data.page * size, data.total)} of {data.total} rows</span><nav aria-label="หน้าปัญหาลูกค้า"><button disabled={data.page <= 1} aria-label="หน้าแรก" onClick={() => change({ page: "1" })}>≪</button><button disabled={data.page <= 1} aria-label="หน้าก่อนหน้า" onClick={() => change({ page: String(data.page - 1) })}>‹</button>{Array.from({ length: Math.min(5, data.pages) }, (_, index) => Math.min(Math.max(1, data.page - 2), Math.max(1, data.pages - 4)) + index).map(page => <button aria-current={data.page === page ? "page" : undefined} key={page} onClick={() => change({ page: String(page) })}>{page}</button>)}<button disabled={data.page >= data.pages} aria-label="หน้าถัดไป" onClick={() => change({ page: String(data.page + 1) })}>›</button><button disabled={data.page >= data.pages} aria-label="หน้าสุดท้าย" onClick={() => change({ page: String(data.pages) })}>≫</button></nav></footer>}
  </section>;
}

function AllChat({ merchantId, open }: { merchantId: string; open: (id: string) => void }) {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [mobileDetail, setMobileDetail] = useState(Boolean(params.get("conversation")));
  const rooms = useConversationInbox(merchantId, search, filter), stats = useConversationStats(merchantId);
  const id = params.get("conversation");
  useEffect(() => setMobileDetail(Boolean(params.get("conversation"))), [params.get("conversation")]);
  return <div className={`${styles.workspace} ${mobileDetail && id ? styles.detailOpen : ""}`}>
    <section className={styles.list} aria-label="รายการแชท"><div className={styles.listFilters}><button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>ทั้งหมด ({stats.data?.total ?? "—"})</button><button aria-pressed={filter === "unread"} onClick={() => setFilter("unread")}>ยังไม่ได้อ่าน ({stats.data?.unread ?? "—"})</button><button disabled title="ยังไม่มีข้อมูลสถานะรอตอบแยกต่างหาก">รอตอบกลับ (—)</button><button disabled title="ยังไม่มีข้อมูลผลลัพธ์การขาย">ปิดการขาย (—)</button></div>
      <label className={styles.search}><Search size={14} /><input type="search" maxLength={200} placeholder="ชื่อลูกค้า หรือ ข้อความ" aria-label="ค้นหาการสนทนา" value={search} onChange={event => setSearch(event.target.value)} /></label><div className={styles.productFilters}><span>กรองตามสินค้า</span><button disabled title="ยังไม่มีการเชื่อมโยงแชทกับสินค้า">ยังไม่รองรับการเชื่อมโยงสินค้า</button></div>
      <div className={styles.roomRows} aria-busy={rooms.isLoading || rooms.searching}>{rooms.error ? <p role="alert" className={styles.empty}>{rooms.error}<button onClick={rooms.refresh}>ลองใหม่</button></p> : rooms.isLoading ? <p className={styles.empty} role="status">กำลังโหลดแชท…</p> : !rooms.items.length ? <p className={styles.empty}>{search ? "ไม่พบผลการค้นหา" : filter === "unread" ? "ไม่มีแชทที่ยังไม่ได้อ่าน" : "ยังไม่มีการสนทนาผ่าน LINE"}</p> : rooms.items.map(room => <button key={room.conversationId} data-conversation-id={room.conversationId} className={`${styles.roomRow} ${room.conversationId === id ? styles.selected : ""}`} aria-pressed={room.conversationId === id} onClick={() => { setMobileDetail(true); open(room.conversationId); }}><CustomerAvatar message={{ customerAvatar: room.pictureUrl ?? undefined }} /><span><span className={styles.rowTitle}><strong>{room.displayName}</strong><time dateTime={room.lastMessageAt}>{relativeTime(room.lastMessageAt)}</time></span><span className={styles.preview}>{room.lastMessage?.senderType === "AI" ? "AI: " : room.lastMessage?.senderType === "MERCHANT" ? `${room.lastMessage.senderName || "แอดมิน"}: ` : ""}{room.lastMessage?.content || "ยังไม่มีข้อความ"}</span><span className={styles.rowBadges}><span className={styles.line}>LINE</span><StatusBadge status={room.status} />{room.unread && <span className={styles.unread} aria-label="ยังไม่ได้อ่าน" />}{room.favorite && <Star size={12} aria-label="แชทโปรด" />}</span></span></button>)}{rooms.hasNextPage && <button className={styles.loadMore} disabled={rooms.isFetchingNextPage} onClick={rooms.loadMore}>โหลดแชทเพิ่มเติม</button>}</div>
    </section>
    {id ? <ConversationRoom key={`${merchantId}:${id}:${params.get("issue") ?? ""}`} merchantId={merchantId} id={id} issueId={params.get("issue") ?? undefined} onBack={() => setMobileDetail(false)} /> : <div className={styles.empty}>เลือกการสนทนาเพื่อดูข้อความ</div>}
  </div>;
}
export function ConversationManagementPage() {
  const { selected, memberships, selectMerchant, invalidSelection } = useDashboardMerchant();
  const params = useSearchParams(), router = useRouter();
  const [online, setOnline] = useState(true);
  useEffect(() => { const update = () => setOnline(navigator.onLine); update(); window.addEventListener("online", update); window.addEventListener("offline", update); return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); }; }, []);
  const merchantId = selected?.merchant.id ?? null, issues = params.get("tab") === "issues";
  function href(tab: "all" | "issues") { const query = new URLSearchParams(params); if (tab === "issues") query.set("tab", "issues"); else query.delete("tab"); return `/dashboard/conversations?${query}`; }
  function open(conversationId: string, issueId?: string) { const query = new URLSearchParams(params); query.delete("tab"); query.set("conversation", conversationId); if (issueId) query.set("issue", issueId); else query.delete("issue"); router.push(`/dashboard/conversations?${query}`, { scroll: false }); }
  return <div className={styles.page}><div className={styles.navigation}><nav aria-label="หน้าจัดการการสนทนา"><Link className={!issues ? styles.activeTab : ""} aria-current={!issues ? "page" : undefined} href={href("all")}>All Chat</Link><Link className={issues ? styles.activeTab : ""} aria-current={issues ? "page" : undefined} href={href("issues")}>Customer Issues</Link></nav><label>ร้านค้า <select aria-label="เลือกร้านค้าสำหรับแชท" value={merchantId ?? ""} onChange={event => selectMerchant(event.target.value)}><option value="">เลือกร้านค้า</option>{memberships.map(member => <option key={member.merchant.id} value={member.merchant.id}>{member.merchant.shopName}</option>)}</select></label></div>
    <p className={styles.polling} role="status">{online ? "อัปเดตอัตโนมัติทุก 5 วินาที · เมื่อกลับมาออนไลน์ ระบบจะโหลดข้อมูลล่าสุด" : "ออฟไลน์ · รอเชื่อมต่ออีกครั้ง ข้อความที่พิมพ์ไว้จะยังอยู่"}</p>
    {invalidSelection ? <p role="alert" className={styles.empty}>ไม่พบร้านค้าหรือไม่มีสิทธิ์เข้าถึง</p> : !merchantId ? <p className={styles.empty}>เลือกร้านค้าเพื่อดูแชทและปัญหาลูกค้า</p> : issues ? <CustomerIssues key={merchantId} merchantId={merchantId} open={open} /> : <AllChat key={merchantId} merchantId={merchantId} open={open} />}
  </div>;
}
