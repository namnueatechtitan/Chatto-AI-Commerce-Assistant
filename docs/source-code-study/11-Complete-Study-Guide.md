# คู่มือเรียนรู้ระบบ Chatto จาก Source Code

ใช้ [Master Report](12-Master-Report.md) เป็นเนื้อหาสอนหลักได้โดยไม่เปิด repository ส่วนไฟล์ Phase เป็นหลักฐานและบทเรียนละเอียด เอกสารนี้เป็นแผนการเรียน ไม่ใช่คำสั่งแก้ source หรือรัน mutation

## ลำดับอ่านและผลที่ควรอธิบายได้

| บท | อ่าน | สิ่งที่ต้องอธิบายได้ด้วยตัวเอง |
|---|---|---|
| 0 Architecture | [00](00-Repository-Overview.md) | Browser/Next/Nest/Postgres/LINE/AI ใครเป็น authority ของ identity และ tenant |
| 1 Authentication | [01](01-Google-OAuth-Authentication.md) | native form→state/browser/PKCE/nonce→ID token→User→opaque session; logout/expiry |
| 2 Tenant | [02](02-Merchant-Management-Multi-Tenant.md) | User มีหลายร้านผ่าน membership; Owner/Staff; UUID ไม่ใช่สิทธิ์ |
| 3 Onboarding | [03](03-Merchant-Onboarding.md) | 6 ordered computed steps; required/optional; refresh/skip/back/direct URL |
| 4 LINE | [04](04-LINE-OA-Integration.md) | configure→provider checks→pending→signed webhook→connected; encryption/proof |
| 5 Completion | [05](05-Onboarding-Completion.md) | ready/aiEnabled/complete เป็นคนละค่า; revalidate/epoch/log |
| 6 Dashboard | [06](06-Dashboard-Initialization.md) | SSRก่อนCSR, parallelqueries, firstroomcalls, scopedcache/profile refresh |
| 7 Contracts | [07](07-API-Endpoint-Inventory.md) | 44 route/URL templates, controller-service-guard และHTTPstatusจริง |
| 8 Persistence | [08](08-Database-Architecture.md) | 25 related models (23 core + 2 session retention), fields/defaults/FK/unique/cascade/SQLtriggers |
| 9 Trace | [09](09-End-to-End-Execution-Trace.md) | ทวน Scenarios A–J โดยใช้ชื่อ function จริง |
| 10 Review | [10](10-Security-Review.md) | confirmed/potential ต่างกัน, evidence ไม่เท่ากับruntimeproof |

## คำศัพท์ที่จำเป็น

| คำ | ความหมายในระบบนี้ |
|---|---|
| Authentication | ตรวจว่า request เป็น User ใดผ่าน session หรือเป็น LINE ผ่าน HMAC |
| Authorization | ตรวจ User ทำ action นี้กับ Merchant/resource นี้ได้หรือไม่ |
| OAuth authorization code | code ชั่วคราวที่ backend แลก token; ไม่ใช่ cookie login ของ Chatto |
| ID token / OIDC | Google signed identity claims; verifyก่อนเชื่อ sub/email |
| state | random identifier ผูก OAuth callback กับ attempt |
| nonce | random value ผูก returned ID token กับ attempt |
| PKCE S256 | ส่ง hash challenge ตอนเริ่ม; ส่ง verifier ตอนแลกcode |
| opaque token | random session valueที่อ่านข้อมูลข้างในไม่ได้; lookup hashในDB |
| HttpOnly / SameSite / Secure | ลดJSaccesscookie / จำกัดcrosssitesending / ส่งผ่านHTTPS |
| tenant | ขอบเขตข้อมูล Merchant; Userเดียวอาจมีหลายtenant |
| composite key / FK | keyหลายcolumnร่วมกัน เช่น merchant+channel ช่วยบังคับrelationข้ามtenantไม่ได้ |
| IDOR | ผู้ใช้เปลี่ยนresourceIDเพื่ออ่าน/แก้ของคนอื่นโดยไม่มีauthorization |
| transaction | กลุ่มDBoperations commit/rollbackร่วมกัน |
| RepeatableRead | read snapshotภายในtransactionสอดคล้อง; ไม่ใช่การล็อกformหลังresponse |
| advisory lock | application-defined PostgreSQLlockเพื่อจัดลำดับงานmerchant/userเดียวกัน |
| optimistic revision | clientส่งversionเดิม ถ้าข้อมูลใหม่กว่าปฏิเสธ409แทนเขียนทับ |
| idempotency | retryrequestเดิมไม่สร้างผลซ้ำ เช่นfirststore requestId |
| AES-GCM / AAD | encryptionพร้อมintegrity; AADผูกciphertextกับmerchant/channel/field |
| HMAC-SHA256 | sharedsecretพิสูจน์rawrequestbytesมาจากผู้รู้secret |
| timingSafeEqual | เปรียบเทียบsignatureด้วยเวลาที่ไม่ขึ้นกับตำแหน่งตัวอักษรที่ต่าง |
| proof / readiness / activation | หลักฐานprovider / configurationพร้อม / Ownerเปิดสิทธิ์ตอบ |
| epoch / fence | identity/versionสำหรับปฏิเสธงานค้างจากสถานะเก่า |
| SSR / hydration / CSR | serverสร้างหน้า / browserต่อReactstate / clientโหลดและอัปเดตหลังจากนั้น |
| query key / staleTime / gcTime | cache identity / อายุfresh / ระยะเก็บเมื่อไม่มีผู้ใช้query |
| lease / TTL / backoff | จองrefreshชั่วคราว / อายุcache / เว้นretryหลังfailure |

## แบบฝึกอ่าน Source โดยไม่แก้ข้อมูล

1. เริ่มที่ `apps/web/app/login/page.tsx` แล้วตาม action ไป rewrites/controller/service ระบุสิ่งที่อยู่ใน browser, DB และ Google แยกกัน
2. เขียน argument ของ `GoogleAuthService.complete` และบอกว่าทุกค่าเชื่อได้หลังตรวจอะไร อย่าใช้ token จริงประกอบตัวอย่าง
3. ไล่ `MerchantsService.createWithTransaction` เทียบ Prisma Merchant/MerchantUser/Role ว่า nested create สร้าง FK อย่างไร
4. คำนวณ progress ด้วย confirmations `[true,true,true,false,true,true]` คำตอบคือสามขั้นแรก completed, line current, context/activation pending ไม่ใช่5/6
5. วาด Channel state transitions และบอกว่าจุดใดเป็น network proof ไม่ใช่แค่บันทึกcredential
6. อ่าน signedemptyprobe แล้วชี้ว่าทำไมไม่มีMessageแต่Connectedได้; ค้น rawBody:true และ timingSafeEqual
7. ไล่ settingsForForm→aiContextPayload→service.update แล้วอธิบายช่องว่างrevisionที่ S1 พบ
8. วาด initialDashboardpartialorder โดยแยก SSR/parallel/firstroom และระบุ GETที่อาจเขียนcache
9. อ่าน field dictionary25models แล้วหาว่าfieldใด nullable/unique/tenantFK; เทียบ SQLpartialindexesที่schemaไม่ได้บรรยายทั้งหมด
10. อธิบาย ScenarioJ โดยแยก UIinvalidSelectionกับbackend404 ไม่พึ่งคำว่า “ซ่อนปุ่มแล้วปลอดภัย”

## แนวตอบอธิบายระบบ 2 นาที

ผู้ใช้กด Google native GET form ผ่าน Next rewrite ไป Nest API Backend สร้าง OAuth attempt ที่ผูกstateกับbrowsercookie พร้อมPKCEและnonce callbackใช้attemptได้ครั้งเดียว แลกcodeและตรวจIDtokenก่อนหา/สร้างUser จากนั้นสร้างopaque sessionที่เก็บhashในPostgres callbackไปonboardingเสมอ

ระบบอ่านMerchantUserเพื่อเลือกร้าน ตรวจmembershipและpermissionในbackendทุกresource Onboardingคำนวณ6stepsจากข้อมูลจริง ข้อมูลร้านพื้นฐานต้องครบ LINEcredentialsเข้ารหัสและตรวจtoken-client/secret/botidentityแล้วเป็นWEBHOOK_PENDING ต่อเมื่อsignedrawwebhookพร้อมdestinationตรงbotจึงเป็นCONNECTED บันทึกAIpolicyแล้วactivationต้องrecheckreadinessในtransactionจึงตั้งflag/epochและauditlog

Dashboardตรวจsession/membershipบนserver แล้วclientโหลดprofile/readiness/inbox/issues และhistory/detailเมื่อมีห้อง cache keysรวมuser+merchant การเปลี่ยนmerchantในURLไม่เพิ่มสิทธิ์ ป้ายAIแสดงactivationstate ไม่ใช่liveinferencehealth และcommercemetricsหลายส่วนยังไม่มีข้อมูลจริง

## ชุดคำถามสัมภาษณ์และเกณฑ์ประเมิน

มีคำถามพร้อมแนวตอบ **70ข้อ**: Phase0–6ไฟล์ละ10ข้อ ใช้ท้ายแต่ละPhase ไม่ต้องสร้างคำตอบจากmockupแทนsource ผู้ตอบควรให้ครบ4ส่วน: trigger→function/endpoint→DB/security→nextstate ถ้าพูดว่า “ผ่านแล้ว” ต้องแยกว่าเป็นcodepathหรือruntimeverified

ข้อผิดพลาดที่ควรหลีกเลี่ยง: เรียกsessionว่าJWT, ใช้emailauto-link, สับสนexternalChannelIdกับChannelUUID, เชื่อbodymerchantId, บอกว่าsaveLINEแล้วConnected, บอกว่าFAQrequired, สมมติcompletiontable, เรียกทุกGETว่าDBread-only, อ้างorders/AIgenerationจากการเปิดDashboard และกล่าวว่าทดสอบครบทั้งที่ไม่ได้รันflowจริง

## สถานะความรู้และขอบเขต

โค้ดอธิบายพฤติกรรมที่ตั้งใจให้เกิดเมื่อdependenciesพร้อม ไม่พิสูจน์credentials/env/providerconsole/runtimeจริง การอ่านdependencyในcontainerรอบนี้เป็นการตรวจsourceconstants ไม่ใช่GoogleLoginทดสอบ หากเรียนต่อเรื่องinference/handover/deliveryควรทำauditแยกตามrequestที่ก่อให้เกิดงานนั้นและขยายmodel/endpointinventoryอย่างมีหลักฐาน
