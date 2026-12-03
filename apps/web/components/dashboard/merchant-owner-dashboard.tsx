"use client";
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCustomerIssues } from "../../hooks/use-conversation-management";
import { useDashboardReadiness } from "../../hooks/use-dashboard-readiness";
import { useConversationInbox } from "../../hooks/use-conversation-inbox";
import { useDashboardMerchant } from "./dashboard-shell";
import { ConversationInbox } from "./conversation-inbox";
import { ReportingOverview, ReportingTrend, CustomerIssues, UnavailableOrders } from "./reporting-overview";
import styles from "./merchant-dashboard.module.css";
import design from "./owner-report.module.css";

export function MerchantOwnerDashboard() {
  const { memberships, selected, invalidSelection, selectMerchant } = useDashboardMerchant();
  const merchantId = selected?.merchant.id ?? null;
  const { readiness, loading, error, refresh } = useDashboardReadiness(merchantId);
  const [search, setSearch] = useState("");
  const [requestedRoom, setRequestedRoom] = useState<string | null>(null);
  useEffect(() => { setSearch(""); setRequestedRoom(null); }, [merchantId]);
  const canChat=selected?.role.name==="Owner"||selected?.permissions?.["chat.manage"]===true;
  const feed = useConversationInbox(canChat?merchantId:null, search);
  // Issues must not change when the user searches the chat list.
  const issues = useCustomerIssues(canChat?merchantId:null, "all", 1, 15);
  const router = useRouter();
  const params = useSearchParams();
  const success = params.get("activation") === "success" && readiness?.aiEnabled === true && readiness.ready;
  function openChat(id: string, issueId?: string) {
    const query = new URLSearchParams({ merchantId: merchantId!, conversation: id });
    if (issueId) query.set("issue", issueId);
    router.push(`/dashboard/conversations?${query}`);
  }
  return <div className={`${styles.dashboard} ${design.dashboard}`}>
    {success && <div className={styles.success} role="status">เปิดใช้งาน AI สำเร็จ</div>}
    <div className={design.storeSelector}><label htmlFor="messages-merchant">ร้านค้า</label><select id="messages-merchant" value={merchantId ?? ""} onChange={event => selectMerchant(event.target.value)}><option value="">เลือกร้านค้า</option>{memberships.map(({ merchant }) => <option value={merchant.id} key={merchant.id}>{merchant.shopName}</option>)}</select></div>
    {invalidSelection && <p role="alert" className={styles.error}>ไม่พบร้านค้าหรือคุณไม่มีสิทธิ์เข้าถึง กรุณาเลือกร้านค้า</p>}
    {error && <div role="alert" className={styles.error}>{error}<button onClick={refresh}>ลองใหม่</button></div>}
    {canChat&&<ReportingOverview waitingCount={issues.data?.counts.waiting} />}
    <div className={design.middleRow}><ReportingTrend /><CustomerIssues issues={issues} merchantId={merchantId} onOpen={openChat} /></div>
    <div className={design.bottomRow}>
      <section className={design.inbox} aria-labelledby="workspace-heading">
        <div className={design.workspaceTitle}><h2 id="workspace-heading">แชทลูกค้า</h2><button className={styles.outlineButton} disabled={!merchantId || feed.requiresLogin} onClick={feed.refresh}><RefreshCw size={13} />รีเฟรช</button></div>
        {!canChat ? <p className={styles.empty}>ไม่มีสิทธิ์ดูแชทลูกค้าของร้านนี้</p> : !merchantId ? <p className={styles.empty}>เลือกร้านค้าก่อนดูข้อความ</p> : <ConversationInbox key={merchantId} merchantId={merchantId} merchantName={selected!.merchant.shopName} feed={feed} search={search} onSearch={setSearch} requestedRoom={requestedRoom} />}
      </section>
      <UnavailableOrders />
    </div>
    <p className={design.connectionNote} role="status">{loading ? "กำลังตรวจสอบ LINE OA…" : !merchantId ? "เลือกร้านค้าเพื่อดูข้อมูล" : error ? "ตรวจสอบ LINE OA ไม่สำเร็จ" : readiness?.channel.connected ? "LINE OA เชื่อมต่อแล้ว · ข้อความอัปเดตอัตโนมัติ" : "LINE OA ยังไม่เชื่อมต่อ"}</p>
  </div>;
}
