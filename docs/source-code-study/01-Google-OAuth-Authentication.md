# Phase 1 — Google OAuth และ Session

อ้างอิง snapshot ใน [00](00-Repository-Overview.md) เป็น Static Code Analysis ไม่ได้ทดลองเข้าบัญชี Google หรือสร้างข้อมูลในฐานข้อมูล

## ภาพรวมและเหตุผล

Google พิสูจน์ตัวตนด้วย OpenID Connect; Chatto ตรวจ ID token แล้วสร้าง session ของตนเอง การรู้ว่า Google ยืนยันใครกับการรู้ว่าคนนั้นเข้าร้านใดได้เป็นคนละขั้นตอน ระบบนี้ไม่ได้ใช้ JWT เป็น login session และไม่ได้ใช้ Passport guard สำหรับเส้นทางนี้

หน้า `apps/web/app/login/page.tsx:126–137` ใช้ native `<form action="/api/auth/google" method="get">` ครอบ Button ไม่มี `onGoogleLogin()` หรือ component `login-buttons.tsx` ปุ่ม submit ทำให้ browser เริ่ม navigation โดยตรง Next rewrites ส่ง `/api/auth/google` ไป Nest `/auth/google` (`apps/web/next.config.mjs:8–15`)

## ลำดับจริงและ Source traceability

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | Database impact / Next execution |
|---|---|---|---|---|---|
| `apps/api/src/auth/auth.controller.ts` | `googleStart` | 34–45 | GET Google form → `google.start`, `cookieOptions`, redirect | ไม่มี body → 302 + flow cookie | service สร้าง attempt → Google consent |
| `apps/api/src/auth/google-auth.service.ts` | `client` | 16–28 | start/complete → อ่าน env, `webOrigin`, `OAuth2Client` | config → client หรือ 503 | ไม่มี → OAuth calls |
| ไฟล์เดียวกัน | `start` | 30–47 | controller → crypto, Prisma, `generateAuthUrl` | ไม่มี → URL/browserToken | delete expired + create GoogleOAuthAttempt → browser redirect |
| `apps/api/src/auth/auth.controller.ts` | `googleCallback` | 47–64 | callback → complete/setSession | query state/code/error + cookie → redirect | consume attempt/user/session → `/onboarding` |
| `apps/api/src/auth/google-auth.service.ts` | `complete` | 49–99 | callback → getToken/verifyIdToken/Prisma | state/browserToken/code → public user | consume attempt, read/create/update User → session |
| `apps/api/src/auth/auth-session.service.ts` | `create` | 19–32 | controller.setSession → transaction/hashToken | userId/previousToken → raw random token | expire previous, clean eligible expired, create AuthSession → Set-Cookie |
| ไฟล์เดียวกัน | `profile` / `revoke` | 34–49 | protected routes / logout → Prisma | cookie → public user / void | lookup / set expiresAt ในอดีต → allow/401 |
| `apps/api/src/auth/auth-http.ts` | `readCookie`, `cookieOptions`, `requireWebOrigin` | 19–31 | controllers/guards → cookie parsing/origin check | request → validated cookie/options | ไม่มี → session lookup หรือ 403 |
| `apps/web/lib/auth.ts` | `getCurrentUser` | 12–27 | server page/layout → internal `/auth/profile` | server cookie → user/null | อ่าน User/AuthSession → page หรือ login |

1. `start()` สร้าง state, browser token, PKCE verifier และ nonce จาก random 32 bytes แยกกัน เก็บ SHA-256 ของ state/browser token แต่เก็บ verifier/nonce ในตารางชั่วคราว อายุ 10 นาที
2. สร้าง authorization URL ด้วย scopes `openid email profile`, `prompt=select_account`, PKCE S256 และ nonce ตั้ง `chatto_google_flow` เป็น HttpOnly cookie อายุ 10 นาที
3. Google callback กลับ **web URL** `${WEB_URL}/api/auth/google/callback`; `client()` บังคับให้ GOOGLE_REDIRECT_URI ตรงกับค่านี้ก่อนทำงาน
4. `complete()` หา attempt ที่ state hash, browser hash และวันหมดอายุตรงกัน แล้ว `deleteMany` ต้องได้ count=1 ก่อนแลก code จึงป้องกัน callback ใช้ซ้ำ ไม่ใช่เพียง find แล้วปล่อย record ไว้
5. `getToken({code, codeVerifier})` แลก code ฝั่ง backend; `verifyIdToken({idToken,audience})` ตรวจ ID token ผ่าน google-auth-library ต่อด้วย `sub`, email, `email_verified === true` และ nonce
6. Google profile มาจาก `ticket.getPayload()` **ไม่มีการเรียก userinfo endpoint แยก** และไม่ได้ส่ง Google access token มาเป็น Chatto session
7. User เดิมหา `googleId = sub`; ต้อง ACTIVE; อัปเดต verified email และ HTTPS picture URL แต่คืน public selection ที่อ่านก่อน update ไม่ได้เปลี่ยนชื่อ/email หลักอัตโนมัติ
8. User ใหม่ตรวจ email แบบไม่สนตัวพิมพ์ ถ้ามีบัญชี email นี้แต่ไม่ได้ผูก Google เดิมจะ conflict ไม่ auto-link; create `googleId,email,googleVerifiedEmail,googlePictureUrl,name,globalRole=merchant_user` สถานะ default ACTIVE; unique race P2002 กลายเป็น conflict
9. สร้าง session random token 32 bytes base64url; เก็บเฉพาะ SHA-256 ใน `AuthSession.tokenHash`; browser ได้ token ผ่าน `chatto_session` อายุ 7 วัน
10. callback สำเร็จ redirect `/onboarding` เสมอ การไป Dashboard ต่อเป็นหน้าที่ onboarding status/page ไม่ใช่ callback เลือกตามร้านเอง

## Code ที่เป็นจุดสำคัญ

```ts
// google-auth.service.ts:67–74 (ตัดมาเฉพาะแกนการตรวจ)
const { tokens } = await client.getToken({ code, codeVerifier: attempt.verifier });
if (!tokens.id_token) throw new UnauthorizedException("Missing Google identity");
const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID?.trim() });
const identity = ticket.getPayload();
if (!identity || !identity.sub || !identity.email || identity.email_verified !== true ||
    !("nonce" in identity) || identity.nonce !== attempt.nonce) {
  throw new UnauthorizedException("Invalid Google identity");
}
```

## Cookie, expiration และ Logout

`cookieOptions()` (`auth-http.ts:23–25`) ตั้ง HttpOnly, SameSite=Lax, Path=/, Secure เมื่อ WEB_URL เป็น HTTPS; HTTP ยอมเฉพาะ loopback ใน `webOrigin()` ไม่ได้ใช้ localStorage เก็บ login token `profile()` ตรวจ expiry และ User.status ทุก request ที่เรียกมัน ไม่มี global middleware ที่ทำให้ทุก route protected โดยอัตโนมัติ

`POST /api/auth/logout` ตรวจ Origin ตรง web origin, expire session ใน DB แล้ว clear cookie ฝั่ง web `LogoutButton` suspend queries และ clear QueryClient ก่อน POST (`apps/web/components/auth/logout-button.tsx:10–18`) หากล้มเหลว resume การอ่าน ไม่ใช่ลบ user/session audit history ทั้งหมด cleanup จะไม่ลบ expired session ที่ยังถูก AiExecution หรือ playground อ้างอิง อายุ 7 วันเป็น absolute expiry ไม่เห็น sliding refresh ใน flow นี้

## Request/Response examples

ตัวอย่างเชิงรูปแบบเท่านั้น `<...>` ไม่ใช่ค่าใช้งานจริง:

```http
GET /api/auth/google
→ 302 Location: <Google authorization URL with state/nonce/challenge>
→ Set-Cookie: chatto_google_flow=<random>; HttpOnly; SameSite=Lax; Path=/

GET /api/auth/google/callback?state=<state>&code=<authorization-code>
Cookie: chatto_google_flow=<browser-token>
→ 302 Location: <WEB_URL>/onboarding
→ Set-Cookie: chatto_session=<opaque-token>; HttpOnly; SameSite=Lax; Path=/

GET /api/auth/profile
Cookie: chatto_session=<opaque-token>
→ 200 {"user":{"id":"<user-uuid>","name":"<name>","email":"<email>","globalRole":"merchant_user","status":"ACTIVE"}}
```

Google picture ถูกเก็บใน User แต่ `publicUserSelect` (`auth-session.service.ts:7–9`) ไม่ส่ง `googlePictureUrl` หรือ `avatarUrl`; จึงอย่าสรุปว่า Navbar แสดง Google avatar ได้แล้ว

## Diagrams

```mermaid
sequenceDiagram
  actor U as User
  participant W as Next web
  participant A as AuthController
  participant G as GoogleAuthService
  participant D as PostgreSQL
  participant P as Google
  U->>W: submit GET /api/auth/google
  W->>A: rewrite /auth/google
  A->>G: start()
  G->>D: create hashed-state/browser-bound attempt
  A-->>U: flow cookie + redirect
  U->>P: consent with S256 challenge / nonce
  P-->>U: redirect code + state
  U->>W: callback with flow cookie
  W->>A: /auth/google/callback
  A->>G: complete(...)
  G->>D: find + consume attempt once
  G->>P: getToken(code, verifier)
  G->>P: verifyIdToken cert retrieval if cache miss
  G->>D: lookup/create/update User
  A->>D: create hashed AuthSession; expire previous
  A-->>U: session cookie + /onboarding
```

```mermaid
stateDiagram-v2
  [*] --> Anonymous
  Anonymous --> OAuthPending: start + attempt 10m
  OAuthPending --> Anonymous: cancel / expire / invalid state
  OAuthPending --> Authenticated: valid ID token + new session
  Authenticated --> Authenticated: profile ACTIVE and not expired
  Authenticated --> Anonymous: expiry / inactive user / logout
  Anonymous --> OAuthPending: login again
```

## Errors และขอบเขต Security

callback ใช้ fixed error query `google_cancelled/google_failed/account_exists`; start ใช้ `google_not_configured/google_failed` ไม่ใส่ provider body/token ลง URL callback ตั้ง no-store และ no-referrer Session profile 401 ไม่ใช่ redirect ของ API เอง ส่วน web helper เปลี่ยนเป็น login redirect

State ป้องกัน request ผิด flow, browser cookie ผูก browser, PKCE ผูก code กับ verifier, nonce ผูก ID token กับ attempt; ทั้งสี่มีหน้าที่ต่างกัน ต้องทดสอบ audience/issuer/signature ของ library และ proxy/cookie HTTPS จริงเพิ่มเติม ไม่มีหลักฐาน runtime ว่า OAuth config ถูกตั้งถูกต้องจาก static code เพียงอย่างเดียว

## สิ่งที่ควรเข้าใจและคำถามสัมภาษณ์ 10 ข้อ

1. **OAuth กับ OpenID Connect ต่างกันอย่างไร?** สิทธิ์เรียก resource เทียบกับ identity claims ใน ID token
2. **ปุ่มเรียก handler อะไร?** Native form submit; handler ฝั่ง server คือ googleStart
3. **ทำไมมี state และ nonce?** state ผูก OAuth callback; nonce ผูก ID token
4. **PKCE verifier เก็บที่ไหน?** GoogleOAuthAttempt ฝั่ง DB ไม่ส่งลง browser storage
5. **กัน callback race อย่างไร?** consume deleteMany count=1 ก่อน exchange
6. **ใช้ JWT เป็น session หรือไม่?** ไม่ใช้ ใช้ opaque random token + hashed DB lookup
7. **ใช้ email เป็น identity key หรือไม่?** Google sub/googleId เป็นหลัก email conflict ไม่ auto-link
8. **Logout ลบ session row หรือไม่?** expire row เพื่อรักษาการอ้างอิง audit
9. **ทำไม user มีหลายร้านยัง login ได้ครั้งเดียว?** Session ผูก User ไม่ผูก Merchant; permission ตรวจทีหลัง
10. **เก็บ Google photo แล้วแสดงได้ทันทีหรือไม่?** publicUserSelect ยังไม่คืน field ที่ Navbar ใช้

ดู [API Inventory](07-API-Endpoint-Inventory.md), [Database](08-Database-Architecture.md), [Security](10-Security-Review.md) ประกอบ

## Traceability record (รูปแบบเต็ม)

File: `apps/api/src/auth/google-auth.service.ts`  
Function: `GoogleAuthService.complete`  
Lines: `49–99`  
Responsibility: พิสูจน์ callback และสร้าง/อ่าน Google identity  
Called by: AuthController.googleCallback  
Calls: OAuth2Client.getToken/verifyIdToken, Prisma User/OAuthAttempt  
Input: state/browserToken/code/providerError  
Output: public selected User หรือ exception  
Database impact: consume OAuthAttempt; R/C/U User  
Next execution: AuthController.setSession แล้ว redirect /onboarding  

