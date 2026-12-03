"use client";
import { CalendarClock, FileClock, FileX2, History, PackageCheck } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Link from "next/link";
import type { useCustomerIssues } from "../../hooks/use-conversation-management";
import { StatusBadge } from "../conversations/conversation-room";
import styles from "./owner-report.module.css";

const orderStates = [
  { label: "คำสั่งซื้อที่ยังไม่ชำระ", icon: FileClock }, { label: "ที่ต้องบรรจุ", icon: PackageCheck },
  { label: "รอการจัดส่ง", icon: CalendarClock }, { label: "คำขอยกเลิกอนุมัติ", icon: FileX2 },
  { label: "อยู่ระหว่างการดำเนินการ", icon: History },
];
export function ReportingOverview({ waitingCount }: { waitingCount?: number }) {
  const groups = [
    { title: "Chatto AI", rows: ["AI ตอบแชทวันนี้", "ตอบสำเร็จโดยไม่ต้องใช้แอดมิน", "รอแอดมินรับช่วงต่อ", "AI ปิดการขายได้"] },
    { title: "สินค้า", rows: ["สินค้าคงคลังต่ำ", "สินค้าที่ลูกค้าถามบ่อยใน AI", "รีวิวสินค้า"] },
    { title: "ลูกค้า", rows: ["ลูกค้าทั้งหมด", "ลูกค้าใหม่วันนี้", "ลูกค้าที่ AI กำลังดูแล", "ซื้อซ้ำใน 30 วัน"] },
  ];
  return <section className={styles.reporting} aria-labelledby="report-title"><div className={styles.reportHeading}><h2 id="report-title">การรายงาน</h2><p className={styles.note}>— ยังไม่มีข้อมูลที่รองรับ</p></div>
    <div className={styles.orderStates}>{orderStates.map(({ label, icon: Icon }) => <div key={label}><div><Icon aria-hidden="true" /><strong aria-label="ยังไม่มีข้อมูล">—</strong></div><span>{label}</span></div>)}</div>
    <div className={styles.analytics}>{groups.map(group => <section key={group.title}><h3>{group.title}</h3><dl>{group.rows.map(label => <div key={label}><dt>{label}</dt><dd title={label === "รอแอดมินรับช่วงต่อ" ? "จำนวนปัญหาที่รอรับช่วงต่อทั้งร้าน" : "ยังไม่มีข้อมูลที่คำนวณได้จากระบบ"}>{label === "รอแอดมินรับช่วงต่อ" ? waitingCount ?? "—" : "—"}</dd></div>)}</dl></section>)}</div>
  </section>;
}
export function ReportingTrend() {
  // Seven calendar dates in the reporting timezone; null means unavailable, never zero sales.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00+07:00`); date.setUTCDate(date.getUTCDate() - 6 + index);
    return { label: new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", weekday: "short" }).format(date), sales: null, orders: null, ai: null, refunds: null };
  });
  const series = [{ key: "sales", label: "ยอดขาย (฿)", color: "#1B7F3B", dash: undefined }, { key: "orders", label: "ออเดอร์", color: "#1F5FBF", dash: "7 4" }, { key: "ai", label: "แชทที่ AI ตอบ", color: "#8500FF", dash: "2 3" }, { key: "refunds", label: "คืนเงิน", color: "#C2410C", dash: "6 3" }];
  return <section className={styles.trend} aria-labelledby="trend-title"><div className={styles.panelHeading}><h2 id="trend-title">แนวโน้ม 7 วัน</h2><div className={styles.legend}>{series.map(item => <span key={item.key}><i style={{ borderColor: item.color, borderTopStyle: item.dash ? "dashed" : "solid" }} />{item.label}</span>)}</div></div>
    <div className={styles.chart} aria-label="กราฟ 7 วัน ยังไม่มีข้อมูลรายงาน เขตเวลา Asia/Bangkok"><ResponsiveContainer width="100%" height="100%"><LineChart data={days} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}><CartesianGrid vertical={false} stroke="#e6e9e6" /><XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#5B645D" }} /><YAxis yAxisId="sales" width={44} domain={[0, 1]} ticks={[0, 1]} tickFormatter={value => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 0 }).format(Number(value))} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis yAxisId="counts" orientation="right" width={24} domain={[0, 1]} ticks={[0, 1]} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip formatter={(value, name) => [name === "ยอดขาย (฿)" ? new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(Number(value)) : value, name]} />{series.map(item => <Line key={item.key} yAxisId={item.key === "sales" ? "sales" : "counts"} dataKey={item.key} name={item.label} stroke={item.color} strokeDasharray={item.dash} dot={false} isAnimationActive={false} />)}</LineChart></ResponsiveContainer><p className={styles.chartEmpty}>ยังไม่มีข้อมูลรายงานย้อนหลัง</p></div>
    <p className={styles.note}>7 วันตามเวลาไทย · ยังไม่มี API สถิติยอดขายและการตอบ AI</p>
  </section>;
}
export function CustomerIssues({ issues, merchantId, onOpen }: { issues: ReturnType<typeof useCustomerIssues>; merchantId: string | null; onOpen: (id: string, issueId?: string) => void }) {
  return <section className={styles.issues} aria-labelledby="issues-title"><div className={styles.panelHeading}><h2 id="issues-title">ปัญหาที่ลูกค้าแจ้งเข้ามา</h2><Link href={merchantId ? `/dashboard/conversations?merchantId=${merchantId}` : '/dashboard/conversations'}>ดูแชททั้งหมด →</Link></div>
    <p className={styles.note}>รายการปัญหาจากการส่งต่อที่บันทึกไว้</p>
    {issues.error ? <div className={styles.empty} role="alert">{issues.error.message}<button onClick={() => void issues.refetch()}>ลองใหม่</button></div> : issues.isLoading ? <p className={styles.empty} role="status">กำลังโหลด…</p> : !issues.data?.items.length ? <p className={styles.empty}>{merchantId ? 'ยังไม่มีปัญหาที่ส่งต่อ' : 'เลือกร้านค้าเพื่อดูการสนทนา'}</p> : <div className={styles.tableScroll}><table><thead><tr><th>ลูกค้า</th><th>ปัญหา</th><th>ออเดอร์</th><th>สถานะ</th><th><span className={styles.srOnly}>การดำเนินการ</span></th></tr></thead><tbody>{issues.data.items.slice(0, 3).map(issue => <tr key={issue.id}><td>{issue.displayName}<small>LINE</small></td><td>{issue.reason}</td><td>—</td><td><StatusBadge status={issue.status} /></td><td><button className={styles.chatAction} onClick={() => onOpen(issue.conversationId, issue.id)}>ดูแชท</button></td></tr>)}</tbody></table></div>}
  </section>;
}
export function UnavailableOrders() {
  return <section className={styles.orders} aria-labelledby="orders-title"><div className={styles.panelHeading}><h2 id="orders-title">คำสั่งซื้อล่าสุด</h2><span className={styles.note}>Coming Soon</span></div><div className={styles.empty}><PackageCheck size={28} aria-hidden="true" /><p>ยังไม่มีระบบคำสั่งซื้อ</p><small>ข้อมูลจะแสดงเมื่อระบบรองรับคำสั่งซื้อของร้าน</small></div></section>;
}
