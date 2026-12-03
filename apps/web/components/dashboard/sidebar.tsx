"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useId } from "react";
import { BarChart3, Bot, CreditCard, History, LayoutDashboard, Megaphone, MessageSquareText, Package, ShoppingBag, Store } from "lucide-react";
import type { MerchantMembership } from "../../lib/merchants";
import { cn } from "../../lib/utils";
import { StoreProfile } from "./store-profile";
import styles from "./sidebar.module.css";

interface SidebarProps {
  selected: MerchantMembership | null;
  switching?: boolean;
  className?: string;
}

export function Sidebar({ selected, switching = false, className }: SidebarProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const sectionId = useId();
  const merchantId = selected?.merchant.id ?? params.get("merchantId");
  const scopedHref = (href: string) => merchantId ? `${href}?merchantId=${encodeURIComponent(merchantId)}` : href;
  const inboxAlias = pathname === "/dashboard" && params.get("view") === "inbox";
  const conversations = inboxAlias || pathname.startsWith("/dashboard/conversations") || pathname.startsWith("/dashboard/handover");
  const ai = pathname.startsWith("/dashboard/settings") || pathname.startsWith("/dashboard/faq");
  const owner=selected?.role.name==="Owner";
  const canChat=owner||selected?.permissions?.["chat.manage"]===true;
  const link = (href: string, label: string, Icon: typeof Store, active = pathname === href, extraClass?: string) =>
    <Link href={scopedHref(href)} className={cn(styles.link, active && styles.active, extraClass)} aria-current={active && pathname === href ? "page" : undefined}>
      <Icon aria-hidden="true" /><span>{label}</span>
    </Link>;
  const child = (href: string, label: string) => <Link href={scopedHref(href)}
    className={cn(styles.childLink, (pathname === href || (href === "/dashboard/conversations" && inboxAlias)) && styles.active)} aria-current={pathname === href || (href === "/dashboard/conversations" && inboxAlias) ? "page" : undefined}>{label}</Link>;
  const comingSoon = (label: string, Icon: typeof Store) => <div className={`${styles.link} ${styles.disabled}`} aria-disabled="true">
    <Icon aria-hidden="true" /><span>{label}<small>Coming Soon</small></span>
  </div>;

  return <aside className={cn(styles.sidebar, className)} aria-label="แถบเมนูร้านค้า">
    <StoreProfile key={selected?.merchant.id ?? "unselected"} selected={selected} switching={switching} />
    <nav aria-label="Dashboard navigation" className={styles.navigation}>
      <section className={styles.mainSection} aria-labelledby={`${sectionId}-main`}>
        <h2 id={`${sectionId}-main`}>MAIN</h2>
        {link("/dashboard", "ภาพรวม (Dashboard)", LayoutDashboard, pathname === "/dashboard" && !inboxAlias)}
        {canChat&&link("/dashboard/conversations", "แชททั้งหมด / ปัญหาที่แจ้งมา", MessageSquareText, conversations, styles.chatLink)}
        {owner&&link("/dashboard/settings", "ตั้งค่า AI", Bot, ai)}
        {owner&&ai && <div className={styles.children} aria-label="การตั้งค่าและความรู้ AI">
          {child("/dashboard/settings", "การตอบอัตโนมัติ")}
          {child("/onboarding/context", "บริบทและกฎของ AI")}
          {child("/dashboard/faq", "FAQ / Knowledge")}
        </div>}
      </section>
      <section aria-labelledby={`${sectionId}-store`}>
        <h2 id={`${sectionId}-store`}>STORE</h2>
        {link("/dashboard/store", "จัดการร้านค้า", Store, pathname.startsWith("/dashboard/store"))}
        {(owner||selected?.permissions?.["products.manage"]===true)&&link("/dashboard/products", "สินค้า", Package)}
        {comingSoon("คำสั่งซื้อ", ShoppingBag)}
        {comingSoon("แคมเปญ/โปรโมชั่น", Megaphone)}
        {comingSoon("รายงาน & วิเคราะห์", BarChart3)}
      </section>
      <section aria-labelledby={`${sectionId}-connections`}>
        <h2 id={`${sectionId}-connections`}>CONNECTIONS</h2>
        {comingSoon("Payment / Refund", CreditCard)}
      </section>
      <section aria-labelledby={`${sectionId}-system`}>
        <h2 id={`${sectionId}-system`}>SYSTEM</h2>
        {comingSoon("ประวัติร้าน", History)}
      </section>
    </nav>
  </aside>;
}
