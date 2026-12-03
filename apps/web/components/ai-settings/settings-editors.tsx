"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useDashboardSession } from "../../app/dashboard/providers";
import { ChattoAIAvatar } from "../ai/chatto-ai-avatar";
import {
  readAiFaqs,
  saveAiFaqs,
  saveAiSettings,
  type SavedAiSettings,
  type AiSupport,
  type AiFaqSnapshot,
} from "../../lib/ai-settings-api";
import type { AiContextPayload } from "../../lib/ai-context-settings";
import styles from "./ai-settings.module.css";
type DirtyReporter = (key: string, value: boolean) => void;
interface Props {
  initial: SavedAiSettings;
  merchantId: string;
  onSaved: (value: SavedAiSettings) => void;
  reportDirty: DirtyReporter;
}
function useDraft<T>(
  initial: T,
  revision: string,
  key: string,
  report: DirtyReporter,
) {
  const [value, setValue] = useState(initial),
    [base, setBase] = useState(initial),
    [version, setVersion] = useState(revision),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const dirty = JSON.stringify(value) !== JSON.stringify(base);
  useEffect(() => {
    if (!dirty) {
      setValue(initial);
      setBase(initial);
      setVersion(revision);
    }
  }, [initial, revision, dirty]);
  useEffect(() => {
    report(key, dirty);
    return () => report(key, false);
  }, [report, key, dirty]);
  return {
    value,
    setValue,
    version,
    busy,
    setBusy,
    message,
    setMessage,
    dirty,
    cancel: () => {
      setValue(initial);
      setBase(initial);
      setVersion(revision);
      setMessage("");
    },
    commit: (next: T, rev: string) => {
      setValue(next);
      setBase(next);
      setVersion(rev);
      setMessage("บันทึกแล้ว");
    },
  };
}
export function SettingsCard({
  number,
  title,
  description,
  children,
  id,
}: {
  number: number;
  title: string;
  description: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className={styles.card} id={id}>
      <header className={styles.sectionHeading}>
        <span>{number}</span>
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}
function Actions({
  busy,
  dirty,
  cancel,
  label = "บันทึก",
}: {
  busy: boolean;
  dirty: boolean;
  cancel: () => void;
  label?: string;
}) {
  return (
    <div className={styles.actions}>
      <button type="button" disabled={busy || !dirty} onClick={cancel}>
        ยกเลิก
      </button>
      <button className={styles.primary} disabled={busy || !dirty}>
        {busy ? "กำลังบันทึก…" : label}
      </button>
    </div>
  );
}
function Feedback({ message }: { message: string }) {
  return message ? (
    <p className={styles.feedback} role="status">
      {message}
    </p>
  ) : null;
}
const personality = (s: SavedAiSettings) => ({
  assistantName: s.assistantName,
  pronoun: s.pronoun,
  tone: s.tone,
  language: s.language,
  useEmoji: s.useEmoji,
  responseLength: s.responseLength,
});
export function PersonalityEditor({
  initial,
  merchantId,
  onSaved,
  reportDirty,
}: Props) {
  const original = useMemo(() => personality(initial), [initial]),
    d = useDraft(original, initial.policyRevision, "personality", reportDirty);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (d.busy || (!d.dirty&&initial.configured)) return;
    d.setBusy(true);
    try {
      const next = await saveAiSettings(merchantId, {
        ...d.value,
        assistantName: d.value.assistantName.trim(),
        policyRevision: d.version,
      });
      d.commit(personality(next), next.policyRevision);
      onSaved(next);
    } catch (e) {
      d.setMessage(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      d.setBusy(false);
    }
  }
  return (
    <SettingsCard
      number={1}
      title="บุคลิกและโทนการพูดของ AI"
      description="กำหนดว่า AI จะคุยกับลูกค้าในฐานะอะไร และมีบุคลิกอย่างไร"
    >
      <form aria-label="บุคลิก AI" onSubmit={(event) => void save(event)}>
        <fieldset disabled={d.busy || !initial.canEdit}>
          <div className={styles.personaHeader}>
            <ChattoAIAvatar size={64} decorative={false} />
            <div>
              <strong>Chatto</strong>
              <p>ผู้ช่วย AI ของร้านคุณ</p>
            </div>
          </div>
          <div className={styles.twoFields}>
            <label>
              ชื่อ AI ที่ใช้คุยกับลูกค้า
              <input
                aria-label="ชื่อ AI ที่ใช้คุยกับลูกค้า"
                required
                maxLength={80}
                value={d.value.assistantName}
                onChange={(e) =>
                  d.setValue({ ...d.value, assistantName: e.target.value })
                }
              />
            </label>
            <label>
              สรรพนามแทนตัวเอง
              <select
                value={d.value.pronoun}
                onChange={(e) =>
                  d.setValue({ ...d.value, pronoun: e.target.value })
                }
              >
                {!["ดิฉัน / ค่ะ", "ผม / ครับ", "เรา", "ไม่ระบุ"].includes(
                  d.value.pronoun,
                ) && <option>{d.value.pronoun}</option>}
                {["ดิฉัน / ค่ะ", "ผม / ครับ", "เรา", "ไม่ระบุ"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.twoFields}>
            <fieldset className={styles.choices}>
              <legend>รูปแบบการพูดคุย</legend>
              <div>
                {(
                  [
                    ["friendly", "เป็นกันเอง"],
                    ["polite", "สุภาพ"],
                    ["professional", "มืออาชีพ"],
                    ["concise", "กระชับ"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="tone"
                      value={value}
                      checked={d.value.tone === value}
                      onChange={() => d.setValue({ ...d.value, tone: value })}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              ภาษาหลัก
              <select
                value={d.value.language}
                onChange={(e) =>
                  d.setValue({
                    ...d.value,
                    language: e.target.value as "th" | "en",
                  })
                }
              >
                <option value="th">ภาษาไทย</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>
          <label className={styles.emoji}>
            การใช้อิโมจิ
            <span>
              ไม่ใช้เลย
              <input
                role="switch"
                type="checkbox"
                aria-label="การใช้อิโมจิ"
                checked={d.value.useEmoji}
                onChange={(e) =>
                  d.setValue({ ...d.value, useEmoji: e.target.checked })
                }
              />
              ใช้ได้
            </span>
          </label>
          <fieldset className={styles.lengths}>
            <legend>ความยาวคำตอบ</legend>
            {(
              [
                ["short", "สั้น", "1–2 ประโยค เหมาะสำหรับคำถามทั่วไป"],
                ["medium", "พอดี", "3–5 ประโยค เหมาะสำหรับการแนะนำสินค้า"],
                [
                  "detailed",
                  "ละเอียด",
                  "อธิบายข้อมูลครบถ้วน เหมาะสำหรับคำถามเชิงเปรียบเทียบ",
                ],
              ] as const
            ).map(([value, label, description]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="responseLength"
                  checked={d.value.responseLength === value}
                  onChange={() =>
                    d.setValue({ ...d.value, responseLength: value })
                  }
                />
                <span>
                  <strong>{label}</strong>
                  <small>{description}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <p className={styles.hint}>
            ความยาวเป็นแนวทางการตอบ โดยให้ข้อมูลที่ถูกต้องครบถ้วนก่อนเสมอ
          </p>
        </fieldset>
        <Actions
          busy={d.busy}
          dirty={(d.dirty||!initial.configured) && initial.canEdit}
          cancel={d.cancel}
        />
        <Feedback message={d.message} />
      </form>
    </SettingsCard>
  );
}
const capabilities = [
  ["recommendProducts", "แนะนำสินค้าให้ลูกค้า"],
  ["checkStock", "เช็กสินค้าในสต๊อก"],
  ["compareProducts", "เปรียบเทียบสินค้า"],
  ["answerFaq", "ตอบคำถาม FAQ"],
  ["showPrices", "แจ้งราคา"],
  ["rememberCustomerInterest", "จดจำความสนใจลูกค้า"],
  ["showPromotions", "แจ้งโปรโมชั่น"],
  ["recommendRelatedProducts", "แนะนำสินค้าที่เกี่ยวข้อง"],
] as const;
export function CapabilitiesEditor({
  initial,
  merchantId,
  onSaved,
  reportDirty,
  support,
}: Props & { support?: AiSupport }) {
  const original = useMemo(() => initial.capabilities, [initial]),
    d = useDraft(original, initial.policyRevision, "capabilities", reportDirty);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (d.busy || !d.dirty) return;
    d.setBusy(true);
    try {
      const next = await saveAiSettings(merchantId, {
        capabilities: d.value,
        policyRevision: d.version,
      });
      d.commit(next.capabilities, next.policyRevision);
      onSaved(next);
    } catch (e) {
      d.setMessage(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      d.setBusy(false);
    }
  }
  return (
    <SettingsCard
      number={2}
      title="ความสามารถของ AI"
      description="เลือกสิ่งที่คุณต้องการให้ AI ช่วยตอบลูกค้า"
    >
      <form aria-label="ความสามารถ AI" onSubmit={(e) => void save(e)}>
        <div className={styles.capabilityGrid}>
          {capabilities.map(([key, label]) => {
            const unavailable = key === "checkStock" || key === "showPrices" || key === "rememberCustomerInterest",
              hint =
                key === "checkStock"
                  ? "ยังไม่มีบริการสต๊อกที่รองรับ"
                  : key === "showPrices"
                    ? "ยังไม่มีราคาอ้างอิงที่ยืนยันได้"
                    : key === "rememberCustomerInterest"
                      ? "ยังไม่รองรับความจำความสนใจระยะยาว"
                      : key === "showPromotions"
                        ? "อ้างอิง FAQ ที่ร้านเผยแพร่เท่านั้น"
                        : key === "answerFaq"
                          ? support?.documents
                            ? `${support.documents} เอกสารพร้อมค้นคืนเมื่อทดลอง`
                            : "เพิ่ม FAQ หรือข้อมูลร้านก่อน"
                          : support?.products
                            ? `${support.products} สินค้าที่บันทึกไว้`
                            : "ยังไม่มีข้อมูลสินค้า";
            return (
              <label className={styles.capability} key={key}>
                <span>
                  {label}
                  <small>{hint}</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={label}
                  checked={d.value[key]}
                  disabled={unavailable || d.busy || !initial.canEdit}
                  onChange={(e) =>
                    d.setValue({ ...d.value, [key]: e.target.checked })
                  }
                />
              </label>
            );
          })}
        </div>
        <Actions
          busy={d.busy}
          dirty={d.dirty && initial.canEdit}
          cancel={d.cancel}
        />
        <Feedback message={d.message} />
      </form>
    </SettingsCard>
  );
}
export function RulesEditor({
  initial,
  merchantId,
  onSaved,
  reportDirty,
}: Props) {
  const original = useMemo(
      () =>
        initial.rules.map((r, index) => ({
          id: r.id ?? `local-${index}`,
          text: r.text,
        })),
      [initial],
    ),
    d = useDraft(original, initial.policyRevision, "rules", reportDirty);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (d.busy || !d.dirty) return;
    d.setBusy(true);
    try {
      const rules = d.value.map((r) => ({
        ...(!r.id.startsWith("local-") ? { id: r.id } : {}),
        text: r.text.trim(),
      }));
      const next = await saveAiSettings(merchantId, {
        rules,
        policyRevision: d.version,
      });
      d.commit(
        next.rules.map((r, i) => ({ id: r.id ?? `local-${i}`, text: r.text })),
        next.policyRevision,
      );
      onSaved(next);
    } catch (e) {
      d.setMessage(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      d.setBusy(false);
    }
  }
  return (
    <SettingsCard
      number={3}
      title="กฎของร้าน"
      description="กำหนดแนวทางหรือข้อห้ามที่ AI ควรปฏิบัติตามในการตอบลูกค้า"
    >
      <form aria-label="กฎของร้าน" onSubmit={(e) => void save(e)}>
        <fieldset disabled={d.busy || !initial.canEdit}>
          {d.value.length ? (
            d.value.map((r, index) => (
              <div className={styles.rule} key={r.id}>
                <textarea
                  aria-label={`กฎข้อ ${index + 1}`}
                  required
                  maxLength={500}
                  value={r.text}
                  onChange={(e) =>
                    d.setValue(
                      d.value.map((v, i) =>
                        i === index ? { ...v, text: e.target.value } : v,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  aria-label={`ลบกฎข้อ ${index + 1}`}
                  onClick={() =>
                    d.setValue(d.value.filter((_, i) => i !== index))
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          ) : (
            <p className={styles.hint}>ยังไม่มีกฎของร้านที่บันทึกไว้</p>
          )}
          <button
            type="button"
            className={styles.add}
            disabled={d.value.length >= 20}
            onClick={() =>
              d.setValue([
                ...d.value,
                { id: `local-${crypto.randomUUID()}`, text: "" },
              ])
            }
          >
            <Plus size={14} />
            เพิ่มกฎของร้าน
          </button>
        </fieldset>
        <Actions
          busy={d.busy}
          dirty={d.dirty && initial.canEdit}
          cancel={d.cancel}
        />
        <Feedback message={d.message} />
      </form>
    </SettingsCard>
  );
}
export function FaqEditor({
  merchantId,
  reportDirty,
  onSaved,
  canEdit,
}: {
  canEdit: boolean;
  merchantId: string;
  reportDirty: DirtyReporter;
  onSaved: (revision: string) => void;
}) {
  const session = useDashboardSession(),
    client = useQueryClient(),
    query = useQuery({
      queryKey: ["ai-faqs", session?.userId, merchantId],
      queryFn: ({ signal }) => readAiFaqs(merchantId, signal),
      enabled: !!session?.active,
      gcTime: 0,
      retry: 1,
    });
  return (
    <SettingsCard
      number={4}
      title="คำถามที่พบบ่อย (FAQ)"
      description="คำถาม-คำตอบที่ AI ใช้ตอบเมื่อเจอคำถามที่พบบ่อย"
      id="faq"
    >
      {query.error ? (
        <p role="alert">
          {query.error.message}
          <button onClick={() => void query.refetch()}>ลองใหม่</button>
        </p>
      ) : !query.data ? (
        <p role="status">กำลังโหลด FAQ…</p>
      ) : (
        <FaqForm
          canEdit={canEdit}
          initial={query.data}
          merchantId={merchantId}
          reportDirty={reportDirty}
          onSaved={(value) => {
            client.setQueryData(
              ["ai-faqs", session?.userId, merchantId],
              value,
            );
            onSaved(value.knowledgeRevision);
          }}
        />
      )}
    </SettingsCard>
  );
}
function FaqForm({
  initial,
  merchantId,
  reportDirty,
  onSaved,
  canEdit,
}: {
  canEdit: boolean;
  initial: AiFaqSnapshot;
  merchantId: string;
  reportDirty: DirtyReporter;
  onSaved: (value: AiFaqSnapshot) => void;
}) {
  const d = useDraft(
    initial.faqs,
    initial.knowledgeRevision,
    "faq",
    reportDirty,
  );
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (d.busy || !d.dirty || !canEdit) return;
    d.setBusy(true);
    try {
      const next = await saveAiFaqs(merchantId, {
        knowledgeRevision: d.version,
        faqs: d.value.map((f) => ({
          ...(!f.id?.startsWith("local-") ? { id: f.id } : {}),
          question: f.question.trim(),
          answer: f.answer.trim(),
        })),
      });
      d.commit(next.faqs, next.knowledgeRevision);
      onSaved(next);
      d.setMessage("บันทึก FAQ แล้ว การทดลองครั้งถัดไปจะค้นคืนจากข้อมูลล่าสุด");
    } catch (e) {
      d.setMessage(e instanceof Error ? e.message : "บันทึก FAQ ไม่สำเร็จ");
    } finally {
      d.setBusy(false);
    }
  }
  return (
    <form aria-label="คำถามที่พบบ่อย" onSubmit={(e) => void save(e)}>
      <fieldset disabled={d.busy || !canEdit}>
        {d.value.length ? (
          d.value.map((f, index) => (
            <div className={styles.faq} key={f.id ?? index}>
              <div>
                <strong>คำถาม {index + 1}</strong>
                <button
                  type="button"
                  aria-label={`ลบ FAQ ข้อ ${index + 1}`}
                  onClick={() =>
                    d.setValue(d.value.filter((_, i) => i !== index))
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <label>
                คำถาม
                <input
                  required
                  maxLength={255}
                  aria-label={`คำถามข้อ ${index + 1}`}
                  value={f.question}
                  onChange={(e) =>
                    d.setValue(
                      d.value.map((v, i) =>
                        i === index ? { ...v, question: e.target.value } : v,
                      ),
                    )
                  }
                />
              </label>
              <label>
                คำตอบ
                <textarea
                  required
                  maxLength={5000}
                  aria-label={`คำตอบข้อ ${index + 1}`}
                  value={f.answer}
                  onChange={(e) =>
                    d.setValue(
                      d.value.map((v, i) =>
                        i === index ? { ...v, answer: e.target.value } : v,
                      ),
                    )
                  }
                />
              </label>
            </div>
          ))
        ) : (
          <p className={styles.hint}>ยังไม่มีคำถาม-คำตอบที่บันทึกไว้</p>
        )}
        <button
          type="button"
          className={styles.add}
          disabled={d.value.length >= 50}
          onClick={() =>
            d.setValue([
              ...d.value,
              { id: `local-${crypto.randomUUID()}`, question: "", answer: "" },
            ])
          }
        >
          <Plus size={14} />
          เพิ่มคำถาม-คำตอบ
        </button>
      </fieldset>
      <Actions busy={d.busy} dirty={d.dirty && canEdit} cancel={d.cancel} />
      <Feedback message={d.message} />
    </form>
  );
}
