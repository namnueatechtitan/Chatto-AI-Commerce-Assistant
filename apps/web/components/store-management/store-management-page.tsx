"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Store } from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";
import { useDashboardMerchant } from "../dashboard/dashboard-shell";
import { useDashboardSession } from "../../app/dashboard/providers";
import { useStoreProfile } from "../../hooks/use-store-profile";
import {
  categories,
  storeRequest,
  StoreError,
  type StoreResponse,
} from "../../lib/store-management-api";
import { GeneralInformation } from "./general-information";
import { StaffManagement } from "./staff-management";
import { PlatformConnections } from "./platform-connections";
import styles from "./store-management.module.css";
export function StoreManagementPage({
  webhookPrefix,
}: {
  webhookPrefix: string | null;
}) {
  const { selected, memberships, selectMerchant, invalidSelection } =
      useDashboardMerchant(),
    params = useSearchParams(),
    router = useRouter(),
    session = useDashboardSession(),
    client = useQueryClient();
  const id = selected?.merchant.id ?? null,
    [dirty, setDirty] = useState(false),
    [syncing, setSyncing] = useState(false),
    [notice, setNotice] = useState("");
  const tab =
    params.get("tab") === "staff"
      ? "staff"
      : params.get("tab") === "platforms"
        ? "platforms"
        : "general";
  const info = useQuery({
    queryKey: ["store-information", session?.userId, id],
    queryFn: ({ signal }) =>
      storeRequest<StoreResponse>(id!, "information", undefined, "GET", signal),
    enabled: !!id && session?.active,
    gcTime: 0,
    retry: 1,
  });
  const { profile } = useStoreProfile(id);
  const [failedPicture, setFailedPicture] = useState<string | null>(null);
  const picture =
    profile?.pictureUrl !== failedPicture ? profile?.pictureUrl : undefined;
  useEffect(() => {
    if (info.error instanceof StoreError && info.error.status === 401)
      session?.suspend();
  }, [info.error, session?.suspend]);
  useEffect(() => {
    setDirty(false);
    setNotice("");
  }, [id]);
  useEffect(() => {
    if (!dirty) return;
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement).closest("a[href]");
      if (
        anchor &&
        anchor.getAttribute("href") !== location.href &&
        !window.confirm(
          "มีข้อมูลที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่?",
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const change = (event: Event) => {
      const target = event.target as HTMLSelectElement;
      if (
        target.matches(
          'select[aria-label="เลือกร้านค้าสำหรับแชท"],#messages-merchant',
        ) &&
        !window.confirm("มีข้อมูลที่ยังไม่ได้บันทึก ต้องการเปลี่ยนร้านหรือไม่?")
      ) {
        target.value = id ?? "";
        event.stopImmediatePropagation();
      }
    };
    const back = () => {
      if (
        !window.confirm(
          "มีข้อมูลที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่?",
        )
      )
        router.push(`/dashboard/store?merchantId=${id}&tab=${tab}`);
    };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", click, true);
    document.addEventListener("change", change, true);
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", click, true);
      document.removeEventListener("change", change, true);
      window.removeEventListener("popstate", back);
    };
  }, [dirty, id, tab, router]);
  const data = session?.active && !info.error ? info.data : undefined;
  async function sync() {
    if (!id) return;
    setSyncing(true);
    try {
      const config = await import("../../lib/merchant-line-api");
      const current = (await config.readLineConfiguration(id)).current;
      if (!current) throw new Error();
      await config.changeLine(id, current, "verify");
      await client.invalidateQueries({
        queryKey: ["line-store-profile", session?.userId, id],
      });
      setNotice("ซิงค์โปรไฟล์จาก LINE OA แล้ว");
    } catch {
      setNotice("ซิงค์ไม่สำเร็จ ระบบยังคงโปรไฟล์ล่าสุดที่บันทึกไว้");
    } finally {
      setSyncing(false);
    }
  }
  const name =
    profile?.displayName ||
    data?.merchant.shopName ||
    selected?.merchant.shopName ||
    "ร้านค้า";
  const days = data
    ? Math.max(
        0,
        Math.floor(
          (Date.now() - Date.parse(data.merchant.createdAt)) / 86400000,
        ),
      )
    : null;
  return (
    <div className={styles.page}>
      <label className={styles.storeSelect}>
        ร้านค้า{" "}
        <select
          aria-label="เลือกร้านค้าสำหรับจัดการ"
          value={id ?? ""}
          onChange={(event) => {
            if (
              !dirty ||
              window.confirm(
                "มีข้อมูลที่ยังไม่ได้บันทึก ต้องการเปลี่ยนร้านหรือไม่?",
              )
            )
              selectMerchant(event.target.value);
          }}
        >
          <option value="">เลือกร้านค้า</option>
          {memberships.map((item) => (
            <option key={item.merchant.id} value={item.merchant.id}>
              {item.merchant.shopName}
            </option>
          ))}
        </select>
      </label>
      {!id || invalidSelection ? (
        <p className={styles.card}>
          {invalidSelection
            ? "ไม่พบร้านค้าหรือไม่มีสิทธิ์เข้าถึง"
            : "เลือกร้านค้าเพื่อจัดการข้อมูล"}
        </p>
      ) : (
        <>
          <section className={styles.profile}>
            <div className={styles.cover}>
              {picture && (
                <img
                  src={picture}
                  alt=""
                  onError={() => setFailedPicture(picture)}
                />
              )}
              <span>ภาพหน้าปกจากโปรไฟล์ OA · ยังไม่รองรับอัปโหลดภาพ</span>
            </div>
            <div className={styles.identity}>
              <div className={styles.avatar}>
                {picture ? (
                  <img
                    src={picture}
                    alt="โปรไฟล์ LINE OA"
                    onError={() => setFailedPicture(picture)}
                  />
                ) : (
                  <Store />
                )}
              </div>
              <strong>{name}</strong>
              <span className={styles.category}>
                {categories.find(
                  ([value]) => value === data?.merchant.businessCategory,
                )?.[1] ||
                  data?.merchant.businessCategory ||
                  "ยังไม่ระบุหมวดหมู่"}
              </span>
              <p>
                {days === null
                  ? "กำลังโหลดข้อมูลร้าน…"
                  : `เปิดร้านบน Chatto มาแล้ว ${days} วัน`}
              </p>
              {data?.canEdit && (
                <button
                  className={styles.sync}
                  disabled={syncing}
                  onClick={() => void sync()}
                >
                  <RefreshCw size={13} />
                  {syncing ? "กำลังซิงค์…" : "ซิงค์ข้อมูล LINE OA"}
                </button>
              )}
            </div>
            <nav aria-label="จัดการร้านค้า" className={styles.tabs}>
              {[
                ["general", "ข้อมูลทั่วไป"],
                ["staff", "พนักงาน"],
                ["platforms", "เชื่อมแพลตฟอร์ม"],
              ].map(([value, label]) => (
                <Link
                  key={value}
                  href={`/dashboard/store?merchantId=${id}${value === "general" ? "" : `&tab=${value}`}`}
                  aria-current={tab === value ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </section>
          {notice && <p role="status">{notice}</p>}
          {info.error ? (
            <p className={styles.card} role="alert">
              {info.error.message}
              <button onClick={() => void info.refetch()}>ลองใหม่</button>
            </p>
          ) : !data ? (
            <p className={styles.card}>กำลังโหลดข้อมูล…</p>
          ) : tab === "general" ? (
            <GeneralInformation
              key={id}
              initial={data}
              onDirty={setDirty}
              onSaved={(value) => {
                client.setQueryData(
                  ["store-information", session?.userId, id],
                  value,
                );
                void client.invalidateQueries({
                  queryKey: ["dashboard-readiness", session?.userId, id],
                });
                router.refresh();
              }}
            />
          ) : tab === "staff" ? (
            <StaffManagement
              key={id}
              merchantId={id}
              canManage={data.canEdit}
              onDirty={setDirty}
            />
          ) : (
            <PlatformConnections
              key={id}
              merchantId={id}
              canManage={data.canEdit}
              webhookPrefix={webhookPrefix}
            />
          )}
        </>
      )}
    </div>
  );
}
