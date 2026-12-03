"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDashboardSession } from "../../app/dashboard/providers";
import {
  storeRequest,
  permissionLabels,
  type StaffResponse,
} from "../../lib/store-management-api";
import styles from "./store-management.module.css";
export function StaffManagement({
  merchantId,
  canManage,
  onDirty,
}: {
  merchantId: string;
  canManage: boolean;
  onDirty: (value: boolean) => void;
}) {
  const session = useDashboardSession(),
    query = useQuery({
      queryKey: ["store-staff", session?.userId, merchantId],
      queryFn: ({ signal }) =>
        storeRequest<StaffResponse>(
          merchantId,
          "staff",
          undefined,
          "GET",
          signal,
        ),
      enabled: canManage && session?.active,
      gcTime: 0,
      retry: 1,
    });
  const [email, setEmail] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [link, setLink] = useState("");
  const [draft, setDraft] = useState<{
    permissions: Record<string, boolean>;
    base: Record<string, boolean>;
    revision: number;
  } | null>(null);
  const dirty =
    !!draft && JSON.stringify(draft.permissions) !== JSON.stringify(draft.base);
  useEffect(() => {
    if (query.data && !draft)
      setDraft({
        permissions: { ...query.data.permissions },
        base: { ...query.data.permissions },
        revision: query.data.revision,
      });
  }, [query.data, draft]);
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  async function action(suffix: string, body: unknown) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await storeRequest(merchantId, suffix, body);
      await query.refetch();
      setMessage("บันทึกแล้ว");
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ทำรายการไม่สำเร็จ");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function invite(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    setLink("");
    try {
      const result = await storeRequest<{ token: string; emailSent: boolean }>(
        merchantId,
        "staff/invite",
        { email },
      );
      setLink(`${location.origin}/staff-invitation#${result.token}`);
      setEmail("");
      setMessage(
        "สร้างคำเชิญแล้ว ยังไม่ได้ส่งอีเมล กรุณาคัดลอกลิงก์ส่งให้พนักงานโดยตรง (หมดอายุใน 48 ชั่วโมง)",
      );
      await query.refetch();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "สร้างคำเชิญไม่สำเร็จ",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!canManage)
    return (
      <section className={styles.card}>
        เฉพาะ Owner สามารถดูและจัดการพนักงานและสิทธิ์ได้
      </section>
    );
  if (query.error)
    return (
      <p className={styles.card} role="alert">
        {query.error.message}
        <button onClick={() => void query.refetch()}>ลองใหม่</button>
      </p>
    );
  if (!query.data || !draft)
    return <p className={styles.card}>กำลังโหลดพนักงาน…</p>;
  const data = query.data;
  return (
    <>
      <div className={styles.staffGrid}>
        <section className={styles.card}>
          <div className={styles.sectionTop}>
            <h2>จัดการพนักงาน</h2>
            <small>
              สมาชิก {data.members.length} คน · คำเชิญรอรับ{" "}
              {data.invitations.length} รายการ
            </small>
          </div>
          <p className={styles.muted}>
            เชิญพนักงานเข้ามาช่วยดูแลร้านและตอบลูกค้าร่วมกับคุณ
          </p>
          <form
            className={styles.invite}
            onSubmit={(event) => void invite(event)}
          >
            <label>
              อีเมลพนักงาน
              <input
                type="email"
                required
                maxLength={255}
                disabled={busy}
                placeholder="Google Account email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label>
              บทบาท
              <select disabled>
                <option>Staff</option>
              </select>
            </label>
            <button disabled={busy} className={styles.primary}>
              {busy ? "กำลังทำรายการ…" : "ส่งคำเชิญ"}
            </button>
          </form>
          <p className={styles.muted}>
            ไม่จำกัดเฉพาะ Gmail · ยังไม่มีบริการส่งอีเมล ใช้ลิงก์เชิญแทน
          </p>
          {link && (
            <div className={styles.linkBox}>
              <label>
                ลิงก์เชิญ (แสดงครั้งนี้เท่านั้น)
                <input aria-label="ลิงก์เชิญ" readOnly value={link} />
              </label>
              <button
                onClick={() =>
                  void navigator.clipboard
                    .writeText(link)
                    .then(() => setMessage("คัดลอกลิงก์แล้ว ยังไม่ได้ส่งอีเมล"))
                    .catch(() =>
                      setMessage("คัดลอกไม่ได้ กรุณาคัดลอกจากช่องลิงก์"),
                    )
                }
              >
                คัดลอกลิงก์
              </button>
            </div>
          )}
          <div className={styles.members}>
            {data.members.map((member) => (
              <div className={styles.member} key={member.id}>
                <span className={styles.memberAvatar}>
                  {member.user.googlePictureUrl ? (
                    <img src={member.user.googlePictureUrl} alt="" />
                  ) : (
                    member.user.name.slice(0, 1)
                  )}
                </span>
                <div>
                  <strong>{member.user.name}</strong>
                  <small>{member.user.email || "ไม่มีอีเมล"}</small>
                </div>
                <span className={styles.role}>{member.role.name}</span>
                {member.role.name === "Staff" && (
                  <button
                    disabled={busy}
                    aria-label={`นำ ${member.user.name} ออก`}
                    onClick={() => {
                      if (
                        window.confirm(
                          "ยืนยันนำพนักงานออก? ห้องสนทนาที่รับผิดชอบจะมอบให้ Owner โดยไม่ส่งกลับ AI",
                        )
                      )
                        void action(`staff/${member.id}/remove`, {});
                    }}
                  >
                    นำออก
                  </button>
                )}
              </div>
            ))}
            {data.invitations.map((invite) => (
              <div className={styles.member} key={invite.id}>
                <span className={styles.memberAvatar}>?</span>
                <div>
                  <strong>{invite.email}</strong>
                  <small>
                    รอรับคำเชิญ ·{" "}
                    {new Date(invite.expiresAt).toLocaleDateString("th-TH")}
                  </small>
                </div>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("ยืนยันเพิกถอนคำเชิญนี้?"))
                      void action(`staff/${invite.id}/revoke`, {});
                  }}
                >
                  เพิกถอน
                </button>
              </div>
            ))}
          </div>
          <p className={styles.muted}>
            ยังไม่มีข้อจำกัดจำนวนที่นั่งในระบบ · คำเชิญยังไม่นับเป็นสมาชิก
          </p>
        </section>
        <section className={styles.card}>
          <h2>สิทธิ์การใช้งาน</h2>
          <p className={styles.muted}>
            สิทธิ์ระดับ Staff มีผลต่อพนักงานทุกคนของร้านนี้
          </p>
          <table className={styles.permissions}>
            <thead>
              <tr>
                <th>สิทธิ์</th>
                <th>Owner</th>
                <th>Staff</th>
              </tr>
            </thead>
            <tbody>
              {permissionLabels.map(([key, label], index) => (
                <tr key={key}>
                  <td>
                    {label}
                    {[1, 2, 7].includes(index) && (
                      <small>ตามความสามารถของโมดูลที่รองรับ</small>
                    )}
                  </td>
                  <td>
                    <input
                      aria-label={`Owner ${label}`}
                      type="checkbox"
                      checked
                      disabled
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Staff ${label}`}
                      type="checkbox"
                      checked={draft.permissions[key] === true}
                      disabled={busy || index >= 3}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          permissions: {
                            ...draft.permissions,
                            [key]: event.target.checked,
                          },
                        })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.muted}>
            การตั้งค่าร้าน AI LINE พนักงาน และการชำระเงินยังเป็นสิทธิ์เฉพาะ
            Owner
          </p>
          <div className={styles.actions}>
            <button
              disabled={busy || !dirty}
              onClick={() =>
                setDraft({
                  permissions: { ...data.permissions },
                  base: { ...data.permissions },
                  revision: data.revision,
                })
              }
            >
              ยกเลิก
            </button>
            <button
              disabled={busy || !dirty}
              className={styles.primary}
              onClick={() =>
                void action("staff/permissions", {
                  revision: draft.revision,
                  permissions: draft.permissions,
                }).then((ok) => {
                  if (ok) setDraft(null);
                })
              }
            >
              บันทึกสิทธิ์
            </button>
          </div>
        </section>
      </div>
      {message && <p role="status">{message}</p>}
    </>
  );
}
