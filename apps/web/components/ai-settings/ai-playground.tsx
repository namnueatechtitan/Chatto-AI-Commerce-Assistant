"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, RotateCcw, Send, Square } from "lucide-react";
import { useDashboardSession } from "../../app/dashboard/providers";
import { ChattoAIAvatar } from "../ai/chatto-ai-avatar";
import {
  createPlayground,
  sendPlayground,
  resetPlayground,
  playgroundReadiness,
  AiSettingsError,
  type PlaygroundMessage,
} from "../../lib/ai-settings-api";
import styles from "./ai-settings.module.css";
const examples = [
  "ร้านเปิดกี่โมง",
  "มีสินค้าอะไรแนะนำบ้าง",
  "มีโปรโมชั่นอะไรบ้าง",
  "เปลี่ยนหรือคืนสินค้าได้ไหม",
];
export function AiPlayground({
  merchantId,
  persona,
  savedRevision,
  hasDraft,
  hasSaved,
}: {
  merchantId: string;
  persona: string;
  savedRevision: string;
  hasDraft: boolean;
  hasSaved:boolean;
}) {
  const session = useDashboardSession(),
    [messages, setMessages] = useState<PlaygroundMessage[]>([]),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [collapsed, setCollapsed] = useState(false),
    [attempt, setAttempt] = useState<{
      id: string;
      text: string;
      time: string;
      failed: boolean;
    } | null>(null);
  const sessionId = useRef<string | null>(null),
    controller = useRef<AbortController | null>(null),
    generation = useRef(0),
    sending = useRef(false),
    viewport = useRef<HTMLDivElement>(null),
    nearBottom = useRef(true),
    composer = useRef<HTMLTextAreaElement>(null),
    version = useRef(savedRevision);
  const readiness = useQuery({
    queryKey: ["playground-readiness", session?.userId, merchantId],
    queryFn: ({ signal }) => playgroundReadiness(merchantId, signal),
    enabled: !!session?.active,
    gcTime: 0,
    refetchInterval: 15000,
    retry: 1,
  });
  useEffect(
    () => () => {
      generation.current++;
      controller.current?.abort();
      const old = sessionId.current;
      if (old) void resetPlayground(merchantId, old).catch(() => undefined);
    },
    [merchantId],
  );
  useEffect(() => {
    if (version.current === savedRevision) return;
    version.current = savedRevision;
    if (sending.current) {
      generation.current++;
      controller.current?.abort();
      sending.current = false;
      setBusy(false);
      setAttempt(null);
      setError("การตั้งค่าที่บันทึกแล้วเปลี่ยน กรุณาทดลองข้อความนี้อีกครั้ง");
    }
  }, [savedRevision]);
  useLayoutEffect(() => {
    if (nearBottom.current && viewport.current)
      viewport.current.scrollTop = messages.length||attempt||busy ? viewport.current.scrollHeight : 0;
  }, [messages, attempt, busy, error]);
  async function send(value = text) {
    const question = value.trim();
    if (
      !question ||
      question.length > 2500 ||
      sending.current ||
      !session?.active ||
      !readiness.data?.ready
    )
      return;
    const requestId =
        attempt?.text === question ? attempt.id : crypto.randomUUID(),
      current = ++generation.current,
      abort = new AbortController();
    controller.current = abort;
    sending.current = true;
    setBusy(true);
    setError("");
    nearBottom.current = true;
    setAttempt({
      id: requestId,
      text: question,
      time: new Date().toISOString(),
      failed: false,
    });
    try {
      if (!sessionId.current) {
        const created = await createPlayground(merchantId, abort.signal);
        if (current !== generation.current) return;
        sessionId.current = created.sessionId;
      }
      const result = await sendPlayground(
        merchantId,
        sessionId.current,
        requestId,
        question,
        abort.signal,
      );
      if (current !== generation.current) return;
      setMessages(result.messages);
      setAttempt(null);
      setText("");
    } catch (e) {
      if (current !== generation.current) return;
      if (e instanceof AiSettingsError && e.status === 401) session?.suspend();
      setError(
        e instanceof Error && e.name !== "AbortError"
          ? e.message
          : "ยกเลิกการทดลองแล้ว",
      );
      setAttempt({
        id: requestId,
        text: question,
        time: new Date().toISOString(),
        failed: true,
      });
    } finally {
      if (current === generation.current) {
        sending.current = false;
        setBusy(false);
        controller.current = null;
        composer.current?.focus();
      }
    }
  }
  function cancel() {
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    sending.current = false;
    setBusy(false);
    setAttempt((old) => (old ? { ...old, failed: true } : null));
    setError("หยุดการทดลองแล้ว คุณสามารถลองส่งใหม่ได้");
  }
  async function reset() {
    if (
      (messages.length || attempt) &&
      !window.confirm("เริ่มบทสนทนาทดลองใหม่? ข้อความทดลองชุดนี้จะถูกล้าง")
    )
      return;
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    sending.current = false;
    setBusy(false);
    setMessages([]);
    setAttempt(null);
    setError("");
    setText("");
    const old = sessionId.current;
    sessionId.current = null;
    if (old)
      try {
        await resetPlayground(merchantId, old);
      } catch {
        setError(
          "ล้างหน้าจอแล้ว แต่ยังยืนยันการปิดเซสชันเดิมไม่ได้ กรุณารอสักครู่ก่อนเริ่มใหม่",
        );
      }
    composer.current?.focus();
  }
  const available = readiness.data?.ready === true && !readiness.error;
  return (
    <aside
      className={`${styles.playground} ${collapsed ? styles.collapsed : ""}`}
      aria-label="AI Playground"
    >
      <header className={styles.playgroundHeader}>
        <div>
          <h2>ทดลองคุยกับ AI</h2>
          <p>
            AI Playground <span>Test Mode</span>
          </p>
        </div>
        <div>
          <button
            className={styles.iconButton}
            aria-label="เริ่มบทสนทนาทดลองใหม่"
            disabled={!messages.length && !attempt && !sessionId.current}
            onClick={() => void reset()}
          >
            <RotateCcw size={17} />
          </button>
          <button
            className={`${styles.iconButton} ${styles.collapse}`}
            aria-expanded={!collapsed}
            aria-label="ย่อหรือขยาย Playground"
            onClick={() => setCollapsed((v) => !v)}
          >
            <ChevronDown size={17} />
          </button>
        </div>
      </header>
      <div className={styles.playgroundBody}>
        <div className={styles.aiIdentity}>
          <ChattoAIAvatar size={44} decorative={false} />
          <div>
            <strong>Chatto</strong>
            {persona !== "Chatto" && <small>บุคลิก: {persona}</small>}
            <small>โหมดทดลองสนทนา</small>
          </div>
          <button
            className={styles.readiness}
            onClick={() => void readiness.refetch()}
            title="ตรวจสอบความพร้อม AI"
          >
            <i className={available ? styles.ready : ""} />
            {readiness.isLoading
              ? "กำลังตรวจสอบ"
              : available
                ? "พร้อมทดลอง"
                : "ยังไม่พร้อม"}
          </button>
        </div>
        <p className={styles.configurationNote}>
          {hasDraft
            ? `มีการตั้งค่าที่ยังไม่ได้บันทึก · Playground ยังใช้${hasSaved?"ค่าที่บันทึกแล้ว":"ค่าเริ่มต้นของระบบ"}`
            : hasSaved?"กำลังทดสอบด้วยการตั้งค่าที่บันทึกแล้ว":"กำลังทดสอบด้วยค่าเริ่มต้นของระบบ"}
        </p>
        <div
          className={styles.testTimeline}
          ref={viewport}
          role="log"
          aria-label="บทสนทนาทดลอง"
          aria-live="polite"
          onScroll={(e) => {
            const el = e.currentTarget;
            nearBottom.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
        >
          {!messages.length && !attempt ? (
            <div className={styles.welcome}>
              <ChattoAIAvatar size={100} decorative={false} />
              <h3>มาทดลองคุยกับ Chatto กัน</h3>
              <p>
                ลองถามเกี่ยวกับร้านค้าและข้อมูลที่บันทึกไว้ ก่อนนำไปใช้งานจริง
              </p>
              <div>
                {examples.map((example) => (
                  <button
                    key={example}
                    onClick={() => {
                      setText(example);
                      composer.current?.focus();
                    }}
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <article
                key={message.id}
                data-test-message={message.id}
                data-test-sender={message.sender_type}
                className={
                  message.sender_type === "ai"
                    ? styles.aiMessage
                    : styles.testUserMessage
                }
              >
                {message.sender_type === "ai" && <ChattoAIAvatar size={30} />}
                <div>
                  {message.sender_type === "ai" && <strong>Chatto</strong>}
                  <p>{message.content}</p>
                  <time dateTime={message.created_at}>
                    {new Date(message.created_at).toLocaleTimeString("th-TH", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                  {message.decision === "handover" && (
                    <small className={styles.testHandover}>
                      Chatto จะส่งต่อให้แอดมินในสถานการณ์จริง
                      <br />
                      โหมดทดลองไม่สร้างงานส่งต่อ
                    </small>
                  )}
                  {message.diagnostics && (
                    <details className={styles.diagnostics}>
                      <summary>รายละเอียดการทดลอง</summary>
                      <dl>
                        <div>
                          <dt>โมเดล</dt>
                          <dd>{message.diagnostics.model}</dd>
                        </div>
                        <div>
                          <dt>เวลาประมวลผล</dt>
                          <dd>
                            {(message.diagnostics.latencyMs / 1000).toFixed(1)}{" "}
                            วินาที
                          </dd>
                        </div>
                        <div>
                          <dt>หลักฐานที่ใช้</dt>
                          <dd>{message.diagnostics.sourceCount} รายการ</dd>
                        </div>
                      </dl>
                    </details>
                  )}
                </div>
              </article>
            ))
          )}
          {attempt && (
            <article className={styles.testUserMessage}>
              <div>
                <p>{attempt.text}</p>
                <small>
                  {attempt.failed ? "ยังไม่ได้รับคำตอบ" : "กำลังส่ง…"}
                </small>
              </div>
            </article>
          )}
          {busy && (
            <div className={styles.generating} role="status">
              <ChattoAIAvatar size={30} />
              <span>
                Chatto กำลังคิด<span className={styles.dots}>…</span>
              </span>
            </div>
          )}
        </div>
        {error && (
          <div className={styles.testError} role="alert">
            <p>{error}</p>
            {attempt?.failed && (
              <button
                disabled={!available || busy}
                onClick={() => void send(attempt.text)}
              >
                ลองส่งอีกครั้ง
              </button>
            )}
          </div>
        )}
        {!available && (
          <p className={styles.unavailable}>
            บริการ AI ยังไม่พร้อม กรุณาตรวจสอบอีกครั้ง
            <button onClick={() => void readiness.refetch()}>ตรวจสอบ</button>
          </p>
        )}
        <form
          className={styles.composer}
          aria-label="ส่งข้อความทดลอง"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <textarea
            ref={composer}
            aria-label="ข้อความทดลอง AI"
            placeholder="พิมพ์ข้อความเพื่อทดสอบ AI..."
            rows={2}
            maxLength={2500}
            value={text}
            disabled={busy || !session?.active}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <div>
            <small>Enter ส่ง · Shift + Enter ขึ้นบรรทัดใหม่</small>
            {busy ? (
              <button type="button" aria-label="หยุดการทดลอง" onClick={cancel}>
                <Square size={14} />
              </button>
            ) : (
              <button
                className={styles.send}
                aria-label="ส่งข้อความทดลอง"
                disabled={!text.trim() || !available || !session?.active}
              >
                <Send size={17} />
              </button>
            )}
          </div>
        </form>
        <p className={styles.playgroundFooter}>
          ข้อความทดสอบจะไม่ถูกส่งไปยัง LINE OA
        </p>
      </div>
    </aside>
  );
}
