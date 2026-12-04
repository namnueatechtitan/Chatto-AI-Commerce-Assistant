# End-to-End Execution Trace — Scenarios A–J

ทุก scenario ด้านล่างเป็น **เส้นทางที่อนุมานจาก control flow ของ source** ไม่ใช่ผล replay จริง ไม่สร้าง User/Merchant/Message ไม่เรียก provider ด้วย credentials จริง ดู traceability tables ใน [01](01-Google-OAuth-Authentication.md)–[06](06-Dashboard-Initialization.md) และ [inventory](07-API-Endpoint-Inventory.md) สำหรับ contract/errors

## Scenario A — ผู้ใช้ใหม่ Google Login ครั้งแรก

User เปิด `/` (`apps/web/app/page.tsx:3–8`) → link `/login` → `LoginPage` native GET form (`apps/web/app/login/page.tsx:126–137`) → browser `/api/auth/google` → Next `rewrites` (`next.config.mjs:8–15`) → `AuthController.googleStart` (`auth.controller.ts:34–45`) → `GoogleAuthService.start/client` (`google-auth.service.ts:16–47`) → delete expired/create GoogleOAuthAttempt → 302+flow cookie → Google consent → callback `/api/auth/google/callback` → `AuthController.googleCallback:47–64` → `complete:49–99` → validate state+browser+consume once → Google token exchange/ID-token signature,audience,claims,nonce → User googleId not found → email conflict check → User.create → `setSession:97–100` → `AuthSessionService.create:19–32` hash token/expire previous/cleanup/create → 302+session cookie → `/onboarding` → `getOnboardingStatus` → GET status → status no membership → two confirmations complete/store current/33% → overview link store

Database: C/D OAuthAttempt, C User/AuthSession, optional expire/cleanup sessions ไม่มี Merchant จนผู้ใช้บันทึกร้าน หาก email ซ้ำบัญชีอื่นหยุด account_exists ไม่ auto-link

## Scenario B — ผู้ใช้เดิมและมีร้าน

Google form/start/callback เหมือน A → `complete:77–83` พบ ACTIVE User ด้วย googleId → User.update verified email/picture → app session ใหม่ → `/onboarding` (callback ไม่เลือก Dashboard เอง) → `OnboardingController.status:26–32` → `OnboardingService.status:12–41` → `MerchantsService.findForUser:32–41` → อ่าน readiness ถ้าร้านเดียวเลือกอัตโนมัติ → `buildOnboardingProgress:12–25`

ถ้า complete: `apps/web/app/onboarding/page.tsx:9–29` redirect `/dashboard?merchantId=...`; ถ้ายังไม่ครบแสดง current step; ถ้าหลายร้านและไม่เลือกไป `/merchants` ต้องเลือก UUID ของร้านก่อน ไม่มี automatic “ร้านล่าสุดที่ใช้” ใน session

## Scenario C — Owner สร้างร้านเพิ่มเติม

User `/merchants/new` → server page `apps/web/app/merchants/new/page.tsx:6–14` ตรวจ getCurrentUser → `CreateMerchantForm` (`create-merchant-form.tsx:16–46`) → submit trim/required/pending → fetch POST `/api/merchants` body shopName → rewrite `/merchants` → `MerchantsController.create:112–118` → requireWebOrigin+sessions.profile+DTO → `MerchantsService.create:67–69` → transaction `createWithTransaction:84–97` → lookup/upsert Role Owner → Merchant.create nested MerchantUser → UUID จาก Prisma/slug randomUUID →201 `{merchant}` → router.replace `/merchants/{id}` +refresh → `MerchantPage:6–23` → getMyMerchant → GET scoped merchant → profile links information/select/create more

ข้อแตกต่างร้านแรก: POST `/api/onboarding/store` ใช้ requestId/user lock และบังคับยังไม่มี active membership, รับข้อมูลพื้นฐานครบ ไม่ใช่ API เดียวกัน

## Scenario D — ดำเนิน onboarding

overview → StoreInformationForm.save (`store-information-form.tsx:30–65`) → validation → POST onboarding/store พร้อม UUID requestId หรือ PATCH information พร้อม revision → controller session/Origin/DTO → `StoreInformationService.create:62–75` หรือ `update:76–101` → transaction ownership/idempotency/revision/optionalFAQ/store-profile log → response state saved → overview URL merchantId → server status recalculation → LINE step E/G → context page

context page `app/onboarding/[step]/page.tsx:32–35` → getMerchantAiSettings GET → Owner read/defaults (ยังไม่ insert) → `AiContextSettingsPage.submit:49–75` → `aiContextPayload` (`apps/web/lib/ai-context-settings.ts:36–46`) → saveMerchantAiSettings PATCH ai-settings → settings guard raw key/Origin/session → settings.update lock+Owner+scoped rules → AiSetting upsert/rules changes/policy trigger → returned settings → setSettings → router.push activation+refresh

**ข้อจำกัดยืนยันจาก source**: `settingsForForm:30–33` ตัด policyRevision ออก และ aiContextPayload ไม่เติมกลับ ทำให้ onboarding context ไม่ส่ง optimistic version แม้ backend รองรับ optional policyRevision; concurrent stale saves อาจเขียนทับกัน ดู Security

## Scenario E — เชื่อม LINE OA สำเร็จ (credentials stage)

Owner เปิด `/onboarding/line?merchantId=...` → SetupStatusPage gate → LineConnectionSetup → LineConnectionForm.load → readLineConfiguration GET → MerchantLineGuard session/member → MerchantLineService.read → current/history metadata → form input+save → `submit:144–195` → configureLine PUT expectedRevision → Owner auth/DTO → service.configure:152–198 → lock/revision/identity/duplicate checks → encrypt AES-GCM/AAD → Channel CONFIGURED →200 safeMetadata → form clear confirmed secret draft → changeLine POST `/:channelId/verify` → service.verify:199–245 → decrypt+provider.verify → token client_id match + secret grant + bot/info → transaction reauthorize/revision/claim indexes → WEBHOOK_PENDING + credentialsVerifiedAt/botUserId/claim/profile/revision →201 metadata → UI สร้างและ copy URL → ต้องทำ G เพื่อ CONNECTED

ชื่อ scenario ว่าเชื่อมสำเร็จไม่ได้แปลว่า credential stage อย่างเดียว complete ต้องอ่านคู่ G การแสดง URL ไม่ถือ webhook proof

## Scenario F — LINE credentials ไม่ถูกต้อง

input ผิดรูปแบบ → frontend errors ไม่ส่ง หรือ backend DTO400 หากข้าม form; รูปแบบถูกแต่ LINE ปฏิเสธ → configure อาจบันทึกแล้ว → verify provider.request (`line-provider.adapter.ts:73–125`) → InvalidLineCredentials → MerchantLineService.verify reauthorize/current revision → Channel ERROR/isConnectedfalse/clear proof/revision++ → HTTP400 → form failure message/refresh persisted state ไม่แสดง Connected

network timeout/429/provider5xx →503 dependency unavailable, **ไม่ใช่ credential invalid** และไม่ทำ ERROR write แบบ invalid-credential branch; ถ้า revision เปลี่ยนระหว่าง provider call →409 แทนเอาผลเก่ามาเขียนทับ ต้องทดสอบ race จริงเพิ่มเติม

## Scenario G — Signed empty webhook verification

Owner paste generated URL ใน LINE Console → Verify → provider POST `/webhooks/line/{internal-channel-uuid}` rawJSON destination/events[]+signature → gateway → `LineWebhooksController.receive:43–49` ParseUUID → `LineWebhooksService.receive/receiveVerified:40–71` → `LineChannelRuntimeService.authenticate:39–49` → ready canonical platform/channel/proofs/unique claim → decrypt channelSecret/AAD → `LineSignatureService.verifySignature:6–20` raw HMAC/timingSafeEqual → parse events/destination → runtime.accept:65–74 → merchant-line lock/row lock/revision recheck → Channel CONNECTED, webhookVerifiedAt,revision++ → no ingest for empty array →200 counts0 → form poll5s sees proof → router.refresh → overview line completed/context current

No browser session required for webhook เพราะ authentication เป็น provider HMAC; merchant มาจาก trusted channel row ไม่มี payload tenant override หาก signature/destination ไม่ผ่านไม่มี proof update

## Scenario H — ตั้งค่าครบและ Dashboard

ActivationPage (`activation-page.tsx:34–88`) → useMerchantActivation.refresh → readActivation GET readiness → activation guard/session → service.readiness RepeatableRead → loadActivationReadiness DB-only checks → form checks/confirmed → useMerchantActivation.change(true,{refreshAfter:false}) → POST activation{} → guard Origin/empty body → service.activate:42–55 lock+Owner/recheck → enabled+monotonic epoch+actor+audit log transaction →200 success → router.replace dashboard activation=success → layout getCurrentUser then getMyMerchants → providers/shell → profile/readiness/inbox/issues parallel → first-room history/detail → UI success/status/data

ไม่มี Merchant completion timestamp หรือ Merchant status update ไม่มี inference API called ระหว่าง completion/readiness/init; provider profile refresh อาจเกิดเมื่อ cache due

## Scenario I — หลายร้านและ Switch Merchant

User เลือกร้านใน selector (`merchant-owner-dashboard.tsx:35`) → `DashboardShell.selectMerchant:55–62` ตรวจ id ใน memberships → replace merchantId query และล้าง room/filter params → transition แสดงกำลังเปลี่ยนร้าน/suspend children display → dashboardMembership resolves active membership (`apps/web/lib/dashboard-model.ts:9–14`) → MerchantContext selected ใหม่ → reset search/requestedRoom → keyed ConversationInbox ใหม่ → keys รวม user+merchant(+room) → feature APIs ส่ง UUID ใหม่ → backend session+membership/scoped resources → data ใหม่แสดง response เก่าต้องไม่ถูกผสม

ไม่มี request เปลี่ยน merchant บน session table ไม่มี cookie activeMerchant ใน code นี้ client selection ไม่สร้าง authorization

## Scenario J — พยายามใช้ Merchant ที่ไม่มีสิทธิ์

แก้ query URL merchantId เป็นของคนอื่น → DashboardShell dashboardMembership ไม่พบ → invalidSelection เตือน/feature queriesไม่มีselected; หากยิง API เอง → session อาจ valid แต่ service ตรวจ membership

ตัวอย่าง GET `/api/merchants/{other-id}` → MerchantsController.detail → `findForMember:57–65` composite merchantId_userId →404; GET onboarding/status explicitother → status:14–17 →404; GET information/LINE → StoreInformation.authorize scoped membership→404; GET conversations/history/detail → permission/member check+room tenant scope→404/403 ตามว่ามี membership แต่ไม่มี permission หรือ resource ไม่มีอยู่ tenant นี้

Scenario นี้ **มี implementation ป้องกัน** ไม่ใช่ Not Implemented แต่ยังไม่ได้ dynamic IDOR test ด้วยหลายบัญชีในงานนี้ ไม่มีผลทดสอบที่รับรองทุก endpoint ของ repository นอก scope

## Complete journey diagram

```mermaid
flowchart TD
  H[Home link] --> L[Login native Google form]
  L --> O[OAuth state browser cookie PKCE nonce]
  O --> I[Validated Google identity]
  I --> S[Opaque app session]
  S --> M{Membership selection}
  M -->|none| C[First store POST with requestId]
  M -->|multiple| P[Choose merchant]
  M -->|one| R[Derived onboarding status]
  P --> R
  C --> R
  R --> B[Required store fields]
  B --> Q[Configure encrypted LINE credentials]
  Q --> V[Provider validates token secret bot identity]
  V --> W[WEBHOOK_PENDING]
  W --> X[Signed webhook plus matching destination]
  X --> N[CONNECTED proof]
  N --> A[Persist AI settings and rules]
  A --> F[Readiness review and explicit activation]
  F --> D[Dashboard SSR and scoped client queries]
  R -->|already complete| D
  D --> T[Switch merchant through URL context]
  T --> D
```

## Not Implemented / partial ตาม scope

ไม่มี completion API/table, last-active-merchant session storage, automatic LINE Console Use Webhook toggle, Google userinfo fetch หรือ order/sales initialization API ฟีเจอร์เหล่านี้ไม่ใช่ขั้นตอนที่ trace ขาดแต่เป็นสิ่งที่ไม่ปรากฏใน implementation ส่วน local AI inference อยู่ใน repository แต่ไม่ใช่ request ที่เริ่มจากการเปิด Dashboard หรือ signed empty verify
