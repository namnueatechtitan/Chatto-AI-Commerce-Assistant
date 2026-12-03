"use client";
import { useEffect, useState } from "react";
export default function StaffInvitationPage() {
  const [token, setToken] = useState(""),
    [shop, setShop] = useState(""),
    [message, setMessage] = useState("กำลังตรวจสอบคำเชิญ…"),
    [busy, setBusy] = useState(false),
    [merchant, setMerchant] = useState("");
  useEffect(() => {
    const value = location.hash.slice(1);
    setToken(value);
    void fetch("/api/merchants/staff-invitations/inspect", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: value }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { shopName: string };
        setShop(data.shopName);
        setMessage(
          "เข้าสู่ระบบด้วย Google Account ที่ได้รับคำเชิญ แล้วกดยอมรับด้วยตนเอง",
        );
      })
      .catch(() =>
        setMessage("คำเชิญหมดอายุ ถูกเพิกถอน หรือไม่ถูกต้อง กรุณาติดต่อ Owner"),
      );
  }, []);
  async function accept() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/merchants/staff-invitations/accept", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) {
        setMessage(
          response.status === 401
            ? "กรุณาเข้าสู่ระบบ Google ก่อน แล้วกลับมาที่แท็บนี้"
            : response.status === 403
              ? "บัญชี Google ไม่ตรงกับอีเมลที่ได้รับคำเชิญ กรุณาเข้าสู่ระบบด้วยบัญชีที่ถูกต้องใหม่"
              : "รับคำเชิญไม่ได้ อาจหมดอายุ ใช้แล้ว หรือเป็น Staff ของร้านอื่นอยู่",
        );
        return;
      }
      const value = (await response.json()) as { merchantId: string };
      setMerchant(value.merchantId);
      setToken("");
      history.replaceState(null, "", location.pathname);
      setMessage("รับคำเชิญสำเร็จ");
    } catch {
      setMessage("เครือข่ายขัดข้อง กรุณาลองใหม่");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      style={{
        maxWidth: 520,
        margin: "60px auto",
        padding: 24,
        fontFamily: "sans-serif",
      }}
    >
      <h1 style={{ fontSize: 22 }}>คำเชิญเข้าร่วมร้านค้า</h1>
      <h2>{shop}</h2>
      <p role="status" style={{ margin: "18px 0" }}>
        {message}
      </p>
      {shop && !merchant && (
        <>
          <a href="/login" target="_blank" rel="noreferrer">
            เข้าสู่ระบบ Google ในแท็บใหม่
          </a>
          <p style={{ margin: "12px 0" }}>
            หลังเข้าสู่ระบบ ให้กลับมากดยอมรับในแท็บนี้
          </p>
          <button
            disabled={busy || !token}
            onClick={() => void accept()}
            style={{
              background: "#127223",
              color: "white",
              padding: "10px 18px",
              borderRadius: 4,
            }}
          >
            {busy ? "กำลังรับคำเชิญ…" : "ยอมรับคำเชิญ"}
          </button>
        </>
      )}
      {merchant && (
        <a href={`/dashboard?merchantId=${merchant}`}>เปิด Dashboard ร้านค้า</a>
      )}
    </main>
  );
}
