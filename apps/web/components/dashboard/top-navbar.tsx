"use client";
import { Bell, ChevronDown, Menu } from "lucide-react";
import Link from "next/link";
import type { RefObject } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { AuthUser } from "../../lib/auth";
import type { MerchantMembership } from "../../lib/merchants";
import { useDashboardReadiness } from "../../hooks/use-dashboard-readiness";
import { ProfileAvatar } from "../onboarding/profile-avatar";
import { LogoutButton } from "../auth/logout-button";
import styles from "./merchant-dashboard.module.css";

export function AiRuntimeStatus({ enabled, loading, error }: { enabled?: boolean; loading: boolean; error: string | null }) {
  const label = error ? "ตรวจสอบสถานะ AI ไม่สำเร็จ" : loading ? "กำลังตรวจสอบสถานะ AI…"
    : enabled === true ? "Chatto AI กำลังทำงานอยู่" : enabled === false ? "Chatto AI หยุดการตอบอัตโนมัติ" : "เลือกร้านค้าเพื่อดูสถานะ AI";
  return <span role="status" className={`${styles.runtime} ${enabled === true && !error ? styles.running : ""}`}><span aria-hidden="true" />{label}</span>;
}
export function TopNavbar({ user, selected, onMenu, menuOpen, menuButtonRef }: {
  user: AuthUser; selected: MerchantMembership | null; onMenu: () => void; menuOpen: boolean;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
}) {
  const { readiness, loading, error } = useDashboardReadiness(selected?.merchant.id ?? null);
  const pathname = usePathname(), params = useSearchParams();
  const conversationPage = pathname === "/dashboard/conversations";
  return <header className={styles.navbar}>
    <button ref={menuButtonRef} className={styles.iconButton} aria-label="เปิดเมนูร้านค้า" aria-expanded={menuOpen} onClick={onMenu}><Menu size={24} /></button>
    <h1 className={styles.pageTitle}>{conversationPage ? <><Link href={`/dashboard/conversations${selected ? `?merchantId=${selected.merchant.id}` : ""}`}>แชททั้งหมด</Link>{params.get("tab") === "issues" && " ‹ ปัญหาที่ลูกค้าแจ้งเข้ามา"}</> : pathname.startsWith("/dashboard/store") ? "จัดการร้านค้า" : pathname.startsWith("/dashboard/settings") ? "ตั้งค่า AI" : "หน้ารวม"}</h1>
    <div className={styles.navRight}>
      <AiRuntimeStatus enabled={readiness?.aiEnabled} loading={loading} error={error} />
      <details className={styles.notifications}><summary aria-label="Open notifications" className={styles.iconButton}><Bell size={22} /></summary><div className={styles.popover}>ยังไม่มีระบบแจ้งเตือน</div></details>
      <details className={styles.profile}>
        <summary aria-label={`บัญชี ${user.name}`}><ProfileAvatar src={user.avatarUrl} /><span><strong>{user.name}</strong><small>{selected?.role.name ?? "ยังไม่ได้เลือกร้าน"}</small></span><ChevronDown size={18} aria-hidden="true" /></summary>
        <div className={styles.popover}>
          <p>{user.name} · {selected?.role.name ?? "ยังไม่ได้เลือกร้าน"}</p>
          <p><Link href="/merchants">ร้านค้าของฉัน</Link></p>
          <LogoutButton />
        </div>
      </details>
    </div>
  </header>;
}
