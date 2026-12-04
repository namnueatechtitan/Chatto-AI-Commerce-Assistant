# Phase 4 — LINE OA Credentials และ Webhook Proof

## ภาพรวมและเหตุผล

มีหลักฐานสองระดับที่แยกกันชัดเจน: **credentials ถูกต้องกับ LINE** และ **LINE request ที่ลงลายเซ็นมาถึง webhook ของ channel นี้ได้จริง** การกดบันทึกหรือ verify credentials ไม่ทำให้ CONNECTED ทันที รายงานนี้ไม่กรอก credentials ไม่ยิง webhook และไม่ส่งข้อความจริง

## Frontend, state และเส้นทาง

`apps/web/app/onboarding/[step]/page.tsx:27–30` สร้าง LineConnectionSetup พร้อม merchantId, Owner canEdit, webhook prefix จาก server env LINE_PUBLIC_WEBHOOK_URL → `apps/web/components/onboarding/line-connection-setup.tsx:8–27` → LineConnectionForm keyed by merchant

`line-connection-form.tsx:26–85` ใช้ values ของ channelId/channelSecret/channelAccessToken, visible/errors/message/configuration/loaded/loadFailed/busy/verifying/blocked; mutation ref กันซ้ำ, generation กับ AbortController กัน response เก่าทับสถานะปัจจุบัน Read โหลดเฉพาะ metadata ไม่เติม secret เดิมลง input Default password hidden, autocomplete off และ visibility toggle แยก field (`214–255`)

`submit:144–195` ตรวจ numeric channel ID, secret 32 hexadecimal characters, token printable ASCII 16–4096; หากเคยบันทึก credential แล้ว field ที่ละไว้หมายถึง reuse ของเดิม ไม่ใช่ส่ง null/empty เพื่อ clear form ส่ง expectedRevision ปัจจุบัน/ประวัติ/0 ไป PUT แล้ว auto POST verify เว้นกรณี noop ที่พร้อมอยู่แล้ว Secret draft ล้างหลังยืนยัน storage สำเร็จ ถ้า save สำเร็จแต่ verify ล้มเหลวต้องไม่สรุปว่าไม่ได้บันทึก

401/403/404 บล็อก form ล้าง credentials/configuration; 401 ไป login การ poll WEBHOOK_PENDING ทุก 5s เมื่อหน้า visible/focus และเมื่อ connected เรียก router.refresh (`87–118`) แยกจาก status overview refresh

## Source traceability

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | Database impact / Next execution |
|---|---|---|---|---|---|
| `apps/web/lib/merchant-line-api.ts` | request/readLineConfiguration/configureLine/changeLine | 32–60 | form → same-origin API, UUID/no-store/timeout | merchantId/credentials/revision → safe metadata | API → state/polling |
| `apps/api/src/modules/merchant-line/merchant-line.guard.ts` | `canActivate` | 11–23 | all channel routes → session, UUID, Origin, StoreInformation.authorize | request → user/merchant | session/membership reads → controller |
| `apps/api/src/modules/merchant-line/merchant-line.controller.ts` | profile/read/configure/verify/disconnect | 5–30 | route → MerchantLineService | path+DTO → metadata/profile | service → JSON |
| `apps/api/src/modules/merchant-line/merchant-line.service.ts` | `read`, `configure` | 86–98,152–198 | controller → locks/ownership/revision/cipher | tenant/user/body → current/history หรือ channel metadata | R/C/U Channel → auto verify |
| ไฟล์เดียวกัน | `verify` | 199–245 | controller → provider.verify, ownership recheck, claim locks | channel UUID+expectedRevision → WEBHOOK_PENDING | R/U Channel/proofs/profile → show webhook URL |
| ไฟล์เดียวกัน | `disconnect` | 246–260 | controller → scoped revision/locks | tenant+channel+revision → disconnected metadata | clear ciphers/proofs/claims/profile; revision++ → setup |
| `apps/api/src/modules/merchant-line/line-provider.adapter.ts` | `verify`, `botProfile` | 103–125,15–34 | service → bounded fetch/request helper | three credentials → bot identity/profile | ไม่มี direct DB → service persists verified metadata |
| `apps/api/src/security/credential-cipher.service.ts` | encrypt/decrypt/reencrypt | 31–67 | channel service/runtime → AES-GCM | field+merchant+channel+plaintext/envelope → envelope/plaintext | ไม่มี direct DB → caller stores/uses |
| `apps/web/lib/line-webhook-url.ts` | publicLineWebhookUrl/channelWebhookUrl | 3–26 | server page/form → public HTTPS validation + append UUID | prefix + backend channel UUID → URL/null | ไม่มี → clipboard |
| `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts` | receive handler | 43–49 | POST `/webhooks/line/:channelId` → service.receive | rawBody/signature/channel UUID → result | service → HTTP 200 on valid probe |
| `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | receive/receiveVerified | 40–71 | controller → authenticate/parse/accept/ingest | raw bytes/signature → counts | U proof; optional event writes → response |
| `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts` | ready/authenticate/locked/accept | 19–74 | webhook → scoped channel/cipher/signature/locks | channel UUID/signed body/destination → trusted tenant context | R/U Channel proof+revision → event ingestion |
| `apps/api/src/modules/line-webhooks/line-signature.service.ts` | verifySignature | 6–20 | runtime.authenticate → HMAC/timingSafeEqual | raw bytes/secret/header → boolean | ไม่มี → accept or 401 |

## Credential validation และ storage

1. Channel ID เป็น numeric external identity (`externalChannelId`) ต่างจาก UUID row `Channel.id` และ Merchant.id
2. `LineProviderAdapter.verify` ต้องเปิด LINE_CREDENTIAL_VERIFICATION_ENABLED; POST `https://api.line.me/v2/oauth/verify` ด้วย form access_token เช็ก `client_id` เท่ากับ channel ID และ expires_in>0
3. POST `https://api.line.me/oauth2/v3/token` grant_type=client_credentials/client_id/client_secret พิสูจน์ secret; access token ชั่วคราวที่ตอบกลับถูกตรวจรูปแบบแล้วทิ้ง ไม่แทน token ที่ Owner บันทึก
4. GET `https://api.line.me/v2/bot/info` Bearer token ที่ให้มา อ่าน userId รูปแบบ U+32hex, displayName, basicId และ HTTPS profile picture จาก allowed LINE hosts
5. `MerchantLineService.verify` ทำ provider I/O นอก transaction แล้วเปิด transaction ใหม่ reauthorize และเทียบ revision ก่อน persist จึงไม่รับผล verify ของ credentials ที่ถูกเปลี่ยนระหว่างรอ
6. claim locks + partial unique indexes กัน verified OA external ID และ bot identity ถูก claim หลายร้าน; CONFIGURED ที่ยังไม่พิสูจน์ไม่จอง OA ของคนอื่น การเปลี่ยน external identity ขณะ active ต้อง disconnect ก่อน
7. success เป็น WEBHOOK_PENDING/isConnected=false, credentialsVerifiedAt, lineBotUserId,lineClaimedAt และ profile fields; revision++ InvalidCredentials → ERROR/false/clear proof/revision++; provider outage 503 ไม่เปลี่ยนเป็น credential invalid

`Channel.accessTokenEncrypted`, `channelSecretEncrypted` ใช้ AES-256-GCM random nonce 12 bytes/tag16, versioned envelope พร้อม keyId; keyring อ่านจาก env (ไม่แสดงค่า) AAD = JSON array `chatto-line,v1,keyId,merchantId,channelId,field` ทำให้ย้าย ciphertext ข้ามร้าน/channel/ชนิด field ไม่ผ่าน authentication กุญแจไม่เก็บร่วมใน DB response `safeMetadata:20–34` คืนเพียง hasCredentials/proofs/revision/status/identity/timestamps/issue ไม่คืน plaintext หรือ ciphertext

`Channel.refreshTokenEncrypted` และ webhookUrl มีใน schema แต่ไม่ใช่ field ที่ flow นี้ใช้เก็บ LINE secret หรือ authoritative public URL ชื่อ field ไม่เพียงพอจะสรุปพฤติกรรม

```ts
// line-signature.service.ts:8–10 — HMAC ใช้ raw body bytes
const expectedSignature = createHmac("sha256", channelSecret)
  .update(rawBody)
  .digest("base64");
```

## URL, copy และ signed webhook

Backend GET line-channel คืน `current.id` กับ metadata; **ไม่ได้คืน URL สำเร็จรูป** Frontend สร้าง URL จาก server-provided LINE_PUBLIC_WEBHOOK_URL ที่ผ่าน public HTTPS validation และลงท้าย `/webhooks/line` แล้วต่อ **Channel.id UUID** ผ่าน channelWebhookUrl ไม่ใช้ external numeric ID/merchantId เปิดให้ copy หลัง credentials proof พร้อม (`lineWebhookCopyable`) โดย `navigator.clipboard.writeText` (`form:197–205`)

Owner นำ URL ไป LINE Developers Console และกด Verify เป็นขั้นตอนภายนอกระบบ ไม่มี API ใน adapter ที่ไปกด Verify หรือตั้ง Use Webhook แทน Owner โค้ดไม่ได้อ่านสถานะ toggle Use Webhook จาก LINE หาก verify ผ่านจึงพิสูจน์ request route/secret/destination ในขณะนั้น ไม่รับรองว่า Use Webhook เปิดค้างอยู่, callback ในอนาคตจะสำเร็จ, AI model online หรือข้อความ outbound ส่งถึงลูกค้าแล้ว

`main.ts:12–16` เปิด rawBody:true Runtime.authenticate หา channel ที่ ready/proofs/claim ถูกต้องโดย UUID → decrypt channelSecret ด้วย AAD ของร้าน → signature strict canonical Base64 → HMAC-SHA256 raw bytes → timing-safe comparison ก่อน JSON parse จากนั้นตรวจ events array (<=100/shape valid), destination ตรง botUserId และ lock/revision recheck

`runtime.accept` เปลี่ยน WEBHOOK_PENDING → CONNECTED/isConnected=true/webhookVerifiedAt=now/revision++ **ก่อน loop events** จึงรองรับ signed empty `events:[]` ของ verification โดยไม่ต้องมี Message/Customer ให้สร้าง Connected เดิมไม่อัปเดตซ้ำโดยไม่จำเป็น Invalid signature/destination →401; malformed payload→400; unavailable/raw body/config→503 ตาม controller/service ไม่ใช้ payload merchantId เพื่อเลือก tenant

## Request/Response examples

```http
PUT /api/merchants/<merchant-uuid>/line-channel
Origin: <WEB_URL origin>
Content-Type: application/json

{"externalChannelId":"<numeric-id>","channelSecret":"<32-hex-secret>","channelAccessToken":"<redacted>","expectedRevision":0}
→ 200 <channel metadata: status CONFIGURED, revision, hasCredentials; no secrets>

POST /api/merchants/<merchant-uuid>/line-channel/<channel-uuid>/verify
{"expectedRevision":1}
→ 201 <channel metadata: WEBHOOK_PENDING, isConnected false, proof timestamps>

POST /webhooks/line/<channel-uuid>
x-line-signature: <valid-signature>

{"destination":"<verified-bot-user-id>","events":[]}
→ 200 {"ok":true,"receivedEvents":0,"processedEvents":0,"ignoredEvents":0,"duplicateEvents":0}
```

ตัวอย่าง placeholders ไม่ใช่ payload ที่ผ่าน validation/ลายเซ็นได้จริง Browser URL verify มี `/api` แต่ public webhook ใช้ gateway backend path `/webhooks/...`

## Sequence diagrams

```mermaid
sequenceDiagram
  actor O as Owner
  participant F as LineConnectionForm
  participant A as MerchantLineService
  participant D as PostgreSQL
  participant L as LINE API
  F->>A: GET channel metadata
  O->>F: credentials + save
  F->>A: PUT configure expectedRevision
  A->>D: authorize + lock + encrypt + CONFIGURED
  A-->>F: safe metadata
  F->>A: POST verify expectedRevision
  A->>L: POST /v2/oauth/verify
  A->>L: POST /oauth2/v3/token
  A->>L: GET /v2/bot/info
  A->>D: reauthorize/revision/claim + WEBHOOK_PENDING
  A-->>F: verified identity + metadata
  F-->>O: generate webhook URL with channel UUID
```

```mermaid
sequenceDiagram
  actor O as Owner at LINE Console
  participant L as LINE
  participant G as Gateway
  participant R as Runtime and WebhooksService
  participant D as PostgreSQL
  O->>L: paste URL and Verify
  L->>G: POST raw bytes + x-line-signature
  G->>R: preserve body and channel UUID
  R->>D: resolve eligible Channel and encrypted secret
  R->>R: decrypt + HMAC + timingSafeEqual
  R->>R: parse JSON + validate destination/events
  R->>D: lock + revision check + CONNECTED proof
  R-->>G: ok with zero-event counts
  G-->>L: HTTP 200
  L-->>O: verification result
  R-->>O: form polling observes CONNECTED
```

## Profile refresh และ API อื่นใน adapter

`MerchantLineService.profile:107–151` ส่ง cached OA displayName/picture/basicId ให้ Sidebar; TTL24h, lease60s, bot identity must match, backoff invalid1h/temporary5min ก่อน update reauthorize/revision check **GET profile อาจเขียน cache/lease**

`LineCustomerProfileService.schedule/refresh:19–79` ใช้ GET `/v2/bot/profile/:userId` สำหรับ avatar ลูกค้า แยกจาก bot profile มี queue<=100/concurrency3, persisted lease120s, cache24h และ exponential backoff เกิดจาก inbox/history reads หรือ webhook ingestion ได้

adapter ยังมี POST `/v2/bot/message/reply` และ `/v2/bot/message/push` สำหรับการตอบหลังรับ message/manual send; **ไม่ได้ถูกเรียกจาก empty verification หรือ Dashboard initial render** ดู inventory แยกเส้นทางไว้ ไม่มี LINE management API สำหรับเปิด toggle webhook ในไฟล์นี้

## Errors, DB และ Security

400 invalid input/credentials,401 auth/signature/destination,403 non-Owner/Origin,404 scoped channel absent,409 revision/duplicate claim/identity change,503 provider/keys/config unavailable Disconnect ล้าง ciphers/claim/proofs/profile แต่เก็บ row/history และไม่ revoke token ที่ LINE Provider อัตโนมัติ

DB `Channel`, `Platform`, `MerchantUser` เป็นแกน; signed probe แก้ Channel เท่านั้น Event จริงใช้ LineWebhookEvent/Customer/Conversation/Message และ downstream AI/handover ซึ่งแยกจาก probe อย่าเหมารวม rawPayload ว่าเก็บเนื้อความทั้งหมด เพราะ ingestion สร้าง sanitized event metadata (`line-webhooks.service.ts:89–150`)

## สิ่งที่ควรเข้าใจและคำถามสัมภาษณ์ 10 ข้อ

1. **Channel UUID กับ LINE Channel ID ต่างกันอย่างไร?** row key ภายในเทียบ numeric identity ของ provider
2. **บันทึกแล้ว Connected หรือไม่?** ยังไม่ connected ต้อง credentials และ webhook proof
3. **secret ถูกตรวจอย่างไร?** client_credentials request ไม่ใช่แค่ regex
4. **token ผูก channel อย่างไร?** verify token client_id ตรง numeric channel ID
5. **ทำไม botUserId ต้องตรวจ?** ผูก webhook destination กับ bot ที่ยืนยันแล้ว
6. **AAD ช่วยอะไร?** ห้ามย้าย ciphertext ข้าม tenant/channel/field
7. **ทำไมต้อง raw body?** HMAC เซ็น bytes ไม่ใช่ JSON object
8. **events ว่างตรวจสำเร็จได้หรือไม่?** ได้ accept proof ก่อนวน events
9. **Copy URL เอามาจาก API ตรง ๆ หรือไม่?** ประกอบจาก server prefix กับ returned UUID
10. **Verify สำเร็จรับรอง AI ตอบได้หรือไม่?** รับรอง signed webhook path ณ เวลานั้นเท่านั้น

## Traceability record (รูปแบบเต็ม)

File: `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts`  
Function: `LineChannelRuntimeService.accept`  
Lines: `65–74`  
Responsibility: ยืนยัน destination และบันทึก signed webhook proof  
Called by: LineWebhooksService.receiveVerified  
Calls: locked → ready → channel.update  
Input: trusted context + parsed destination  
Output: trusted context พร้อม revision ใหม่  
Database impact: U Channel CONNECTED/isConnected/webhookVerifiedAt/revision เมื่อยัง pending  
Next execution: event loop (ว่างได้) → webhook result; UI polling  

