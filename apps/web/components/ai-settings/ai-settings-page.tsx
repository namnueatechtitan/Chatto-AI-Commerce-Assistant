"use client";
import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useDashboardMerchant } from "../dashboard/dashboard-shell";
import { useDashboardSession } from "../../app/dashboard/providers";
import { MerchantAiControl } from "../dashboard/merchant-ai-control";
import {
  readAiSettings,
  readAiSupport,
  AiSettingsError,
  type SavedAiSettings,
} from "../../lib/ai-settings-api";
import {
  PersonalityEditor,
  CapabilitiesEditor,
  RulesEditor,
  FaqEditor,
} from "./settings-editors";
import { AiPlayground } from "./ai-playground";
import styles from "./ai-settings.module.css";
export function AiSettingsPage() {
  const { selected, memberships, selectMerchant, invalidSelection } =
      useDashboardMerchant(),
    session = useDashboardSession(),
    client = useQueryClient(),
    router = useRouter();
  const id = selected?.merchant.id ?? null,
    owner = selected?.role.name === "Owner",
    [dirty, setDirty] = useState<Record<string, boolean>>({}),
    [reloadKey, setReloadKey] = useState(0),
    [knowledge, setKnowledge] = useState("");
  const reportDirty = useCallback(
      (key: string, value: boolean) =>
        setDirty((old) =>
          old[key] === value ? old : { ...old, [key]: value },
        ),
      [],
    ),
    hasDraft = Object.values(dirty).some(Boolean);
  const settings = useQuery({
    queryKey: ["ai-settings", session?.userId, id],
    queryFn: ({ signal }) => readAiSettings(id!, signal),
    enabled: !!id && owner && session?.active,
    gcTime: 0,
    retry: 1,
  });
  const support = useQuery({
    queryKey: ["ai-support", session?.userId, id],
    queryFn: ({ signal }) => readAiSupport(id!, signal),
    enabled: !!id && owner && session?.active,
    gcTime: 0,
    retry: 1,
  });
  useEffect(() => {
    setDirty({});
    setKnowledge("");
  }, [id]);
  useEffect(() => {
    if (
      settings.error instanceof AiSettingsError &&
      settings.error.status === 401
    )
      session?.suspend();
  }, [settings.error, session?.suspend]);
  useEffect(() => {
    if (!hasDraft) return;
    const leave = (event: BeforeUnloadEvent) => {
        event.preventDefault();
        event.returnValue = "";
      },
      click = (event: MouseEvent) => {
        if (
          (event.target as HTMLElement).closest("a[href]") &&
          !window.confirm(
            "มีการตั้งค่าที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่?",
          )
        ) {
          event.preventDefault();
          event.stopPropagation();
        }
      };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", click, true);
    };
  }, [hasDraft]);
  const saved = session?.active && !settings.error ? settings.data : undefined;
  function onSaved(value: SavedAiSettings) {
    client.setQueryData(["ai-settings", session?.userId, id], value);
    session?.refreshActivation(id!);
    router.refresh();
  }
  async function reload() {
    if (
      hasDraft &&
      !window.confirm("โหลดค่าล่าสุดและทิ้งการแก้ไขที่ยังไม่บันทึกหรือไม่?")
    )
      return;
    const result = await settings.refetch();
    if (result.data) {
      setReloadKey((value) => value + 1);
      setDirty({});
      void client.invalidateQueries({
        queryKey: ["ai-faqs", session?.userId, id],
      });
    }
  }
  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <p>ตั้งค่าผู้ช่วยของร้าน และทดลองก่อนคุยกับลูกค้าจริง</p>
        <label>
          ร้านค้า
          <select
            aria-label="เลือกร้านค้าสำหรับตั้งค่า AI"
            value={id ?? ""}
            onChange={(event) => {
              if (
                !hasDraft ||
                window.confirm(
                  "มีการตั้งค่าที่ยังไม่ได้บันทึก ต้องการเปลี่ยนร้านหรือไม่?",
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
      </div>
      {!id || invalidSelection ? (
        <p className={styles.card}>
          เลือกร้านค้าที่คุณมีสิทธิ์เพื่อกำหนดการตั้งค่า AI
        </p>
      ) : !owner ? (
        <p role="alert" className={styles.card}>
          คุณไม่มีสิทธิ์เข้าถึงการตั้งค่า AI และ Playground ของร้านนี้
        </p>
      ) : settings.error ? (
        <p role="alert" className={styles.card}>
          {settings.error.message}
          <button onClick={() => void settings.refetch()}>ลองใหม่</button>
        </p>
      ) : !saved ? (
        <p role="status" className={styles.card}>
          กำลังโหลดการตั้งค่าที่บันทึกไว้…
        </p>
      ) : (
        <>
          <div className={styles.savedBar}>
            <span>
              {hasDraft
                ? "มีการตั้งค่าที่ยังไม่ได้บันทึก"
                : saved.configured ? "ใช้การตั้งค่าที่บันทึกแล้ว" : "ใช้ค่าเริ่มต้นของระบบ · ยังไม่เคยบันทึกการตั้งค่า"}
            </span>
            <button onClick={() => void reload()}>
              โหลดค่าที่บันทึกล่าสุด
            </button>
          </div>
          <div className={styles.columns}>
            <div className={styles.settingsColumn} key={`${id}:${reloadKey}`}>
              <PersonalityEditor
                initial={saved}
                merchantId={id}
                onSaved={onSaved}
                reportDirty={reportDirty}
              />
              <CapabilitiesEditor
                initial={saved}
                merchantId={id}
                support={support.data}
                onSaved={onSaved}
                reportDirty={reportDirty}
              />
              <RulesEditor
                initial={saved}
                merchantId={id}
                onSaved={onSaved}
                reportDirty={reportDirty}
              />
              <FaqEditor
                canEdit={saved.canEdit}
                merchantId={id}
                reportDirty={reportDirty}
                onSaved={(revision) => {
                  setKnowledge(revision);
                  void support.refetch();
                }}
              />
              <details className={styles.activation}>
                <summary>การเปิดใช้งานตอบลูกค้าบน LINE OA</summary>
                <MerchantAiControl merchantId={id} canEdit={saved.canEdit} />
              </details>
            </div>
            <AiPlayground
              key={id}
              merchantId={id}
              persona={saved.assistantName}
              savedRevision={`${saved.policyRevision}:${knowledge}`}
              hasDraft={hasDraft}
              hasSaved={saved.configured}
            />
          </div>
        </>
      )}
    </div>
  );
}
