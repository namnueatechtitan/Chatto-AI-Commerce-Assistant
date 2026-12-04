# Security & Implementation Review

Static review ของ branch/HEAD ใน Master เท่านั้น ไม่มี exploit execution, production assessment, secret extraction หรือ test data ผลว่า “ไม่พบ” จึงไม่ใช่การรับรองว่า repository ทั้งหมดปลอดช่องโหว่ ระดับด้านล่างประเมินเฉพาะ scope Google→onboarding→LINE proof→Dashboard

## Severity และสิ่งที่ยืนยัน

**Critical/High:** ไม่พบประเด็นที่มีหลักฐานเพียงพอให้ยืนยันระดับนี้ใน flow ที่อ่าน ไม่มีหลักฐานยืนยัน cross-tenant data leak หรือ plaintext credential response จาก controllers/services ที่ตรวจ

| ID / ระดับ | สถานะ | หลักฐานและผลกระทบ | สิ่งที่ยังต้องยืนยัน |
|---|---|---|---|
| S1 Medium | Confirmed implementation gap; stale-save impact ยังไม่ replay | `apps/web/lib/ai-context-settings.ts:30–46` ตัด policyRevision; onboarding submit `ai-context-settings.tsx:49–63` ส่ง normalized payload ที่ไม่มี revision; backend `merchant-ai-settings.service.ts:63` ตรวจเฉพาะถ้าส่ง → สองหน้าต่าง save อาจเขียนทับ policy ใหม่ แม้ transaction serialize | browserสอง session/สองtab stale settings; ผลกระทบ rules ที่ลบ/แก้พร้อมกัน |
| S2 Medium | Potential risk | `store-information.service.ts:22–30` authorize ตรวจ membership status/role.name แต่ไม่ role.status; `merchants.module.ts:32–64` list/read ไม่ตรวจ role.status ต่างจาก canonical `merchant-permissions.ts:52–77`/management.member:19–26 → disabled Role อาจยังได้ legacy Owner reads/writes | semantics ของ Role.status, actual disable workflow และ live role tests; ไม่ยืนยัน exploit จากชื่อ field อย่างเดียว |
| S3 Medium | Potential abuse risk | OAuth `google-auth.service.ts:30–40` ทุก start สร้าง attempt; LINE verify `merchant-line.service.ts:199–245` ทำหลาย provider calls; ไม่พบ application rate limiter ใน bootstrap/controller เหล่านี้ | reverse proxy/infra limits, cookie/IP/user throttling, quotas; ไม่สรุปว่า deployment ไม่มี protection |
| S4 Low | Confirmed behavior; product intent อาจอนุญาต | additional merchant POST `merchants.module.ts:67–69,112–118` ไม่รับ requestId; unique shopName ไม่มี → retryข้ามsessionสร้างหลายร้านชื่อซ้ำได้; first-store API มี idempotencyต่างกัน | retry UX/requirements ว่าต้อง duplicate suppression หรือไม่ |
| S5 Low | Confirmed display limitation | Google picture persisted `google-auth.service.ts:81,91` แต่ `auth-session.service.ts:7–9` ไม่คืน avatarUrl; `top-navbar.tsx:32` ใช้ user.avatarUrl → fallback | visual inspection account avatar; ไม่ใช่ token leak |
| S6 Low | Confirmed observability limitation | `activation-readiness.ts:11–46` DB checks ไม่ probe model; `top-navbar.tsx:13–16,29` ใช้ aiEnabled labelทำงานอยู่ → อาจแสดง enabled ขณะ model unavailable | model-down UX; ไม่ใช่การข้าม activation |
| S7 Low | Potential logging exposure | LINE/settings/activation/management มี sanitized generic exceptions แต่ `StoreInformationService.create/update` ไม่มี wrapperเดียวกัน → unexpected Prisma errorsอาจถูก default Nest logger บันทึก arguments/PII | logging config/error path ด้วย sanitized testenvironment; ยังไม่พบ actual leaked secret |
| S8 Low | Confirmed semantics / operational consideration | OA profile GET `merchant-line.service.ts:107–151` และ inbox/history profile scheduling `line-customer-profile.service.ts:19–79` เขียน persisted lease/cache และ call provider | caching, polling budget, failure recovery; ไม่ใช่ authorization bypassเพราะมี scoped recheck/fence |

## Controls ที่พบพร้อม call chain

| Area | Evidence | ขอบเขตที่ป้องกัน / ข้อจำกัด |
|---|---|---|
| OAuth | `google-auth.service.ts:30–75` | random state+browser binding, single consumption, S256 PKCE, nonce, verified email, library ID-token validation; ยังต้อง validate provider registration/runtime |
| account linking | `google-auth.service.ts:77–98` | Google sub unique; email conflictไม่ auto-link; P2002 conflict; ไม่ใช่ผูกตาม email อย่างเดียว |
| session | `auth-session.service.ts:19–49`, `auth-http.ts:23–31` | opaque256bit, hashDB, expiry/userACTIVE, rotate previous, HttpOnly/SameSite/SecureHTTPS; cookie theft ยังต้อง threat modelตามอายุ session |
| CSRF | `auth-http.ts:19–21`, feature guards/controllers | strict expected Origin on writes; Google callback ใช้ OAuth proofs; CORSอย่างเดียวไม่ใช่ controlแทนนี้ |
| tenant | `merchant-permissions.ts:52–77`, `conversations.service.ts:26–97`, `conversation-management.service.ts:19–35,69–98,303–326` | active membership/role+feature permission, scoped room joins/cursors; raw UUIDไม่ใช่ permission |
| database isolation | `20261003030000_tenant_composite_relations/migration.sql:6–31` | composite tenant FK สำหรับ requiredchannel/customer/room/message links; ticket single-ID relationsต้อง service joinsต่อ ไม่กล่าวอ้าง RLSทุกตาราง |
| credentials | `credential-cipher.service.ts:13–67`, `merchant-line.service.ts:20–34` | AES256GCM nonce/AAD/keyring; response metadataเท่านั้น; keymanagement/rotation operation ยังต้องตรวจruntime |
| provider calls | `line-provider.adapter.ts:15–125` | fixed upstream origin, redirect:error, bounded responses/timeouts, identity/HTTPS picture validation; frontendไม่เป็น proxyURL arbitrary |
| webhook | `line-signature.service.ts:6–20`, `line-channel-runtime.service.ts:19–74`, `line-webhooks.service.ts:49–71` | rawHMACก่อนparse, constant-time, trustedUUID/proofs/destination,emptyprobe support; ไม่ใช่ cookieauth |
| duplicate channel | `merchant-line.service.ts:78–85,152–245`; active constraints migration:23–44 | claim advisorylocks+partialunique+botidentity; CONFIGUREDไม่ reserveคนอื่น; revision/recheckหลังexternalI/O |
| concurrent writes | `store-information.service.ts:76–101`; `merchant-activation.service.ts:32–66` | optimistic information revision+merchant lock, consistent merchant-line lock order; context S1 ยังขาด versionในclient |
| cache isolation | `providers.tsx:24–53`, `dashboard-shell.tsx:55–74`, scoped hooks | user/tenant keys, abort/clear on session invalid, response ID checksบางfeatures; backendตรวจจริงซ้ำ |
| error handling | settings.sanitized/line.safe/activation.safe/management.call | fixed messagesลด provider/ORM leakage; ไม่คืน secretในbody; controller callbackfixed error query |

prefix migration paths คือ `apps/api/prisma/migrations/`; service paths อยู่ `apps/api/src/modules/` และ web paths อยู่ `apps/web/` ตาม phase reports

## IDOR, replay, transactions และสิ่งที่ไม่ควรสรุปเกินหลักฐาน

ไม่มี confirmed IDOR จาก scoped lookup ที่อ่าน ต้องทดสอบทุก method โดย Owner A/Owner B/Staff revoked/session expired รวม response จากคำขอเก่าหลัง switch ไม่ใช่แค่ดูว่าปุ่มซ่อนแล้ว

Webhook signature ไม่ได้ผูก timestamp ของ HTTP request โดยตัวมันเอง Event จริงมี dedup; signed empty verification ไม่มี message effectและ CONNECTEDเดิมคืนcontextเดิม การ replay probe ที่มี signature ถูกต้องต้องมี payload/secret proofอยู่ก่อน จึงไม่จัด High โดยไม่มี threat evidence

RepeatableRead ให้ snapshot สอดคล้องภายใน read transaction ไม่ป้องกัน stale formหลัง responseโดยตัวมันเอง; write locks/revisionเป็นอีกชั้น Credential verify ทำ upstreamI/Oนอกtransactionแล้วกลับ recheck ส่วนactivation recheck readinessในtransaction ก่อนpersist ไม่ถือ persisted proofเป็นliveproviderhealth

`$queryRawUnsafe`/`$executeRawUnsafe` ที่พบใช้ fixed SQL กับ bound parametersหลายตำแหน่ง ชื่อ methodไม่ใช่หลักฐาน SQL injection ต้องตรวจว่ามี string interpolation untrusted เข้า SQLหรือไม่ในแต่ละcall ไม่พบหลักฐาน injectionจากscopedcallsที่ยกมา

## Runtime verification ที่แนะนำ (ยังไม่ได้ทำ)

1. OAuth valid/cancel/expired/replay/badnonce/badverifier/emailconflict/disableduser และ cookieผ่านHTTPSreverseproxy
2. Session logout/expiry/rotationพร้อมคำขอค้าง; multi-account cacheclear
3. Owner/Staff/disabledrole/revokedmember/crossmerchantทุกresource และ concurrent updateหลังrevocation
4. LINE tokenผิดchannel/secretผิด/provider429/timeout/keymissing/revisionrace/duplicateclaim
5. Public signedemptyprobe/invalidHMAC/destinationผิด/rawbytesเปลี่ยน/disconnectระหว่างverify
6. Activation notready/idempotent/pause-resume epoch/modeldown; stalecontextสองtabตาม S1
7. Dashboardselectedtenant/ไม่มีselection/ไม่มีchatpermission/cachedprofileexpired/providerfail

ทั้งหมดต้องใช้ environment และบัญชีที่ได้รับอนุญาตแยกในงานถัดไป งานนี้ไม่มีการสร้างข้อมูลเพื่อพิสูจน์ความเสี่ยงและไม่มี fixes
