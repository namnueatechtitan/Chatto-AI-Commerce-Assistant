# API Endpoint Inventory

นับ **44 method+path templates**: Nest API 34 และ external URL 10 (Google 4 รวม JWK alternative, LINE 6) POST management/:action นับ route template เดียวพร้อม 8 action variants ไม่ใช่ 8 controllers แยก ไม่ใช่จำนวน endpoint ทั้ง repository และไม่ใช่จำนวน request จริงที่ runtime จะยิง

ขอบเขตคือ Google→merchant/onboarding→LINE proof→Dashboard พร้อม API ทางเลือกใน module เดียวกัน/การกดต่อที่เกี่ยวข้อง ไม่รวม LINE Login อีก flow, catalog/staff administration, health/docs, internal AI callbacks/playground ที่ไม่ได้เริ่มจาก onboarding proof หรือ root Dashboard initial load รายงานจึงไม่อ้างว่าได้ audit business logic ภายใน endpoint เหล่านั้นทั้งหมด

สำหรับ internal routes หมายเลข 1–32 browser เติม `/api` นำหน้า แต่ Next SSR ส่งตรง backend โดยไม่เติม; หมายเลข33–34 เป็น public webhook path โดย gateway ไม่ใช่ Next rewrite ตัวแปร `:merchantId/:channelId/:conversationId` เป็น UUID ภายใน กรณี channel secret/token ใช้ placeholders เท่านั้น

## 1. Routing, caller และ implementation

| # | Phase | Method | Backend route / external URL | Frontend/upstream caller | Controller → Service | Source / lines |
|---|---|---|---|---|---|---|
| 1 | 1 | GET | `/auth/google` | Login native form | AuthController.googleStart → GoogleAuthService.start | `apps/api/src/auth/auth.controller.ts:34–45` |
| 2 | 1 | GET | `/auth/google/callback` | Google browser redirect | AuthController.googleCallback → GoogleAuthService.complete + sessions.create | `apps/api/src/auth/auth.controller.ts:47–64` |
| 3 | 1,6 | GET | `/auth/profile` | getCurrentUser SSR | AuthController.profile → sessions.profile | `apps/api/src/auth/auth.controller.ts:18–23` |
| 4 | 1 | POST | `/auth/logout` | LogoutButton | AuthController.logout → sessions.revoke | `apps/api/src/auth/auth.controller.ts:25–32` |
| 5 | 2,6 | GET | `/merchants` | getMyMerchants / DashboardShell | MerchantsController.list → findForUser | `apps/api/src/modules/merchants.module.ts:105–110` |
| 6 | 2 | POST | `/merchants` | CreateMerchantForm submit | MerchantsController.create → create/createWithTransaction | `apps/api/src/modules/merchants.module.ts:112–118` |
| 7 | 2 | GET | `/merchants/:merchantId` | getMyMerchant / MerchantPage | MerchantsController.detail → findForMember/findOwners | `apps/api/src/modules/merchants.module.ts:120–125` |
| 8 | 3 | GET | `/onboarding/status` | getOnboardingStatus SSR | OnboardingController.status → OnboardingService.status | `apps/api/src/modules/onboarding/onboarding.controller.ts:26–32` |
| 9 | 3 | POST | `/onboarding/store` | StoreInformationForm.save first store | OnboardingController.createStore → StoreInformationService.create | `apps/api/src/modules/onboarding/onboarding.controller.ts:34–41` |
| 10 | 3 | GET | `/merchants/:merchantId/information` | getStoreInformation SSR | StoreInformationController.read → information.read | `apps/api/src/modules/store-information/store-information.controller.ts:12–16` |
| 11 | 3 | PATCH | `/merchants/:merchantId/information` | StoreInformationForm.save existing / store edit | StoreInformationController.update → information.update | `apps/api/src/modules/store-information/store-information.controller.ts:17–22` |
| 12 | 3 extension | GET | `/merchants/:merchantId/information/opening-status` | store management, not initial onboarding/root Dashboard | StoreInformationController.status → information.status | `apps/api/src/modules/store-information/store-information.controller.ts:10–11` |
| 13 | 4 | GET | `/merchants/:merchantId/line-channel` | LineConnectionForm.load/poll | MerchantLineController.read → line.read | `apps/api/src/modules/merchant-line/merchant-line.controller.ts:13–16` |
| 14 | 4,6 | GET | `/merchants/:merchantId/line-channel/profile` | useStoreProfile → readLineStoreProfile | MerchantLineController.profile → line.profile | `apps/api/src/modules/merchant-line/merchant-line.controller.ts:9–12` |
| 15 | 4 | PUT | `/merchants/:merchantId/line-channel` | configureLine from form submit | MerchantLineController.configure → line.configure | `apps/api/src/modules/merchant-line/merchant-line.controller.ts:17–20` |
| 16 | 4 | POST | `/merchants/:merchantId/line-channel/:channelId/verify` | changeLine verify (auto after configure) | MerchantLineController.verify → line.verify/provider.verify | `apps/api/src/modules/merchant-line/merchant-line.controller.ts:21–25` |
| 17 | 4 | POST | `/merchants/:merchantId/line-channel/:channelId/disconnect` | changeLine disconnect explicit confirmation | MerchantLineController.disconnect → line.disconnect | `apps/api/src/modules/merchant-line/merchant-line.controller.ts:26–30` |
| 18 | 3 | GET | `/merchants/:merchantId/ai-settings` | getMerchantAiSettings SSR | MerchantAiSettingsController.read → settings.read/getSettingsForMerchant | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts:12–15` |
| 19 | 3 | PATCH | `/merchants/:merchantId/ai-settings` | saveMerchantAiSettings submit | MerchantAiSettingsController.update → settings.update | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts:22–25` |
| 20 | 3 extension | GET | `/merchants/:merchantId/ai-settings/faqs` | secondary API; not onboarding form | MerchantAiSettingsController.faqs → settings.faqs | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts:16–17` |
| 21 | 3 extension | PATCH | `/merchants/:merchantId/ai-settings/faqs` | secondary API; not onboarding form | MerchantAiSettingsController.updateFaqs → settings.updateFaqs | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts:18–19` |
| 22 | 3 extension | GET | `/merchants/:merchantId/ai-settings/support` | AI settings supporting data, not root Dashboard | MerchantAiSettingsController.support → settings.support | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts:20–21` |
| 23 | 5,6 | GET | `/merchants/:merchantId/activation/readiness` | readActivation (activation hook/shared dashboard hook) | MerchantActivationController.read → activation.readiness/loadActivationReadiness | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts:9–12` |
| 24 | 5 | POST | `/merchants/:merchantId/activation` | activateMerchant via ActivationPage | MerchantActivationController.activate → activation.activate | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts:13–16` |
| 25 | 5 | DELETE | `/merchants/:merchantId/activation` | pauseMerchant from AI settings controls | MerchantActivationController.deactivate → activation.deactivate | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts:17–20` |
| 26 | 6 | GET | `/conversations` | getInbox via useConversationInbox | ConversationsController.list → conversations.list | `apps/api/src/modules/conversations/conversations.controller.ts:34–45` |
| 27 | 6 | GET | `/conversations/:conversationId/messages` | getInboxHistory via useConversationHistory | ConversationsController.history → conversations.history | `apps/api/src/modules/conversations/conversations.controller.ts:47–57` |
| 28 | 6 legacy | GET | `/conversations/messages/latest` | getLatestMessages legacy API client; not default root Dashboard | ConversationsController.latest → findLatestMessages | `apps/api/src/modules/conversations/conversations.controller.ts:59–78` |
| 29 | 6 other page | GET | `/conversations/management/stats` | getConversationStats/useConversationStats (All Chat) | ConversationManagementController.stats → service.stats | `apps/api/src/modules/conversations/conversation-management.controller.ts:35–38` |
| 30 | 6 | GET | `/conversations/management/issues` | getCustomerIssues/useCustomerIssues | ConversationManagementController.issues → service.issues | `apps/api/src/modules/conversations/conversation-management.controller.ts:39–46` |
| 31 | 6 | GET | `/conversations/management/:conversationId` | getConversationDetail/useManagedConversation | ConversationManagementController.detail → service.detail | `apps/api/src/modules/conversations/conversation-management.controller.ts:47–50` |
| 32 | 6 interaction | POST | `/conversations/management/:conversationId/:action` | changeConversation after user action | ConversationManagementController.change → selected service method | `apps/api/src/modules/conversations/conversation-management.controller.ts:51–72` |
| 33 | 4 | POST | `/webhooks/line/:channelId` | LINE Console/provider (not web fetch) | LineWebhooksController.receive → receive/receiveVerified/runtime.authenticate/accept | `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts:43–49` |
| 34 | 4 legacy | POST | `/webhooks/line` | legacy provider path; disabled | LineWebhooksController.handleLineWebhook → handleWebhook | `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts:28–41` |
| 35 | 1 external | GET | `https://accounts.google.com/o/oauth2/v2/auth` | browser redirect via generateAuthUrl | GoogleAuthService.start → OAuth2Client.generateAuthUrl | `apps/api/src/auth/google-auth.service.ts:41–45` |
| 36 | 1 external | POST | `https://oauth2.googleapis.com/token` | backend OAuth2Client.getToken | GoogleAuthService.complete → dependency getTokenAsync | `apps/api/src/auth/google-auth.service.ts:67` |
| 37 | 1 external | GET | `https://www.googleapis.com/oauth2/v1/certs` | backend verifyIdToken in Node PEM mode | OAuth2Client.getFederatedSignonCertsAsync | `dependency oauth2client.js:577–605` |
| 38 | 1 alternative external | GET | `https://www.googleapis.com/oauth2/v3/certs` | library JWK branch when hasBrowserCrypto true | OAuth2Client.getFederatedSignonCertsAsync | `dependency oauth2client.js:577–605` |
| 39 | 4 external | POST | `https://api.line.me/v2/oauth/verify` | backend line.verify | LineProviderAdapter.verify → request | `apps/api/src/modules/merchant-line/line-provider.adapter.ts:103–125` |
| 40 | 4 external | POST | `https://api.line.me/oauth2/v3/token` | backend line.verify | LineProviderAdapter.verify → request | `apps/api/src/modules/merchant-line/line-provider.adapter.ts:103–125` |
| 41 | 4,6 external | GET | `https://api.line.me/v2/bot/info` | backend verify / conditional OA profile GET | LineProviderAdapter.verify/botProfile | `apps/api/src/modules/merchant-line/line-provider.adapter.ts:15–34,103–125` |
| 42 | 6 conditional external | GET | `https://api.line.me/v2/bot/profile/:userId` | background LineCustomerProfileService.refresh | LineProviderAdapter.customerProfile | `apps/api/src/modules/merchant-line/line-provider.adapter.ts:35–72` |
| 43 | post-verification extension | POST | `https://api.line.me/v2/bot/message/reply` | backend webhook response; not empty probe/dashboard init | LineProviderAdapter.reply | `apps/api/src/modules/merchant-line/line-provider.adapter.ts:126–139` |
| 44 | dashboard interaction extension | POST | `https://api.line.me/v2/bot/message/push` | backend manual send after user action | LineProviderAdapter.push | `apps/api/src/modules/merchant-line/line-provider.adapter.ts:140–156` |

## 2. Authentication, authorization, contract และ DB

R=Read, C=Create, U=Update, D=Delete; response เป็นโครงสร้างย่อ ไม่ใช่ live fixture Error lists เป็น domain/validation ที่เห็น ไม่ใช่สัญญาว่า infrastructure จะไม่มี 5xx อื่น

| # | Authentication | Authorization | Request payload/query | Response | Database operations | Errors |
|---|---|---|---|---|---|---|
| 1 | ไม่มี; flow starts | ไม่มี tenant | — | 302 authorization URL + flow cookie | C/D GoogleOAuthAttempt | redirect fixed error |
| 2 | state+browser cookie+PKCE+ID token | User googleId/email conflict | state/code/error query | 302 /onboarding + session cookie | D attempt; R/C/U User; C/U/D AuthSession; R AiExecution/AiPlaygroundSession reference filters before cleanup | 302 login error |
| 3 | session cookie | User ACTIVE | cookie | 200 {user} | R AuthSession/User | 401 |
| 4 | cookie if present; Origin required | current session only | — | 201 {message}; clear cookie | U AuthSession expiry | 403; idempotent missing cookie |
| 5 | session | active user membership | — | 200 {memberships} | R MerchantUser/Merchant/Role/permission config | 401/503 on failure |
| 6 | session+Origin | signed-in user may add store | {shopName} | 201 {merchant} | R/C Role; C Merchant/MerchantUser | 400/401/403; DB failure |
| 7 | session | active membership composite key | path UUID | 200 {merchant,role,owners} | R membership/role/merchant/users | 400/401/404 |
| 8 | session | selected merchant in memberships | optional merchantId query | 200 {user,memberships,merchant,role,steps,complete,...} | R membership+readiness models | 400/401/404 |
| 9 | session+Origin | first store / requestId-owned retry | CreateOnboardingStoreDto incl requestId | 201 {merchant,faqs,canEdit} | C merchant/member; optional FAQ | 400/401/403/409 |
| 10 | session | member | path UUID | 200 {merchant,faqs,canEdit} | R Merchant/KnowledgeBaseDocument | 400/401/404 |
| 11 | session+Origin | Owner, ACTIVE/TRIAL | base fields+revision; optional schedule/timeZone/publicContacts/faqs | 200 refreshed store info | U Merchant; FAQ C/U/archive; profile knowledge upsert; C log | 400/401/403/404/409 |
| 12 | session | member | path UUID | 200 openingStatus result | R Merchant schedule/timeZone | 400/401/404 |
| 13 | MerchantLineGuard/session | member (read) | path UUID | 200 {current,history} safe metadata | R Channel/Platform | 400/401/403/404/503 |
| 14 | MerchantLineGuard/session | member; reauthorize cache refresh | path UUID | 200 scoped profile with nullable data | R/U Channel cache/lease; optional provider bot/info | 400/401/403/404/503 |
| 15 | session+Origin guard | Owner ACTIVE/TRIAL | externalChannelId/secret/token optional + expectedRevision | 200 safe metadata CONFIGURED or noop | C/U encrypted Channel/revision/proofs | 400/401/403/404/409/503 |
| 16 | session+Origin guard | Owner/channel scoped | {expectedRevision} | 201 metadata WEBHOOK_PENDING; invalid may ERROR | U Channel claim/proof/revision/profile | 400/401/403/404/409/503 |
| 17 | session+Origin guard | Owner/channel scoped | {expectedRevision} | 201 disconnected metadata | U Channel clear secrets/proofs/claims/profile | 400/401/403/404/409/503 |
| 18 | settings guard/session | Owner-only read | path UUID | 200 settings + configured/policyRevision/canEdit | R AiSetting/rules/Merchant | 400/401/403/404/503 |
| 19 | session+Origin/raw allowlist | Owner ACTIVE/TRIAL | UpdateMerchantAiSettingsDto | 200 persisted settings + revision | upsert AiSetting; scoped C/U/D rules; policy revision triggers | 400/401/403/404/409/503 |
| 20 | settings guard/session | Owner | path UUID | 200 FAQ state + knowledge revision | R KnowledgeBaseDocument/revision | 400/401/403/404/503 |
| 21 | session+Origin/raw allowlist | Owner ACTIVE/TRIAL | {knowledgeRevision,faqs} | 200 refreshed FAQ state | C/U/archive docs; merchant info/revision; knowledge triggers | 400/401/403/404/409/503 |
| 22 | settings guard/session | Owner | path UUID | 200 availability/counts/capabilities | R readiness/support counts | 400/401/403/404/503 |
| 23 | activation guard/session | member read | path UUID; no query | 200 readiness/checks/aiEnabled | R readiness models; no provider call | 400/401/404/503 |
| 24 | session+Origin/empty object | Owner ACTIVE/TRIAL | {} only | 200 success/aiEnabled/activatedAt/alreadyEnabled | U AiSetting + C AiActionLog (unless noop) | 400/401/403/404/409/503 |
| 25 | session+Origin/empty object | Owner ACTIVE/TRIAL | {} only | 200 success/aiEnabled false | U AiSetting/C log unless noop | 400/401/403/404/409/503 |
| 26 | session | chat.manage canonical membership | merchantId/search/filter/channelId/cursor/limit query | 200 items/nextCursor | R room/customer/message/prefs; schedule customer cache | 400/401/403/404 |
| 27 | session | chat.manage; tenant room | merchantId/cursor/limit query + room UUID | 200 items/customer/status/cursor | R Message/thread; schedule customer cache | 400/401/403/404 |
| 28 | session | merchant scoped membership | merchantId/channelId/limit query | 200 latest stored text messages | R messages/customer/channel | 400/401/403/404 |
| 29 | call helper/session | member + active role + chat permission | merchantId query | 200 {merchantId,total,unread} | R conversations/messages/preferences | 400/401/403/404/503 |
| 30 | call helper/session | member/chat permission; tenant joins | merchantId/status/page/pageSize | 200 counts/items/pagination | R tickets/canonical room/customer/assignee | 400/401/403/404/503 |
| 31 | call helper/session | member/chat permission + scoped room/issue | merchantId/optional issueId query | 200 detail/permissions/notes/issue | R preferences/notes/ticket/member/customer | 400/401/403/404/503 |
| 32 | session+Origin via call | member/write + action-specific control/Owner rules | see action matrix below + merchantId query | 201 action-specific success/detail/result | action-specific U room/ticket/prefs; C note/message/audit/assignment | 400/401/403/404/409/503 |
| 33 | HMAC raw body; no browser session | trusted channel UUID+proofs+destination | raw JSON destination/events + x-line-signature | 200 ok/event counts | U Channel proof; events may C webhook/customer/conversation/message | 400/401/404/503 |
| 34 | not usable | service rejects legacy path | legacy JSON/signature | 503 (not successful 200) | none | 503 fail-closed |
| 35 | Google consent/browser | Google account + client redirect registration | client_id/redirect_uri/scope/state/nonce/S256 challenge | redirect code/state or error | no direct Chatto DB | provider consent/config errors |
| 36 | OAuth client secret + code/verifier | registered client+redirect | form grant authorization_code/code/verifier/client/redirect | tokens incl id_token; not exposed as app session | no direct DB; subsequent User/session | provider code/PKCE/client error |
| 37 | public signing certificates | JWT issuer/audience/signature/expiry validation | none | PEM signing cert map/cache | none | network/cert/token verification error |
| 38 | public signing keys | same as PEM branch | none | JWK set; alternative, not extra mandatory request | none | network/verification error |
| 39 | form access_token | client_id must match externalChannelId; expiry>0 | form {access_token} | client_id/expires_in | none directly | invalid400; unavailable503 |
| 40 | client_id+client_secret | prove channel secret | form client_credentials/id/secret | ephemeral access_token/Bearer; discarded | none directly | invalid400; unavailable503 |
| 41 | Bearer channel access token | identity/profile validation | Authorization header | userId/displayName/basicId/pictureUrl | caller persists Channel profile/proofs | invalid400; unavailable503/cache fallback |
| 42 | Bearer tenant channel token | userId shape+response identity+tenant lease fence | userId path/header | displayName/userId/pictureUrl | caller updates Customer profile cache/lease | LineProfileUnavailable; backoff preserve cache |
| 43 | Bearer token; LINE_REPLY_ENABLED | reply token + trusted channel execution | JSON replyToken/messages text<=5000 | delivered/rejected/unknown outcome | adapter none; caller records outcome | rejected/unknown; unavailable flag |
| 44 | Bearer + X-Line-Retry-Key; reply flag | trusted tenant/customer + controlled room | JSON to/messages | delivered; retry duplicate accepted handling | adapter none; send caller records outcome | rejected/unknown/disabled |

## 3. Management action matrix (route #32)

| action | input body | Service | Main impact / extra restriction |
|---|---|---|---|
| takeover | expectedRevision, optional issueId | takeover | control revision / acquire HUMAN control and assignment; ticket if relevant |
| return-to-ai | expectedRevision | returnToAi | readiness/AI availability/unresolved issue/block checks before AI control |
| assign | memberId | assign | Owner-only assignment within merchant |
| resolve | issueId | resolve | scoped issue and current human-control permissions |
| note | content<=4000,requestId UUID | note | create scoped internal note; not LINE message |
| send | content<=5000,requestId UUID | send | HUMAN_ACTIVE and current assigned member; LINE proof/flag; provider push |
| read | messageId UUID | markRead | scoped preference lastReadAt from message anchor |
| favorite | favorite boolean | favorite | per-member scoped preference |

Source: `apps/api/src/modules/conversations/conversation-management.controller.ts:51–72`; service methods `conversation-management.service.ts:100–290`. สิ่งเหล่านี้ไม่เกิดจาก root Dashboard initial load; inventory บันทึก contract และขอบเขต ไม่ใช่รายงานทดสอบ handover/send สด

## 4. Dependency-level Google endpoint evidence

ไม่มี node_modules บน host จึงอ่านไฟล์ dependency ใน API container ผ่าน stdin แบบไม่เรียก network/ไม่เขียนไฟล์: google-auth-library **11.1.0**, สอดคล้อง `pnpm-lock.yaml:1315` ไฟล์ `node_modules/.pnpm/google-auth-library@11.1.0/node_modules/google-auth-library/build/src/auth/oauth2client.js` (ภายใน container prefix /workspace)

- constants:88–92 ระบุ authorization/token/PEM/JWK URLs
- getTokenAsync:180–205 ใช้ POST URLSearchParams พร้อม code_verifier/client auth
- getFederatedSignonCertsAsync:577–605 เลือก PEM/JWK ตาม hasBrowserCrypto และ cache hit ไม่ยิง network
- tokeninfo/revoke constants มีอยู่ใน library แต่ Chatto complete ไม่เรียก getTokenInfo/revoke จึง **ไม่นับเป็น endpoint ของ flow** เช่นเดียวกับ Google userinfo ที่ไม่ได้เรียก

## 5. Guard/helper chain ที่ใช้ร่วม

Session `auth-session.service.ts:34–44`; cookie/Origin `auth-http.ts:19–31`; LINE guard `merchant-line.guard.ts:11–23`; settings guard `merchant-ai-settings.guard.ts:13–32`; activation guard `merchant-activation.guard.ts:9–22`; permission `merchant-permissions.ts:52–77`; management call wrapper `conversation-management.controller.ts:11–22`; HMAC runtime `line-channel-runtime.service.ts:19–74` ทั้งหมดอยู่ใต้ `apps/api/src/` ตาม feature folders ในรายงาน Phase

## 6. HTTP status ที่ต้องไม่เหมารวม

Nest POST ที่ไม่มี @HttpCode ใช้201: merchants/onboarding store/logout/LINE verify/disconnect/management actions ส่วน activation POST กำหนด200, webhook POST กำหนด200 และ PUT/PATCH/GET ปกติ200 จึงอย่าให้ตัวอย่างทั้งหมดเป็น200โดยไม่มีหลักฐาน legacy webhook แม้ decorator200แต่ service throw503 เสมอ

