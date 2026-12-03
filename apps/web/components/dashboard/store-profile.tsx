"use client";

import Link from "next/link";
import { Store } from "lucide-react";
import { useState } from "react";
import type { MerchantMembership } from "../../lib/merchants";
import { useStoreProfile } from "../../hooks/use-store-profile";
import styles from "./sidebar.module.css";

export function StoreProfile({ selected, switching }: { selected: MerchantMembership | null; switching: boolean }) {
  const { profile, loading } = useStoreProfile(switching ? null : selected?.merchant.id ?? null);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const name = switching ? "กำลังเปลี่ยนร้านค้า…" : profile?.displayName || selected?.merchant.shopName;
  const picture = !switching && profile?.pictureUrl;
  return <div className={styles.profile} aria-busy={loading || switching}>
    <div className={styles.avatar}>
      {picture && failedImage !== picture ? <img src={picture} alt="" width={48} height={48} referrerPolicy="no-referrer" onError={() => setFailedImage(picture)} />
        : name && !switching ? <span aria-hidden="true">{Array.from(name.trim()).slice(0, 2).join("").toLocaleUpperCase("th-TH")}</span> : <Store size={24} aria-hidden="true" />}
    </div>
    <div className={styles.profileText}>
      <strong>{name || "เลือกร้านค้า"}</strong>
      {selected && !switching ? <Link href={`/merchants/${encodeURIComponent(selected.merchant.id)}`}>View profile</Link> : <p>ร้านค้าของคุณ</p>}
      {loading && <p role="status">กำลังโหลดโปรไฟล์…</p>}
    </div>
  </div>;
}
