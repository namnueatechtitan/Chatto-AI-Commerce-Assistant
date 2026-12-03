"use client";
import { useEffect, useState } from "react";
import {
  categories,
  storeRequest,
  type StoreResponse,
  type BusinessSchedule,
} from "../../lib/store-management-api";
import styles from "./store-management.module.css";
const labels = [
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
  "อาทิตย์",
];
export function GeneralInformation({
  initial,
  onSaved,
  onDirty,
}: {
  initial: StoreResponse;
  onSaved: (value: StoreResponse) => void;
  onDirty: (value: boolean) => void;
}) {
  const [saved, setSaved] = useState(initial),
    [form, setForm] = useState(initial.merchant),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const dirty = JSON.stringify(form) !== JSON.stringify(saved.merchant);
  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);
  function change(key: string, value: unknown) {
    setForm((current) => ({ ...current, [key]: value }));
    setMessage("");
  }
  function schedule(value: BusinessSchedule) {
    change("businessSchedule", value);
  }
  const hours = form.businessSchedule;
  function grouped(individual: boolean) {
    if (!hours) return;
    if (
      !individual &&
      hours.days
        .slice(1, 5)
        .some((day) => JSON.stringify(day) !== JSON.stringify(hours.days[0])) &&
      !window.confirm(
        "เวลาวันจันทร์–ศุกร์ต่างกัน ต้องการใช้เวลาวันจันทร์แทนทุกวันทำงานหรือไม่?",
      )
    )
      return;
    schedule({
      ...hours,
      individual,
      days: hours.days.map((day, index) =>
        !individual && index < 5 ? { ...hours.days[0] } : day,
      ),
    });
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !dirty) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await storeRequest<StoreResponse>(
        form.id,
        "information",
        {
          shopName: form.shopName,
          businessCategory: form.businessCategory,
          description: form.description ?? "",
          phone: form.phone ?? "",
          email: form.email ?? "",
          address: form.address ?? "",
          operatingHours: form.operatingHours || "ยังไม่กำหนดเวลาทำการ",
          revision: saved.merchant.informationRevision,
          businessSchedule: hours,
          timeZone: form.timeZone,
          publicContacts: form.publicContacts ?? {
            phone: false,
            email: false,
            address: false,
          },
        },
        "PATCH",
      );
      setSaved(result);
      setForm(result.merchant);
      onSaved(result);
      setMessage("บันทึกการเปลี่ยนแปลงแล้ว");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }
  const editable = initial.canEdit && !busy;
  return (
    <form onSubmit={(event) => void save(event)} aria-label="ข้อมูลร้านค้า">
      <fieldset disabled={!editable} className={styles.fieldset}>
        <section className={styles.card}>
          <h2>ข้อมูลพื้นฐานร้าน</h2>
          <p className={styles.muted}>
            ชื่อธุรกิจภายใน Chatto แยกจากชื่อโปรไฟล์ LINE OA
          </p>
          <div className={styles.formGrid}>
            <label>
              ชื่อร้าน
              <input
                required
                maxLength={255}
                value={form.shopName}
                onChange={(event) => change("shopName", event.target.value)}
              />
            </label>
            <label>
              หมวดหมู่ธุรกิจ
              <select
                required
                value={form.businessCategory ?? ""}
                onChange={(event) =>
                  change("businessCategory", event.target.value)
                }
              >
                <option value="">เลือกหมวดหมู่</option>
                {form.businessCategory &&
                  !categories.some(([id]) => id === form.businessCategory) && (
                    <option>{form.businessCategory}</option>
                  )}
                {categories.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            คำอธิบายร้าน (ตัวเลือก)
            <textarea
              maxLength={5000}
              value={form.description ?? ""}
              onChange={(event) => change("description", event.target.value)}
            />
          </label>
          <h2 className={styles.divider}>ช่องทางติดต่อ และที่อยู่</h2>
          <div className={styles.formGrid}>
            {[
              ["phone", "เบอร์โทรร้าน", "tel", 50],
              ["email", "อีเมลร้าน", "email", 255],
            ].map(([key, label, type, max]) => (
              <label key={key}>
                {label}
                <input
                  type={String(type)}
                  maxLength={Number(max)}
                  value={form[key as "phone" | "email"] ?? ""}
                  onChange={(event) => change(String(key), event.target.value)}
                />
              </label>
            ))}
          </div>
          <label>
            ที่อยู่ร้านค้า
            <textarea
              maxLength={2000}
              value={form.address ?? ""}
              onChange={(event) => change("address", event.target.value)}
            />
          </label>
          <p className={styles.muted}>
            อนุญาตให้ AI แจ้งลูกค้าเฉพาะข้อมูลที่เลือกเผยแพร่
          </p>
          <div className={styles.publicFields}>
            {[
              ["phone", "เบอร์โทร"],
              ["email", "อีเมล"],
              ["address", "ที่อยู่"],
            ].map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={form.publicContacts?.[key] === true}
                  onChange={(event) =>
                    change("publicContacts", {
                      ...form.publicContacts,
                      [key]: event.target.checked,
                    })
                  }
                />
                เผยแพร่{label}
              </label>
            ))}
          </div>
        </section>
        <section className={styles.card}>
          <div className={styles.sectionTop}>
            <div>
              <h2>เวลาเปิด–ปิดร้าน</h2>
              <p className={styles.muted}>
                กำหนดเวลาทำการของร้าน · การปิดร้านไม่ปิดการทำงานของ AI
              </p>
            </div>
            {hours && (
              <label className={styles.inline}>
                <input
                  type="checkbox"
                  role="switch"
                  checked={hours.individual}
                  onChange={(event) => grouped(event.target.checked)}
                />
                แยกเวลาทำการตามวัน
              </label>
            )}
          </div>
          {!hours ? (
            <>
              <label>
                เวลาทำการเดิม
                <input
                  required
                  maxLength={255}
                  value={form.operatingHours ?? ""}
                  onChange={(event) =>
                    change("operatingHours", event.target.value)
                  }
                />
              </label>
              <p className={styles.muted}>
                ยังไม่มีตารางรายวัน ข้อมูลเดิมจะคงอยู่จนกว่าจะบันทึกตารางใหม่
              </p>
              <button
                type="button"
                onClick={() =>
                  schedule({
                    individual: false,
                    days: Array.from({ length: 7 }, () => ({
                      open: false,
                      start: "",
                      end: "",
                    })),
                  })
                }
              >
                กำหนดตารางรายวัน
              </button>
            </>
          ) : (
            <>
              {(hours.individual ? [0, 1, 2, 3, 4, 5, 6] : [0, 5, 6]).map(
                (index) => {
                  const day = hours.days[index];
                  function update(value: Partial<typeof day>) {
                    schedule({
                      ...hours!,
                      days: hours!.days.map((item, i) =>
                        i === index ||
                        (!hours!.individual && index === 0 && i < 5)
                          ? { ...item, ...value }
                          : item,
                      ),
                    });
                  }
                  return (
                    <div className={styles.hourRow} key={index}>
                      <span>
                        {index === 0 && !hours.individual
                          ? "จันทร์–ศุกร์"
                          : labels[index]}
                      </span>
                      <label className={styles.inline}>
                        <input
                          type="checkbox"
                          role="switch"
                          aria-label={`เปิดร้าน ${labels[index]}`}
                          checked={day.open}
                          onChange={(event) =>
                            update({ open: event.target.checked })
                          }
                        />
                        {day.open ? "เปิด" : "ปิดทำการ"}
                      </label>
                      {day.open && (
                        <>
                          <input
                            required
                            type="time"
                            aria-label={`เวลาเปิด ${labels[index]}`}
                            value={day.start}
                            onChange={(event) =>
                              update({ start: event.target.value })
                            }
                          />
                          <span>–</span>
                          <input
                            required
                            type="time"
                            aria-label={`เวลาปิด ${labels[index]}`}
                            value={day.end}
                            onChange={(event) =>
                              update({ end: event.target.value })
                            }
                          />
                        </>
                      )}
                    </div>
                  );
                },
              )}
              <p className={styles.muted}>
                เวลา 24 ชั่วโมง · ไม่รองรับเวลาข้ามคืน
              </p>
            </>
          )}
          <label className={styles.timezone}>
            เขตเวลา
            <input
              required
              maxLength={80}
              value={form.timeZone}
              onChange={(event) => change("timeZone", event.target.value)}
            />
          </label>
        </section>
      </fieldset>
      {!initial.canEdit && <p>เฉพาะ Owner สามารถแก้ไขข้อมูลร้านได้</p>}
      {message && <p role="status">{message}</p>}
      <div className={styles.actions}>
        <button
          type="button"
          disabled={!dirty || busy}
          onClick={() => {
            setForm(saved.merchant);
            setMessage("");
          }}
        >
          ยกเลิก
        </button>
        <button
          className={styles.primary}
          disabled={!initial.canEdit || busy || !dirty}
        >
          {busy ? "กำลังบันทึก…" : "บันทึกการเปลี่ยนแปลง"}
        </button>
      </div>
    </form>
  );
}
