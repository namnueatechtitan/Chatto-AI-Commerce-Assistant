"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDashboardSession } from "../../app/dashboard/providers";
import {
  readLineConfiguration,
  lineConnected,
} from "../../lib/merchant-line-api";
import { LineConnectionForm } from "../onboarding/line-connection-form";
import { useStoreProfile } from "../../hooks/use-store-profile";
import styles from "./store-management.module.css";
const statuses: Record<string, string> = {
  CONNECTED: "เชื่อมต่อแล้ว",
  DISCONNECTED: "ไม่ได้เชื่อมต่อ",
  DISABLED: "ไม่ได้เชื่อมต่อ",
  CONFIGURED: "ต้องตั้งค่าเพิ่มเติม",
  CREDENTIALS_VERIFIED: "กำลังตรวจสอบ Webhook",
  WEBHOOK_PENDING: "รอยืนยัน Webhook",
  ERROR: "การเชื่อมต่อมีปัญหา",
};
export function PlatformConnections({
  merchantId,
  canManage,
  webhookPrefix,
}: {
  merchantId: string;
  canManage: boolean;
  webhookPrefix: string | null;
}) {
  const session = useDashboardSession(),
    client = useQueryClient(),
    [open, setOpen] = useState(false),
    dialog = useRef<HTMLDialogElement>(null);
  const { profile } = useStoreProfile(merchantId);
  const query = useQuery({
    queryKey: ["store-platforms", session?.userId, merchantId],
    queryFn: ({ signal }) => readLineConfiguration(merchantId, signal),
    enabled: !!session?.active,
    gcTime: 0,
    refetchInterval: 5000,
    retry: 1,
  });
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  function close() {
    const secrets = dialog.current?.querySelectorAll<HTMLInputElement>(
      "#channelSecret,#channelAccessToken",
    );
    if (
      secrets &&
      Array.from(secrets).some((input) => input.value) &&
      !window.confirm(
        "ปิดหน้าต่างและทิ้งข้อมูลการเชื่อมต่อที่ยังไม่ได้บันทึกหรือไม่?",
      )
    )
      return;
    setOpen(false);
    void query.refetch();
    void client.invalidateQueries({
      queryKey: ["line-store-profile", session?.userId, merchantId],
    });
  }
  const channel = query.data?.current,
    connected = lineConnected(channel ?? null);
  return (
    <>
      <section className={`${styles.card} ${styles.platformCard}`}>
        <div className={styles.sectionTop}>
          <h2>การเชื่อมต่อ</h2>
          {canManage && <button onClick={() => setOpen(true)}>+ เพิ่ม</button>}
        </div>
        <p className={styles.muted}>
          สถานะการเชื่อมต่อบัญชีและระบบที่ใช้ร่วมงานกับร้านของคุณ
        </p>
        {query.error ? (
          <p role="alert">{query.error.message}</p>
        ) : query.isLoading ? (
          <p>กำลังโหลด…</p>
        ) : (
          <div className={styles.platformRow}>
            <span className={styles.lineLogo}>LINE</span>
            <strong>LINE OA</strong>
            <span className={connected ? styles.connected : styles.muted}>
              {channel
                ? statuses[channel.status] || "สถานะยังไม่ได้รับการยืนยัน"
                : "ไม่ได้เชื่อมต่อ"}
            </span>
            {canManage && <button onClick={() => setOpen(true)}>จัดการ</button>}
          </div>
        )}
        {channel && (
          <small className={styles.muted}>
            ยืนยันข้อมูลล่าสุด:{" "}
            {channel.credentialsVerifiedAt
              ? new Date(channel.credentialsVerifiedAt).toLocaleString("th-TH")
              : "ยังไม่ยืนยัน"}
            <br />
            Webhook: {channel.webhookVerifiedAt
              ? "ยืนยันแล้ว"
              : "ยังไม่ยืนยัน"}{" "}
            · ไม่ได้ยืนยันการรับส่งข้อความล่าสุด
          </small>
        )}
      </section>
      <dialog
        className={styles.platformDialog}
        ref={dialog}
        aria-label="จัดการ LINE OA"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <div className={styles.sectionTop}>
          <h2>จัดการ LINE OA</h2>
          <button aria-label="ปิดการจัดการ LINE OA" onClick={close}>
            ปิด
          </button>
        </div>
        {profile && (
          <p>
            {profile.displayName} ·{" "}
            {profile.basicId || "ยังไม่มี LINE Basic ID"}
          </p>
        )}
        {open && (
          <LineConnectionForm
            embedded
            onChanged={() => {
              void query.refetch();
              void client.invalidateQueries({
                queryKey: ["line-store-profile", session?.userId, merchantId],
              });
            }}
            merchantId={merchantId}
            canEdit={canManage}
            webhookPrefix={webhookPrefix}
            skipHref={`/dashboard/store?merchantId=${merchantId}&tab=platforms`}
          />
        )}
      </dialog>
    </>
  );
}
