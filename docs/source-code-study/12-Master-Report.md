# Chatto — Master Report: Google Login ถึง Merchant Dashboard

สถานะ: **COMPLETE — Static source investigation**  
วันที่: **3 ธันวาคม 2026 (Asia/Bangkok)**  
Repository: `C:/Users/User/Chatto-AI-Commerce-Assistant-2`  
Branch: `integration/local-llm-multi-tenant`  
Commit HEAD: `d31c7ecd0a1d38750bb83d39fcf61a739df5c122`

รายงานนี้รวมเนื้อหา Phase 0–6, API inventory, schema/constraints/lifecycle, execution traces, security review และ study guide **ไว้ในไฟล์นี้ครบ** เพื่อส่งต่อให้ผู้สอนหรือ ChatGPT อ่านได้โดยไม่ต้องเข้าถึง repository ลิงก์ไปไฟล์ย่อยมีไว้เปิดเทียบ แต่เนื้อหาด้านล่างไม่พึ่งการเปิดลิงก์เพื่ออธิบาย flow

## ผลตรวจและวิธีนับ

| รายการ | จำนวน / ขอบเขต |
|---|---|
| Source files ที่ตรวจ | **102 ไฟล์ใน repository**: TS/TSX/MJS/CJS/Prisma/SQL; นับ unique existing paths ไม่รวมไฟล์ที่ค้นแล้วไม่พบ |
| Configuration/reference files เพิ่มเติม | **11 ไฟล์** รวม package manifests, lockfile, Docker/Compose, AGENTS และ docs/README; รวม reviewed repository paths **113** |
| Third-party dependency evidence | เพิ่ม1ไฟล์ google-auth-library 11.1.0 ใน API container แยกจากยอด repository ไม่เรียก provider |
| API templates | **44**: Nest 34 + external 10 (Google4รวม JWK alternative; LINE6); management/:actionนับ1templateและอธิบาย8variants |
| Database models ใน flow | **25** จาก schemaทั้งหมด36 (23แกน flow + AiExecution/AiPlaygroundSession อีก2ที่อ่าน relation ก่อน cleanup expired session); ไม่สร้าง inference/playground จาก Login |
| Onboarding steps | **6**: account/session/store/line/context/activation; สองขั้นแรกได้จาก authenticated status request |
| Diagrams | **14แบบ** รวม11รายการบังคับ + request sequence/store save/activationเพิ่มเติม; Masterคัดสำเนา14 ภาพจากรายงานย่อย ไม่ใช่28แบบ |
| Interview questions | **70 ข้อ** Phase0–6บทละ10 พร้อมแนวตอบ; สำเนาในMasterไม่นับซ้ำ |
| Execution scenarios | **A–J ครบ10กรณี** |
| Deliverables | **13 Markdown files** ใน docs/source-code-study/ |

จำนวนไฟล์หมายถึงไฟล์ที่ตรวจส่วนเกี่ยวข้องกับcallchain/contract/configurationในscope **ไม่หมายถึงอ่านทุกบรรทัดของทุกไฟล์ในrepositoryหรือauditทั้งระบบ** Manifestท้ายบทนำแสดงชื่อทั้งหมดและขนาดเป็นจำนวนบรรทัดเพื่อทวน coverage; line references ในแต่ละPhaseระบุส่วนที่ใช้เป็นหลักฐาน

## ภาพรวมที่ต้องอธิบายได้

Google native form ส่งผ่าน Next rewrite ไป Nest start สร้างbrowser-bound OAuthAttempt พร้อมstate/PKCE/nonce callbackconsumeattemptครั้งเดียว แลกcodeและตรวจIDtoken/audience/verifiedemail/nonceก่อนหาGoogle sub หรือสร้างUser ไม่ auto-linkemailที่ชนบัญชีเดิม จากนั้นสร้างopaque sessionเก็บhashในDBและHttpOnlycookieอายุ7วัน callbackไปonboardingเสมอ

MerchantUserเชื่อมUser–Merchant–Role ทำให้คนเดียวหลายร้านได้ UUIDจากURLเป็นเพียงselection backendตรวจmembership/permissionและtenant-scoped resourceซ้ำ ร้านแรกPOSTonboarding/storeมีrequestId/lockเพื่อretry ส่วนสร้างร้านเพิ่มPOSTmerchantsรับshopNameและสร้างOwner membershipในtransaction

Onboardingไม่เก็บprogressแยก คำนวณจากstorefields/LINEproof/persistedAIsettings/activationflag ต้องผ่านprerequisitesตามลำดับ LINEบันทึกencryptedcredentials→providerตรวจtokenclient_id/secret/botidentity→WEBHOOK_PENDING ต่อเมื่อHMACบนrawbytesถูกต้องและdestinationตรงbotจึงCONNECTEDแม้eventsว่าง URLประกอบด้วยpublicprefix+internalChannelUUID ไม่ใช่numericChannelIDหรือMerchantUUID

Activationตรวจstore+LINE+knowledgeขั้นต่ำ+AIcontextซ้ำในtransactionก่อนตั้งAiSetting.aiEnabled/epoch/actor+auditlog ไม่มีcompletionAPI/fieldและไม่เปลี่ยนMerchant.status Dashboardเช็กsession/membershipฝั่งserverแล้วclientโหลดscopedqueries ไม่มีmodelgenerationหรือordersAPIตอนเปิดหน้า ป้ายAIอิงactivationflagจึงไม่ใช่livehealthของmodel

## Implemented / partial / not implemented ในขอบเขตนี้

| สถานะ | หลักฐาน/พฤติกรรม |
|---|---|
| Implemented | GoogleOAuthproofs/opaqueDBsessions/logout; multi-merchantmembership/Owner/Staffscopes; six-stepderivedonboarding; storevalidation+revision; encryptedLINEcredentials/providerverification/claimconstraints/signedemptywebhook; persistedAIpolicy; activation/pause/epoch/log; scopedDashboardqueries/cache/profile refresh |
| Partial / limitation | OAuthavatarเก็บแต่profileAPIไม่คืนavatarUrl; onboardingcontextตัดpolicyRevisionจึงstalesaveได้; “Skipstore”ยังsave+requiredvalidation; availabilitylabelใช้DBflag; knowledge/FAQoptionalและformstoreไม่มีFAQupload; legacyread/authhelpersไม่สม่ำเสมอกับrole.status |
| ยังไม่ปรากฏ/ไม่implementในflowนี้ | separateonboardingcompletionAPI/table/timestamp; Googleuserinfofetch; active-merchantpersistedinsession; autoLINEConsoleVerify/UseWebhooktoggle; rootDashboardorders/sales/refunds/statisticsbackend; notificationsจริง |
| อยู่นอกinitialflow | localAIinferenceและhandover/sendมีsourceแยกในrepository แต่ไม่เริ่มจากemptyprobeหรือDashboardload; inventoryระบุrelatedactions/providerdeliveryแยกไม่อ้างว่าทดสอบครบ |

## Security findings ที่ต้องจำ

ไม่พบหลักฐานเพียงพอยืนยันCritical/HighหรือIDORในscopeที่อ่าน ไม่ใช่การรับรองไม่มีช่องโหว่ทั้งระบบ

- **Medium confirmed implementation gap:** onboardingsettingsForFormตัดpolicyRevisionและpayloadไม่ส่งกลับ ขณะbackendตรวจoptional จึงมีpotentialstaleoverwriteที่ต้องreplayเพิ่ม (S1)
- **Medium potential:** role.status checksไม่สม่ำเสมอในlegacyOwnerpaths (S2); ไม่พบapplicationratelimiterในOAuthstart/LINEverifyแต่infraอาจมี (S3)
- **Low:** merchantPOSTretryduplicatebehavior,avatar/AIstatusdisplaylimitations,possibleunexpectedORMlogging,GETprofilecachewrites (S4–S8)
- Controlsสำคัญ: hashedsessions+cookieattrs+Originwrites; OAuthstate/browser/PKCE/nonce; scopedmembership/FKs; AESGCM/AAD; rawHMAC/timing-safe; destination/claim/revisionchecks; transactionlocks/rechecks; scopedcacheand401clear

รายละเอียดแยกconfirmed/potential/impact/runtimechecksอยู่ในบทSecurityด้านล่าง ไม่มีการแก้ไขfixใด

## Static analysis กับ Runtime verification

งานนี้อ่านsource/config/schema/migrationsและthird-partyOAuthconstantsผ่านread-onlycontainercommandเท่านั้น **ไม่ได้loginGoogle,สร้างข้อมูล,แก้DB/env,ยิงsignedprobe,ส่งLINE,กดactivateหรือทดสอบinference** ไม่มีliveE2Epassedclaim คำว่าScenarioสำเร็จในtraceหมายถึงcodepathเมื่อconditionsพร้อม

ไม่รันapplicationbuild/testsที่อาจสร้างgeneratedfilesหรือDBfixtures เพราะอนุญาตสร้างเฉพาะMarkdown ไม่เรียกprotectedGETที่อาจทำprofilecachewrites มีการตรวจความครบถ้วนของเอกสาร:13ชื่อไฟล์,codefences,relativeMarkdownlinks,sourcepaths/lineboundsที่ระบุแบบเต็ม,70questions,44inventoryIDs,25modeldefinitionsและ14diagrams ตรวจdiagramsเป็นMermaidsourceไม่ได้อ้างว่าrenderตรวจภาพทุกdiagramแล้ว

Runtimeที่ยังต้องทำภายหลัง:OAuthconsent/cookieHTTPS/replay/nonce/disableduser;multi-accountIDOR/revocation/cacheswitch;LINEwrongcredentials/claims/races/rawsignature/publicgateway;activationpause/epochs/modeldown;stalecontexttwotabs;providerprofilebackoff ใช้testenvironmentที่ได้รับอนุญาตในงานแยก

## Git diff และข้อจำกัดการเปลี่ยนแปลง

ก่อนเริ่ม: workingtreeสะอาด จากการตรวจbranch/HEAD/status  
หลังจัดทำ: branch/HEADเดิม; trackedapplicationdiffว่าง; untrackedเพิ่มเฉพาะ13 Markdownด้านล่าง  
ไม่ได้commit/push/switchbranch/แก้globalgitconfig การอ่านGitใช้per-command safe.directoryเมื่อsandboxuserต่างจากowner ไม่มีการเปลี่ยนruntimeconfigurationเพื่อทำรายงาน

```text
git diff --stat              : empty (no tracked changes)
git diff --name-only HEAD    : empty
git status --short -uall     : ?? docs/source-code-study/<13 Markdown files>
```

ไฟล์ใหม่ยังuntrackedจึงไม่อยู่ในgitdiffstatปกติ การยืนยันต้องอ่านstatusคู่กัน ไม่มีsource/CSS/backend/environmentfileอยู่ในรายการเปลี่ยนแปลง

## รายชื่อเอกสาร

- [00-Repository-Overview.md](00-Repository-Overview.md)
- [01-Google-OAuth-Authentication.md](01-Google-OAuth-Authentication.md)
- [02-Merchant-Management-Multi-Tenant.md](02-Merchant-Management-Multi-Tenant.md)
- [03-Merchant-Onboarding.md](03-Merchant-Onboarding.md)
- [04-LINE-OA-Integration.md](04-LINE-OA-Integration.md)
- [05-Onboarding-Completion.md](05-Onboarding-Completion.md)
- [06-Dashboard-Initialization.md](06-Dashboard-Initialization.md)
- [07-API-Endpoint-Inventory.md](07-API-Endpoint-Inventory.md)
- [08-Database-Architecture.md](08-Database-Architecture.md)
- [09-End-to-End-Execution-Trace.md](09-End-to-End-Execution-Trace.md)
- [10-Security-Review.md](10-Security-Review.md)
- [11-Complete-Study-Guide.md](11-Complete-Study-Guide.md)
- [12-Master-Report.md](12-Master-Report.md)

## Source coverage manifest

S=source/schema/migration/helper; C=configuration/reference ใช้จำนวนบรรทัดของไฟล์ปัจจุบัน ไม่ใช่จำนวนบรรทัดที่อ่านทุกบรรทัด Lockfileใช้เฉพาะdependencyที่เกี่ยวข้อง และAIserviceใช้เพื่ออธิบายboundary

| # | File | Kind | File lines |
|---|---|---|---|
| 1 | `AGENTS.md` | C | 14 |
| 2 | `Dockerfile` | C | 55 |
| 3 | `README.md` | C | 87 |
| 4 | `apps/ai-service/package.json` | C | 26 |
| 5 | `apps/ai-service/src/app.ts` | S | 106 |
| 6 | `apps/api/package.json` | C | 75 |
| 7 | `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql` | S | 33 |
| 8 | `apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql` | S | 70 |
| 9 | `apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql` | S | 89 |
| 10 | `apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql` | S | 183 |
| 11 | `apps/api/prisma/schema.prisma` | S | 948 |
| 12 | `apps/api/src/app.module.ts` | S | 93 |
| 13 | `apps/api/src/auth/auth-http.ts` | S | 32 |
| 14 | `apps/api/src/auth/auth-session.service.ts` | S | 51 |
| 15 | `apps/api/src/auth/auth.controller.ts` | S | 103 |
| 16 | `apps/api/src/auth/auth.module.ts` | S | 14 |
| 17 | `apps/api/src/auth/google-auth.service.ts` | S | 101 |
| 18 | `apps/api/src/auth/service-token-policy.ts` | S | 19 |
| 19 | `apps/api/src/main.ts` | S | 40 |
| 20 | `apps/api/src/modules/conversations/conversation-management.controller.ts` | S | 74 |
| 21 | `apps/api/src/modules/conversations/conversation-management.service.ts` | S | 328 |
| 22 | `apps/api/src/modules/conversations/conversations.controller.ts` | S | 80 |
| 23 | `apps/api/src/modules/conversations/conversations.service.ts` | S | 159 |
| 24 | `apps/api/src/modules/line-profiles/line-customer-profile.service.ts` | S | 84 |
| 25 | `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts` | S | 82 |
| 26 | `apps/api/src/modules/line-webhooks/line-signature.service.ts` | S | 23 |
| 27 | `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts` | S | 51 |
| 28 | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | S | 250 |
| 29 | `apps/api/src/modules/merchant-activation/activation-readiness.ts` | S | 53 |
| 30 | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts` | S | 22 |
| 31 | `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | S | 24 |
| 32 | `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | S | 68 |
| 33 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts` | S | 27 |
| 34 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts` | S | 38 |
| 35 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts` | S | 33 |
| 36 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts` | S | 192 |
| 37 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts` | S | 35 |
| 38 | `apps/api/src/modules/merchant-line/line-provider.adapter.ts` | S | 158 |
| 39 | `apps/api/src/modules/merchant-line/merchant-line.controller.ts` | S | 32 |
| 40 | `apps/api/src/modules/merchant-line/merchant-line.dto.ts` | S | 16 |
| 41 | `apps/api/src/modules/merchant-line/merchant-line.guard.ts` | S | 25 |
| 42 | `apps/api/src/modules/merchant-line/merchant-line.service.ts` | S | 262 |
| 43 | `apps/api/src/modules/merchants.module.ts` | S | 135 |
| 44 | `apps/api/src/modules/onboarding/onboarding-status.ts` | S | 26 |
| 45 | `apps/api/src/modules/onboarding/onboarding.controller.ts` | S | 43 |
| 46 | `apps/api/src/modules/onboarding/onboarding.service.ts` | S | 43 |
| 47 | `apps/api/src/modules/store-information/business-hours.ts` | S | 107 |
| 48 | `apps/api/src/modules/store-information/merchant-permissions.ts` | S | 78 |
| 49 | `apps/api/src/modules/store-information/store-information.controller.ts` | S | 24 |
| 50 | `apps/api/src/modules/store-information/store-information.dto.ts` | S | 34 |
| 51 | `apps/api/src/modules/store-information/store-information.service.ts` | S | 104 |
| 52 | `apps/api/src/prisma/prisma.service.ts` | S | 22 |
| 53 | `apps/api/src/prisma/runtime-role.ts` | S | 6 |
| 54 | `apps/api/src/security/credential-cipher.service.ts` | S | 69 |
| 55 | `apps/web/app/dashboard/layout.tsx` | S | 27 |
| 56 | `apps/web/app/dashboard/page.tsx` | S | 6 |
| 57 | `apps/web/app/dashboard/providers.tsx` | S | 54 |
| 58 | `apps/web/app/login/page.tsx` | S | 158 |
| 59 | `apps/web/app/merchants/[merchantId]/page.tsx` | S | 24 |
| 60 | `apps/web/app/merchants/new/create-merchant-form.tsx` | S | 59 |
| 61 | `apps/web/app/merchants/new/page.tsx` | S | 15 |
| 62 | `apps/web/app/merchants/page.tsx` | S | 25 |
| 63 | `apps/web/app/onboarding/[step]/page.tsx` | S | 43 |
| 64 | `apps/web/app/onboarding/page.tsx` | S | 31 |
| 65 | `apps/web/app/onboarding/store/page.tsx` | S | 22 |
| 66 | `apps/web/app/page.tsx` | S | 10 |
| 67 | `apps/web/components/auth/logout-button.tsx` | S | 27 |
| 68 | `apps/web/components/conversations/conversation-control.tsx` | S | 32 |
| 69 | `apps/web/components/conversations/human-message-composer.tsx` | S | 46 |
| 70 | `apps/web/components/dashboard/conversation-inbox.tsx` | S | 116 |
| 71 | `apps/web/components/dashboard/conversation-workspace.tsx` | S | 67 |
| 72 | `apps/web/components/dashboard/dashboard-overview.tsx` | S | 25 |
| 73 | `apps/web/components/dashboard/dashboard-shell.tsx` | S | 78 |
| 74 | `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | S | 50 |
| 75 | `apps/web/components/dashboard/reporting-overview.tsx` | S | 47 |
| 76 | `apps/web/components/dashboard/sidebar.tsx` | S | 70 |
| 77 | `apps/web/components/dashboard/store-profile.tsx` | S | 27 |
| 78 | `apps/web/components/dashboard/top-navbar.tsx` | S | 42 |
| 79 | `apps/web/components/onboarding/activation-page.tsx` | S | 89 |
| 80 | `apps/web/components/onboarding/ai-context-settings.tsx` | S | 97 |
| 81 | `apps/web/components/onboarding/line-connection-form.tsx` | S | 298 |
| 82 | `apps/web/components/onboarding/line-connection-setup.tsx` | S | 29 |
| 83 | `apps/web/components/onboarding/onboarding-progress.tsx` | S | 43 |
| 84 | `apps/web/components/onboarding/profile-avatar.tsx` | S | 19 |
| 85 | `apps/web/components/onboarding/status-refresh.tsx` | S | 22 |
| 86 | `apps/web/components/onboarding/store-information-form.tsx` | S | 99 |
| 87 | `apps/web/hooks/use-conversation-inbox.ts` | S | 68 |
| 88 | `apps/web/hooks/use-conversation-management.ts` | S | 33 |
| 89 | `apps/web/hooks/use-dashboard-readiness.ts` | S | 27 |
| 90 | `apps/web/hooks/use-merchant-activation.ts` | S | 47 |
| 91 | `apps/web/hooks/use-store-profile.ts` | S | 24 |
| 92 | `apps/web/lib/activation-view-model.ts` | S | 52 |
| 93 | `apps/web/lib/ai-context-settings.ts` | S | 46 |
| 94 | `apps/web/lib/api.ts` | S | 50 |
| 95 | `apps/web/lib/auth.ts` | S | 28 |
| 96 | `apps/web/lib/conversation-management-api.ts` | S | 53 |
| 97 | `apps/web/lib/dashboard-model.ts` | S | 24 |
| 98 | `apps/web/lib/line-webhook-url.ts` | S | 27 |
| 99 | `apps/web/lib/merchant-activation-api.ts` | S | 35 |
| 100 | `apps/web/lib/merchant-ai-settings-api.ts` | S | 13 |
| 101 | `apps/web/lib/merchant-ai-settings.ts` | S | 16 |
| 102 | `apps/web/lib/merchant-line-api.ts` | S | 73 |
| 103 | `apps/web/lib/merchants.ts` | S | 45 |
| 104 | `apps/web/lib/onboarding.ts` | S | 42 |
| 105 | `apps/web/lib/store-information.ts` | S | 14 |
| 106 | `apps/web/next.config.mjs` | S | 20 |
| 107 | `apps/web/package.json` | C | 46 |
| 108 | `docker-compose.yml` | C | 178 |
| 109 | `docs/architecture/mcp-phase-2.md` | C | 28 |
| 110 | `package.json` | C | 24 |
| 111 | `pnpm-lock.yaml` | C | 4281 |
| 112 | `pnpm-workspace.yaml` | C | 4 |
| 113 | `scripts/docker-local-env.cjs` | S | 62 |

---

# เนื้อหารายงานฉบับรวม

เนื้อหาต่อไปนี้คัดรวมจากไฟล์00–11หลังตรวจทาน ใช้ชื่อบท/Phaseในการอ้างอิงภายในเมื่อส่งไฟล์เดียวให้ผู้สอน ตารางschemaเป็นdeclarationsไม่มีข้อมูลจริงและตัวอย่างrequestทุกsecretเป็นplaceholder


---

## Document: 00-Repository-Overview.md

# Phase 0 — Repository และ architecture

Snapshot: branch `integration/local-llm-multi-tenant`, HEAD `d31c7ecd0a1d38750bb83d39fcf61a739df5c122`, 3 ธันวาคม 2026, working tree สะอาดก่อนเริ่มงาน เอกสารชุดนี้เป็น static reverse engineering; ไม่แก้ application/database/environment และไม่ทดสอบ OAuth หรือส่ง LINE จริง

## 1. ภาพรวมและเหตุผล

Chatto เป็น pnpm monorepo แยก frontend, backend และ AI process Backend เป็นเจ้าของ authentication, authorization, tenant resolution และฐานข้อมูล Frontend ช่วยนำทาง/แสดงผล แต่ merchant ID ที่ browser ส่งมาไม่ใช่หลักฐานสิทธิ์ AI และ LINE เป็นคนละขอบเขตกับ OAuth ของผู้ดูแลร้าน

| ส่วน | Implementation | Source |
|---|---|---|
| Frontend | Next.js App Router, React Server/Client Components (manifest Next^15.3.3/React^19.1.0; เป็น version range) | `apps/web/package.json:5–43`, `apps/web/app/dashboard/layout.tsx:1–26` |
| Backend | NestJS controller/service/DI, Express raw request body | `apps/api/src/main.ts:11–38` |
| Authentication | `google-auth-library`, opaque PostgreSQL-backed session; ไม่ใช้ JWT ใน flow นี้ | `apps/api/src/auth/google-auth.service.ts:4,16–99`, `auth-session.service.ts:19–48` |
| Database | PostgreSQL, Prisma; restricted API role ใน production | `apps/api/prisma/schema.prisma:1–8`, `apps/api/src/prisma/prisma.service.ts:7–21` |
| AI | Express local QA, Ollama Qwen/BGE-M3; อยู่นอก transaction ของ Login | `apps/ai-service/src/app.ts:18–104` |
| Runtime | Node.js 22, pnpm 9.12.0, Docker Compose | `Dockerfile:1–25`, `package.json:5–18` |
| Multi-tenant | Shared database, MerchantUser membership, merchant-scoped queries และ composite FKs | `apps/api/src/modules/merchants.module.ts:32–96`, `apps/api/prisma/schema.prisma` |

Repository หลัก: `apps/web`, `apps/api`, `apps/ai-service`, `packages/shared`, `packages/config`, `scripts`, `docs` ไม่มี global authentication middleware ที่ครอบทุก route; ตรวจ session ใน server loaders/controllers/guards ตามแต่ละ feature ต้องตาม call chain จึงรู้ว่า endpoint ใดบังคับสิทธิ์จริง

## 2. Architecture diagram

```mermaid
flowchart LR
    U[Browser] --> W[Next.js Web :3000]
    W -->|SSR cookie forward / same-origin API proxy| A[NestJS API :4000]
    A --> P[(PostgreSQL)]
    U --> G[Google consent]
    G -->|Authorization code via web callback| W
    A -->|OAuth library: exchange / ID-token validation| G
    L[LINE Platform] --> N[ngrok : host]
    N --> GW[LINE-only Gateway :4001]
    GW -->|Signed raw POST| A
    A -->|Private execution authority| AI[Local AI :5000]
    AI --> O[Ollama :11434]
    AI -->|Authenticated knowledge callbacks| A
    A -->|Per-channel credentials| L
```

PostgreSQL/AI/Ollama อยู่ private Compose network ใน default stack External MCP operations ยัง dormant (`docs/architecture/mcp-phase-2.md:13`; `apps/ai-service/src/app.ts:73–104`) Diagram เป็น topology จาก configuration ไม่ใช่หลักฐานว่า services/tunnel กำลังพร้อมในเวลาที่อ่านรายงาน

## 3. Execution และ communication

1. `/` เป็นหน้า link ไป `/login` ไม่ใช่ authentication redirect อัตโนมัติ (`apps/web/app/page.tsx:3–8`)
2. Login ใช้ HTML GET form ไป `/api/auth/google`; ไม่มี custom Google-button click handler (`apps/web/app/login/page.tsx:126–137`)
3. Next rewrites `/api/auth/*`, `/api/merchants/*`, `/api/onboarding/*`, `/api/conversations/*` ไป API โดยตัด prefix `/api` (`apps/web/next.config.mjs:8–15`)
4. Nest controller ตรวจ session/Origin และส่งให้ service/transaction
5. Server Components อ่าน HttpOnly cookie แล้ว forward cookie ให้ API ด้วย `cache: no-store`
6. Dashboard ใช้ SSR snapshot ตั้งต้น แล้ว TanStack Query polling ฝั่ง client ดู [Dashboard initialization](06-Dashboard-Initialization.md)

## 4. Source traceability

File: `apps/web/next.config.mjs`  
Function: `rewrites`  
Lines: 8–15  
Responsibility: proxy URL สาธารณะของเว็บไป backend  
Called by: Next configuration/bootstrap  
Calls: Next routing infrastructure; ไม่ตรวจ authorization เอง  
Input: `API_INTERNAL_BASE_URL`  
Output: rewrite rules  
Database impact: ไม่มี  
Next execution: Nest controller ตาม path จริง

File: `apps/api/src/main.ts`  
Function: `bootstrap`  
Lines: 11–38  
Responsibility: เปิด Nest, rawBody, credentialed CORS, ValidationPipe, Swagger และ API listener  
Called by: entry point `void bootstrap()`  
Calls: `NestFactory.create`, `webOrigin`, `SwaggerModule.setup`, `app.listen`  
Input: `AppModule`, `API_PORT`, environment ที่ startup wrapper ส่งเข้า process  
Output: API server  
Database impact: Prisma provider เชื่อม DB ตอน module initialization; bootstrap ไม่สร้าง user/store  
Next execution: route handler ตาม HTTP request

## 5. Configuration dependencies

| ตัวแปร/ข้อมูล | หน้าที่ | เมื่อไม่พร้อม |
|---|---|---|
| `GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI` | Google client และ callback | start redirect กลับ login error; ไม่สร้าง session |
| `WEB_URL` | canonical browser origin, cookie Secure และ redirect | production ไม่มีค่า/URL ผิด → unavailable |
| `DATABASE_URL` | API Prisma connection | API initialization ล้มเหลว |
| `API_INTERNAL_BASE_URL` | Next SSR/proxy → API | SSR และ browser API calls ไม่สำเร็จ |
| `LINE_CREDENTIAL_KEYRING`, `LINE_CREDENTIAL_ACTIVE_KEY_ID` | encryption/decryption ของ OA | Configure/verify ทำงานไม่ได้เมื่อ key ไม่ถูกต้อง |
| `LINE_CREDENTIAL_VERIFICATION_ENABLED` | อนุญาต live provider checks | verification 503 เมื่อปิด |
| `LINE_PUBLIC_WEBHOOK_URL` | HTTPS prefix สำหรับ UI ต่อ channel UUID | ไม่แสดง URL ที่พร้อม copy |
| `LINE_REPLY_ENABLED` | เปิด outbound provider operations | Connected ไม่ได้แปลว่าจะส่งข้อความจริงได้ |
| `AI_RUNTIME_ENABLED`, local providers/tokens | Local QA | ไม่จำเป็นต่อ OAuth แต่เกี่ยวกับการใช้งาน AI |

Sources: `docker-compose.yml:68–168`, `scripts/docker-local-env.cjs:38–53`, `apps/api/src/auth/auth-http.ts:4–24`, `apps/api/src/security/credential-cipher.service.ts:13–29` ไม่มีการพิมพ์ secret จริงในรายงาน

## 6. Code snippet และตัวอย่าง

```ts
// apps/web/next.config.mjs:11
{ source: "/api/auth/:path*", destination: `${apiUrl}/auth/:path*` }
```

ตัวอย่าง transport: browser `GET /api/merchants` → backend `GET /merchants` → `{ memberships: [...] }` การเปลี่ยน query `merchantId` ไม่เพิ่มสิทธิ์ และไม่ใช่การเปลี่ยน logged-in user

## 7. Database operations และ error cases

ดู [Database architecture](08-Database-Architecture.md) สำหรับ fields/constraints และ lifecycle ทั้งชุด ความผิดพลาดแยกเป็น 400 validation, 401 session, 403 operation permission/Origin, 404 unknown-or-inaccessible tenant, 409 revision/association conflict, 503 dependency unavailable บาง OAuth errors ถูกแปลงเป็น redirect + fixed error code แทน JSON

## 8. Security และสิ่งที่ต้องเข้าใจ

Browser route guard กับ backend authorization เป็นคนละชั้น HttpOnly cookie ไม่ได้แทนการตรวจ membership CORS ไม่ใช่ authorization และชื่อ folder `mcp` ไม่ได้พิสูจน์ว่ามี MCP server ที่เปิดใช้งานอยู่ ดูผลตรวจความเสี่ยงที่ [Security review](10-Security-Review.md)

ข้อขัดแย้งใน docs: root `.env.example` ที่ `README.md:51` อ้างถึงไม่มีจริง; `README.md:80` บันทึก historical check ว่า14 migrations แต่ปัจจุบัน directory มี20 migration.sql (ไม่ใช่ยืนยัน live DB รอบนี้) คำอธิบาย context ใน `onboarding-progress.tsx:11` ยังพูดถึงFAQ แต่หน้าเพิ่มข้อมูลร้านปัจจุบันไม่มี FAQ/catalog UI; backend/model เดิมไม่ได้ถูกลบ ให้ยึด route/form/service ปัจจุบันเป็นหลัก

## 9. Static analysis กับ runtime

เอกสารชุดนี้อธิบาย implementation ไม่อ้างว่าการกด Google Login/LINE Verify จริงผ่านในรอบนี้ การเรียก authenticated/feature GET บางตัวอาจ refresh cached profile ใน DB จึงไม่ใช้ real account เพื่อหลีกเลี่ยง database writes ตามข้อกำหนด

## 10. Technical interview — 10 ข้อ

1. Monorepo คืออะไร? — หลาย application/packages ใช้ workspace และ dependency management ร่วมกัน
2. API gateway ของเว็บทำอะไร? — Rewrite URL; backend ยังต้องตรวจสิทธิ์เอง
3. SSR ต่างจาก client polling อย่างไร? — SSR ให้ authenticated initial snapshot; polling อัปเดตหลัง hydration
4. ทำไมแยก AI process? — แยก inference/resource boundary จาก transaction/tenant authority ของ API
5. Authentication ต่างจาก authorization? — ระบุว่าใคร กับระบุว่าทำอะไรกับร้านใดได้
6. Cookie session ต่างจาก JWT? — ที่นี่ browser ถือ random opaque value และ backend ตรวจสถานะจาก DB
7. Merchant ID เป็นความลับหรือไม่? — เป็น identifier; สิทธิ์ต้องพิสูจน์จาก session/membership
8. CORS ป้องกัน IDOR หรือไม่? — ไม่ได้ ต้องตรวจ object ownership ใน service
9. Connected LINE เท่ากับ AI พร้อมหรือไม่? — ไม่เท่ากัน มี readiness/activation/runtime flags เพิ่ม
10. ทำไมอ่าน docs อย่างเดียวไม่พอ? — Docs อาจเป็น historical snapshot แต่ route/service ปัจจุบันเป็นหลักฐานพฤติกรรม

อ่านต่อ: [Google OAuth](01-Google-OAuth-Authentication.md) · [Master report](12-Master-Report.md)

## Request sequence ระหว่าง applications

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Next.js
  participant A as NestJS
  participant D as PostgreSQL
  B->>W: GET page or /api route
  W->>A: SSR cookie forward or API rewrite
  A->>A: session and scoped authorization
  A->>D: Prisma transaction or parameterized SQL
  D-->>A: scoped rows
  A-->>W: JSON or redirect
  W-->>B: SSR page or proxied response
```



---

## Document: 01-Google-OAuth-Authentication.md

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



---

## Document: 02-Merchant-Management-Multi-Tenant.md

# Phase 2 — Merchant และ Multi-tenant

## ภาพรวมและเหตุผล

Session ระบุ User; MerchantUser เป็น membership เชื่อม User กับ Merchant และ Role ผู้ใช้หนึ่งคนมีหลายร้านได้ การส่ง merchantId ใน URL เป็นการเลือกร้านที่ต้องการอ่าน ไม่ใช่หลักฐานว่ามีสิทธิ์ ร้าน active ใน frontend อยู่ใน URL query และ MerchantContext ไม่ได้ฝังใน session token

## หน้าจอและลำดับการทำงาน

หลัง callback `/onboarding` เรียก getOnboardingStatus; backend อ่าน membership ACTIVE ถ้ามีร้านเดียวเลือกอัตโนมัติ ถ้าหลายร้านและไม่ระบุ merchantId จะไป `/merchants` (`apps/web/app/onboarding/page.tsx:9–29`) หน้าเลือกแสดงลิงก์ onboarding ของแต่ละร้านกับสร้างเพิ่ม (`apps/web/app/merchants/page.tsx:7–24`)

มีทางสร้างร้าน **สองแบบ**:

| ทาง | Form/handler | API | ผลลัพธ์ |
|---|---|---|---|
| ร้านแรกผ่าน onboarding | `components/onboarding/store-information-form.tsx:30–65`, `save` | POST `/api/onboarding/store` | ข้อมูลพื้นฐานครบ, requestId กัน retry ซ้ำ, กลับ `/onboarding?merchantId=...&saved=store` |
| สร้างร้านเพิ่มเติม | `app/merchants/new/create-merchant-form.tsx:16–46`, submit | POST `/api/merchants` | สร้างจาก shopName, ไป `/merchants/{id}` ซึ่งเป็นหน้า profile แล้วกดข้อมูลร้านต่อ |

หน้า `/merchants/{id}` ไม่ redirect ไป Dashboard ทันที (`apps/web/app/merchants/[merchantId]/page.tsx:6–23`) หน้า new ตรวจ login ฝั่ง server; form มี trim, required, max255, pending ref ป้องกันกดซ้ำใน instance เดียว แต่ endpoint เพิ่มร้านไม่รับ idempotency key จึงไม่ห้ามการสร้างหลายร้านชื่อเหมือนกัน

## Source traceability

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | Database impact / Next execution |
|---|---|---|---|---|---|
| `apps/web/lib/merchants.ts` | `merchantRequest`, `getMyMerchants`, `getMyMerchant` | 17–44 | server pages → internal merchant API พร้อม cookie/no-store | path/UUID → membership หรือ merchant | อ่าน DB ผ่าน API → SSR/navigation |
| `apps/api/src/modules/merchants.module.ts` | `list`, `create`, `detail` ของ controller | 105–125 | routes → session/Origin/DTO/merchant service | session, shopName หรือ id → JSON | อ่าน/สร้าง → browser state |
| ไฟล์เดียวกัน | `findForUser` | 32–41 | list/onboarding → membership + permissions | userId → memberships | R MerchantUser/Role/Merchant/permissions → เลือกร้าน |
| ไฟล์เดียวกัน | `findForMember` | 57–65 | one → optional permission check + composite lookup | userId/merchantId → merchant,role,owners | scoped reads → profile |
| ไฟล์เดียวกัน | `create`, `createWithTransaction` | 67–69,84–97 | merchant POST / StoreInformation.create → role lookup/upsert+nested merchant.create | userId/shopName/information → merchant | transaction C Merchant+MerchantUser, Role ถ้ายังไม่มี → route response |
| `apps/api/src/modules/store-information/store-information.service.ts` | `create` | 62–75 | onboarding POST → user advisory lock/idempotency | userId/CreateDto → store info | C merchant/Owner membership; optional FAQ → onboarding overview |
| `apps/api/src/modules/store-information/merchant-permissions.ts` | `effectivePermissions`, `requireMerchantPermission` | 18–77 | chat/scoped features → active membership+role+user | permission key/user/merchant → allowed member หรือ error | R membership/role/permission/merchant JSON → domain service |
| `apps/web/components/dashboard/dashboard-shell.tsx` | `DashboardShell`, `selectMerchant` | 23–77 | layout → access query + URL selection | user,memberships,merchant query → MerchantContext | ไม่มี direct DB; API revalidation → keyed child tree |

## การสร้าง ID, Owner และ isolation

Merchant.id ใช้ Prisma `@default(uuid())` (`schema.prisma:169–215`); slug ใช้ `randomUUID()` ใน service เป็นอีกค่าหนึ่ง ไม่ใช่ชื่อร้านและไม่ใช่ user ID `createWithTransaction` ใช้ Owner role ที่มี stable UUID แล้ว nested create MerchantUser พร้อม userId/roleId ใน transaction เดียว Unique `[merchantId,userId]` กันสมาชิกซ้ำในร้านเดียว ไม่จำกัด User ต่อหลายร้าน

Owner ได้ permission ทุก key ที่ประกาศ Staff ประเมิน `merchant.staffPermissions` ก่อน fallback role permissions; เฉพาะ chat.manage/products.manage/orders.read มีสิทธิ์ true สำหรับ Staff ส่วน store.edit/ai.configure/line.configure/staff.manage/billing.manage ไม่ถูกเปิดให้ Staff จาก JSON นี้ (`merchant-permissions.ts:5–51`) อย่าเทียบ `User.globalRole=merchant_user` กับ Owner ของร้าน

backend ตรวจ tenant ซ้ำ ไม่เชื่อ frontend: merchant/channel ใช้ path UUID, conversations ใช้ query merchantId ร่วม resource UUID; composite WHERE และ composite FK เชื่อม channel/customer/conversation/message ภายใน merchant เดียว ตัวอย่างจริง:

```ts
// merchants.module.ts:59–63
const membership = await this.prisma.merchantUser.findUnique({
  where: { merchantId_userId: { merchantId, userId } },
  select: { status: true, merchant: { select: merchantSelect }, role: { select: { name: true } } },
});
if (!membership || membership.status !== "ACTIVE") throw new NotFoundException("Merchant not found");
```

ตัวอย่าง request เชิงรูปแบบ:

```http
POST /api/merchants
Origin: <WEB_URL origin>
Content-Type: application/json
Cookie: chatto_session=<opaque-token>

{"shopName":"ร้านตัวอย่าง"}
→ 201 {"merchant":{"id":"<merchant-uuid>","shopName":"ร้านตัวอย่าง","slug":"<different-uuid>","status":"TRIAL",...}}

GET /api/merchants/<merchant-uuid>
→ 200 {"merchant":{...},"role":{...},"owners":[...]}
```

## Diagrams

```mermaid
sequenceDiagram
  actor U as Owner
  participant F as CreateMerchantForm
  participant C as MerchantsController
  participant S as MerchantsService
  participant D as PostgreSQL
  U->>F: submit shopName
  F->>C: POST /api/merchants (rewrite)
  C->>C: Origin + session + DTO validation
  C->>S: create(userId, shopName)
  S->>D: transaction role lookup/upsert
  S->>D: Merchant + Owner MerchantUser nested create
  D-->>S: generated merchant UUID
  C-->>F: 201 merchant
  F-->>U: /merchants/{id}
```

```mermaid
flowchart TD
  R[Request with merchantId] --> S{Valid active session?}
  S -->|no| E1[401]
  S -->|yes| M{Active membership for user and merchant?}
  M -->|no| E2[404]
  M -->|yes| P{Role and feature permission?}
  P -->|denied| E3[403]
  P -->|allowed| T[Scoped resource lookup with merchantId]
  T --> F{Resource in this tenant?}
  F -->|no| E4[404]
  F -->|yes| X[Execute with revision and locks for writes]
```

ER diagram รวมอยู่ [08](08-Database-Architecture.md) โดย MerchantUser เป็น associative entity สำหรับความสัมพันธ์หลายต่อหลาย

## Errors, Security และข้อจำกัด

UUID ผิดรูปแบบ 400 หรือ web notFound; ไม่มี session 401/login; ไม่มีสมาชิก 404; ไม่มี Owner/write permission 403; revision ซ้ำ 409 เฉพาะ API ที่ใช้ revision แต่ละ service มี authorization helper ต่างกัน จึงต้องอ่าน route จริง ไม่เหมารวม canonical helper กับทุก endpoint `StoreInformationService.authorize` เช็ก membership ACTIVE และ role name สำหรับ write แต่ไม่ตรวจ role.status แบบ canonical helper (ประเด็น consistency ใน [10](10-Security-Review.md))

`MerchantsService.createForOnboarding:71–82` มี helper ใช้ user lock/reuse membership แต่ POST onboarding store จริงเรียก StoreInformationService.create อย่าอธิบาย helper ที่ไม่ได้ถูกเรียกแทน flow จริง

## สิ่งที่ควรเข้าใจและคำถามสัมภาษณ์ 10 ข้อ

1. **User กับ Merchant ต่างกันอย่างไร?** ตัวบุคคลกับขอบเขตข้อมูลร้าน
2. **Owner อยู่ field ใด?** MerchantUser.roleId → Role ไม่ใช่ User.globalRole
3. **User มีหลายร้านได้อย่างไร?** membership หลาย row คนละ merchantId
4. **Merchant.id มาจาก frontend หรือไม่?** Prisma default UUID ฝั่ง backend
5. **slug กับ id เหมือนกันหรือไม่?** สร้างคนละ UUID
6. **merchantId ใน URL น่าเชื่อถือหรือไม่?** ต้องตรวจ session+membership+permission ทุกครั้ง
7. **ทำไมสร้างร้านใช้ transaction?** Merchant และ Owner membership ต้องสำเร็จร่วมกัน
8. **Duplicate shopName ถูกห้ามหรือไม่?** ไม่มี unique shopName ตาม schema
9. **Staff เปิด line.configure ได้จาก JSON หรือไม่?** helper จำกัด sensitive permissions
10. **เปลี่ยนร้านแล้วกัน cache เก่าปะปนอย่างไร?** scoped query keys, response identity check, keyed children และ cancel/clear ตาม session

## Traceability record (รูปแบบเต็ม)

File: `apps/api/src/modules/merchants.module.ts`  
Function: `MerchantsService.createWithTransaction`  
Lines: `84–97`  
Responsibility: สร้าง tenant พร้อม Owner membership เป็น atomic unit  
Called by: MerchantsService.create หรือ StoreInformationService.create  
Calls: role.findFirst/upsert; merchant.create nested merchantUsers  
Input: transaction/userId/shopName/information  
Output: merchantSelect  
Database impact: C Merchant/MerchantUser; optional C Role  
Next execution: controller response แล้วหน้า profile/onboarding ตาม caller  



---

## Document: 03-Merchant-Onboarding.md

# Phase 3 — Onboarding ที่ Implement จริง

## ภาพรวมและเหตุผล

Onboarding เป็นหน้ารวมความพร้อมที่อ่านข้อมูลจริงซ้ำ ไม่ใช่ wizard เก็บเลข step ใน localStorage และไม่มีตาราง OnboardingProgress จุดประสงค์คือให้ผู้ใช้ตั้งค่าร้าน, พิสูจน์ LINE และบันทึก AI policy ก่อนเปิดตอบอัตโนมัติ ลำดับจริงจาก `apps/api/src/modules/onboarding/onboarding-status.ts:1–25` คือ **account → session → store → line → context → activation**

## ตารางครบทุกขั้น

| Step / route / page | Component, input, state และ validation | Handler / API / DB | Completion / next |
|---|---|---|---|
| account | LoginPage, Google native form; state อยู่ OAuthAttempt/cookie | Google callback ตาม [01](01-Google-OAuth-Authentication.md) | เมื่อ status API ถูกเรียกด้วย session ถูกต้อง confirmations[0]=true; ไม่มี `/onboarding/account` form |
| session | ไม่ใช่ form แยก | session.profile ก่อน status | confirmations[1]=true; ไม่มี `/onboarding/session` form |
| store `/onboarding/store`, `app/onboarding/store/page.tsx:10–21` | StoreInformationForm: shopName, businessCategory, operatingHours บังคับ; description/phone/email/address optional; useState values/errors/busy/conflict, pending ref, requestId ref; trim/max/phone/email/hours validation | save `store-information-form.tsx:30–65`; POST `/api/onboarding/store` ถ้ายังไม่มี store หรือ PATCH `/api/merchants/:id/information` พร้อม revision; Merchant + MerchantUser + optional KnowledgeBaseDocument | hasOwner, Merchant ACTIVE/TRIAL, ชื่อ/หมวด/เวลาทำการ nonempty<=255; กลับ `/onboarding?merchantId=...&saved=store` |
| line `/onboarding/line`, `app/onboarding/[step]/page.tsx:27–30` | LineConnectionSetup → LineConnectionForm; 3 credential inputs; password visibility, generation/abort/pending guard | GET/PUT line-channel + POST verify; Channel encrypted storage; signed webhook ต่อจาก LINE Console | credential+webhook proof ครบและ CONNECTED; link context แสดงเมื่อ connected; ดู [04](04-LINE-OA-Integration.md) |
| context `/onboarding/context`, dynamic page:32–35 | AiContextSettingsPage; assistantName,pronoun,tone,language,useEmoji,responseLength,capabilities,rules,fallbackBehavior; settings state; validation/Owner guard | submit → normalize settings → saveMerchantAiSettings PATCH `/api/merchants/:id/ai-settings`; AiSetting upsert, MerchantAiRule replace/update | ต้องมี persisted AiSetting และ name/language/tone/fallback valid; success ไป `/onboarding/activation?merchantId=...` |
| activation `/onboarding/activation`, dynamic page:37–39 | ActivationPage + useMerchantActivation; readiness/loading/pending/error/confirmed state; checkbox required | GET activation/readiness; POST activation `{}` → MerchantActivationService.activate; AiSetting + AiActionLog | persisted aiEnabled+aiActivatedAt และ prerequisites ทั้งหมด; success `/dashboard?merchantId=...&activation=success` |

Capabilities ที่บันทึกเป็น policy ไม่ได้พิสูจน์ว่าทุกความสามารถมี data source พร้อม โดยเฉพาะราคา/stock/promotion ใน overview ยังไม่ใช่ commerce flow ที่สมบูรณ์

## Call chain และ Source traceability

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | DB impact / Next execution |
|---|---|---|---|---|---|
| `apps/web/lib/onboarding.ts` | `getOnboardingStatus` | 24–37 | server pages → session cookie/internal API/no-store | optional merchantId → OnboardingStatus | API reads → SSR redirect/render |
| `apps/api/src/modules/onboarding/onboarding.controller.ts` | status/store handlers | 26–41 | GET status / POST store → sessions, service, Origin | merchantId/body → status/store | R / create via StoreInformation → web |
| `apps/api/src/modules/onboarding/onboarding.service.ts` | `status` | 12–41 | controller → findForUser/findOwners/loadActivationReadiness/buildOnboardingProgress | userId/merchantId → memberships,merchant,role,steps,progress | อ่าน readiness tables; ไม่เขียน progress → page |
| `apps/api/src/modules/onboarding/onboarding-status.ts` | `buildOnboardingProgress` | 12–25 | status → pure ordered prerequisite calculation | four booleans → completed/current/pending | ไม่มี → serialized status |
| `apps/api/src/modules/store-information/store-information.service.ts` | `storeInformationReady`, `create`, `update` | 13–18,62–101 | readiness/POST/PATCH → authorization/transaction/FAQ helper | DTO/user/merchant → store info | merchant/membership/knowledge/logs → overview |
| `apps/web/components/onboarding/ai-context-settings.tsx` | `AiContextSettingsPage` submit | 36–90 | dynamic page → normalization/API | settings form → saved response | ผ่าน API upsert settings/rules → activation |
| `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts` | `canActivate` | 13–32 | settings routes → session/Origin/raw body allowlist | request → authorized identity | reads session → controller |
| `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts` | `read`, `update`, `getSettingsForMerchant` | 18–101 | controller → Owner authorize/lock/upsert/scoped rule IDs | policyRevision+optional fields → settings/configured/revision/canEdit | R/C/U/D policy and rules → activation page |

รายละเอียด activation ใน [05](05-Onboarding-Completion.md) และ field mapping ใน [08](08-Database-Architecture.md)

## Request/Response และ Code

```json
{
  "shopName": "ร้านตัวอย่าง",
  "businessCategory": "fashion",
  "operatingHours": "จ.–ศ. 09:00–18:00",
  "description": "",
  "phone": "",
  "email": "",
  "address": "",
  "requestId": "<client-generated-uuid>"
}
```

## Traceability record (รูปแบบเต็ม)

File: `apps/api/src/modules/onboarding/onboarding.service.ts`  
Function: `OnboardingService.status`  
Lines: `12–41`  
Responsibility: เลือก authorized merchant แล้วคำนวณ ordered progress  
Called by: OnboardingController.status  
Calls: findForUser/findOwners/storeInformationReady/loadActivationReadiness/buildOnboardingProgress  
Input: userId/optional merchantId  
Output: memberships/merchant/role/steps/progress/complete/capabilities  
Database impact: R membership/store/channel/settings/product/FAQ; ไม่มี progress write  
Next execution: web getOnboardingStatus → render current step/redirect  


POST store คืน `{merchant:{...information fields,informationRevision},faqs:[...],canEdit:true}` ถ้าแก้ร้านเดิมเปลี่ยน requestId เป็น `revision` ล่าสุด PATCH update เพิ่ม revision; optional FAQ ใน DTO/backend ยังอยู่ แต่ **form onboarding ปัจจุบันไม่มี FAQ/catalog upload UI และไม่ส่ง faqs** จึงไม่ควรอ้างภาพ mockup เก่าเป็น implementation ปัจจุบัน

```ts
// onboarding-status.ts:13–24 — ส่วนสำคัญ
const confirmations = [true, true, readiness.store, readiness.line, readiness.context, readiness.activation];
// completed ต้องผ่าน prerequisitesComplete ด้วย
const completed = prerequisitesComplete && confirmations[index];
// สูตรจริงหลัง map
// progress: Math.round(completedSteps / ONBOARDING_STEP_IDS.length * 100)
```

`index` และ `prerequisitesComplete` ในตัวอย่างอยู่ภายใน map ของ implementation ไม่ใช่ snippet ที่รัน standalone ได้ Response status ตัวอย่างหลัง login และยังไม่มีร้าน: `merchant:null,completedSteps:2,progress:33,complete:false,steps:[account completed,session completed,store current,line pending,context pending,activation pending]` controller เพิ่ม `user` จาก session ให้ response

## Refresh, Back, Skip และ URL protection

Refresh/login ใหม่เรียก status แล้วคำนวณจาก DB จึงกลับมาทำต่อได้ถ้าข้อมูลยังครบ หาก pause AI หรือ disconnect LINE ขั้นที่เคยผ่านจะย้อนสถานะตามข้อมูล ไม่ใช่ flag completed ถาวร

`app/onboarding/[step]/page.tsx:14–26` รับเฉพาะ line/context/activation, pending step redirect overview ยกเว้น activation อนุญาตเปิด final review ขณะ context เป็น current ได้ แต่ POST activate ยัง revalidate ฝั่ง backend Store page เป็นหน้าแก้ข้อมูลที่เปิดได้ ไม่บังคับเดิน wizard อย่างเดียว

ปุ่ม Back ใช้ href กลับ overview พร้อม merchantId; context Skip (`ai-context-settings.tsx:26–34`) push backHref โดยไม่บันทึก ส่วน store Skip (`store-information-form.tsx:94`) เรียก save จึงยังบังคับข้อมูลพื้นฐาน ไม่มีเส้นทาง Skip LINE ที่ทำให้ readiness ผ่านได้ FAQ/product/contact optional; LINE/context/activation required สำหรับ complete flow แม้ Dashboard เปิดเพื่อดู incomplete state ได้

`StatusRefresh` (`apps/web/components/onboarding/status-refresh.tsx`) refresh หน้าเป็นช่วงเมื่อมองเห็นและเมื่อ focus; LineConnectionForm แยก poll pending ทุก 5 วินาที อย่าสับสนกับ progress autosave

## State diagram

```mermaid
stateDiagram-v2
  [*] --> Account
  Account --> Session: valid Google identity and app session
  Session --> Store: authenticated status request
  Store --> Line: required store fields and Owner exist
  Line --> Context: credentials plus signed webhook proof
  Context --> Activation: persisted valid AI settings
  Activation --> Dashboard: activate rechecks all readiness
  Dashboard --> Activation: AI paused
  Dashboard --> Line: LINE disconnected
  Activation --> Context: incomplete context review
```

## Errors / Security / สิ่งที่ควรเข้าใจ

400 DTO invalid, 401 session invalid, 403 non-Owner write, 404 unknown/unowned merchant, 409 information/policy revision conflict หรือร้านแรกมี membership แล้ว UI ต้อง reload latest แทนเขียนทับ `policyRevision` optional ใน backend และ onboarding form **ไม่ได้ส่ง revision** เพราะ `apps/web/lib/ai-context-settings.ts:30–46` ตัด field นี้ตอน settingsForForm และไม่เติมกลับใน aiContextPayload จึงมีช่องว่าง stale-save ของ context form ตาม S1 ใน Security แม้ backend รองรับ version check

global whitelist ไม่ใช่ authorization; settings guard ตรวจ raw keys ก่อน whitelist เพื่อไม่ให้ metadata/tenant fields ถูกเงียบแล้วผู้เรียกเข้าใจผิด Scope เป็น user+merchant; server ห้าม client เปลี่ยน merchant ผ่าน body Rules ID ต้องเป็นของ AiSetting ร้านนั้นก่อน update/delete

## คำถามสัมภาษณ์ 10 ข้อ

1. **มี step กี่ขั้น?** 6; account/session เป็น computed confirmations
2. **Progress เก็บตารางไหน?** ไม่มีตาราง progress แยก อ่าน domain data
3. **Refresh รู้ step เดิมอย่างไร?** GET status คำนวณใหม่
4. **Later-ready data ข้าม step ได้หรือไม่?** buildOnboardingProgress บังคับ prerequisites
5. **Skip store ข้าม validation ได้หรือไม่?** ไม่ได้ เรียก save เดียวกัน
6. **Context Skip บันทึกหรือไม่?** ไม่บันทึก กลับ overview
7. **FAQ จำเป็นหรือไม่?** ไม่จำเป็นต่อ readiness
8. **ทำไมต้องมี revision?** ป้องกัน stale form เขียนทับข้อมูลใหม่
9. **เปิด activation URL ได้แปลว่าเปิด AI ได้หรือไม่?** ไม่ได้ backend rechecks
10. **ทำไม complete ย้อนกลับได้?** เป็นสถานะความพร้อมปัจจุบัน ไม่ใช่ประวัติ wizard สำเร็จถาวร

## Save sequence ของ store/context

```mermaid
sequenceDiagram
  actor O as Owner
  participant F as Onboarding form
  participant A as Feature controller and service
  participant D as PostgreSQL
  O->>F: edit and submit
  F->>F: validate and prevent duplicate pending submit
  F->>A: store POST/PATCH or AI settings PATCH
  A->>A: session Origin DTO Owner checks
  A->>D: lock and scoped write transaction
  D-->>A: persisted data and revision
  A-->>F: JSON saved state
  F-->>O: overview or activation route
```



---

## Document: 04-LINE-OA-Integration.md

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



---

## Document: 05-Onboarding-Completion.md

# Phase 5 — Completion และการเปิด AI

## ภาพรวมและเหตุผล

ขั้นสุดท้ายเปิดสิทธิ์ตอบอัตโนมัติของร้านอย่างชัดเจน มีการยืนยันใน UI และตรวจความพร้อมซ้ำใน transaction หลักฐานสำเร็จอยู่ที่ `AiSetting.aiEnabled`, `aiActivatedAt`, `aiActivatedByUserId` และ `AiActionLog` **ไม่มี API `/onboarding/complete` และไม่มี `Merchant.onboardingCompletedAt`** Merchant.status ไม่ถูกเปลี่ยนจาก TRIAL เป็น ACTIVE ในขั้นนี้

## เงื่อนไขจาก Source

`apps/api/src/modules/merchant-activation/activation-readiness.ts:11–46` คืน 4 checks:

| Check | เงื่อนไข |
|---|---|
| store | Owner มีอยู่, Merchant ACTIVE/TRIAL, shopName/category/hours ถูกต้องตาม storeInformationReady |
| line | canonical LINE platform active เพียงหนึ่งตัว, active channel เพียงหนึ่ง, CONNECTED/isConnected, numeric externalChannelId, revision>0, encrypted secret/token, credentialsVerifiedAt,webhookVerifiedAt,lineBotUserId,lineClaimedAt ครบ |
| knowledge | เท่ากับ storeReady; product/FAQ count เป็นข้อมูลประกอบ มีศูนย์ได้ |
| aiContext | ต้องมี AiSetting จริงใน DB; botName valid<=80, language th/en, tone และ fallback อยู่ enum ที่แอปยอมรับ |

`ready = every(check.ready)` ต่างจาก `aiEnabled = settings.aiEnabled && settings.aiActivatedAt` readiness helper ไม่มี write หรือ provider call ไม่ตรวจ availability ของ Ollama/model/AI service และไม่ตรวจ LINE_REPLY_ENABLED ณ จุดนี้ ดังนั้นป้าย AI เปิดอยู่ไม่รับรองว่า inference และ outbound message สำเร็จได้ทุกขณะ

## Source traceability และ Execution

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | Database impact / Next execution |
|---|---|---|---|---|---|
| `apps/web/components/onboarding/activation-page.tsx` | `ActivationPage`, submit | 34–88 | step route → useMerchantActivation, checkbox | merchantId/confirmed → mutation/navigation | API mutation → Dashboard |
| `apps/web/hooks/use-merchant-activation.ts` | `refresh`, `change` | 14–44 | UI → readActivation/activateMerchant/pauseMerchant | merchant/enabled → readiness/bool | API → update query/readiness or error |
| `apps/web/lib/merchant-activation-api.ts` | request/readActivation/activateMerchant/pauseMerchant | 18–34 | hook → fetch same-origin/no-store | UUID/body{} → typed JSON | ไม่มี direct DB → controller |
| `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | `canActivate` | 9–22 | activation routes → session/Origin/raw payload validation | request → authenticated identity | session read → controller |
| `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts` | readiness/activate/pause | 5–20 | routes → service | merchant UUID/user → readiness/result | service → JSON |
| `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | `readinessIn`, `readiness` | 20–30 | reads → Owner existence/helper | authorized merchant → checks | R Merchant/Owner/Channel/AiSetting/Product/KnowledgeBaseDocument → UI |
| ไฟล์เดียวกัน | `writeAccess`, `activate`, `deactivate` | 32–66 | write → merchant-line/merchant locks, membership lock, authorize, readiness | user/merchant → success flags/timestamp | U AiSetting/C AiActionLog → success route |

1. UI โหลด readiness; ต้องเป็น Owner, ready, ยังไม่ enabled, ไม่ loading/pending และติ๊ก confirmed จึงกดเปิดได้
2. ส่ง POST activation `{}` ข้อมูล aiEnabled/merchant ใน body ไม่ได้รับอนุญาต guard ไม่รับ query หรือ nonempty body
3. `writeAccess` lock ลำดับ merchant-line → merchant → membership/user/role rows แล้ว authorize Owner/merchant state
4. `activate` โหลด readiness ใหม่ ไม่เชื่อ readiness ที่ browser เคยอ่าน ถ้าไม่ครบ 409 `MERCHANT_NOT_READY` พร้อม checks
5. ถ้าเปิดแล้วคืน `alreadyEnabled:true` ไม่สร้าง activation/log ซ้ำ ถ้ายังไม่เปิด update enabled/actor/time และ log `AI_ACTIVATED` ใน transaction เดียว
6. epoch timestamp ใหม่อย่างน้อยเก่าบวก 1ms ช่วยให้ downstream ปฏิเสธงาน AI จากก่อน pause/resume
7. hook ตรวจ success และ enabled จาก response; step6 ใช้ `refreshAfter:false` ไม่รอ GET เพิ่มก่อนนำทาง; router.replace `/dashboard?merchantId=...&activation=success`
8. pause ใช้ DELETE และตั้ง false พร้อม AI_DEACTIVATED log ไม่ล้าง activatedAt; รอบ activate ถัดไปได้ epoch ใหม่

## Code / Request / Response

```ts
// merchant-activation.service.ts:45–48
const readiness = await this.readinessIn(db, merchantId);
if (!readiness.ready) throw new ConflictException({ code: "MERCHANT_NOT_READY", message: "Merchant is not ready for AI activation.", checks: readiness.checks });
if (readiness.aiEnabled) return { success: true, aiEnabled: true, alreadyEnabled: true, activatedAt: readiness.activatedAt };
```

```http
GET /api/merchants/<merchant-uuid>/activation/readiness
→ 200 {"merchantId":"<uuid>","ready":true,"aiEnabled":false,"activatedAt":null,"checks":{...},"channel":{...},"aiSummary":{...}}

POST /api/merchants/<merchant-uuid>/activation
Origin: <WEB_URL origin>
Cookie: chatto_session=<opaque-token>
Content-Type: application/json

{}
→ 200 {"success":true,"aiEnabled":true,"alreadyEnabled":false,"activatedAt":"<ISO timestamp>"}
```

## Diagram

```mermaid
sequenceDiagram
  actor O as Owner
  participant P as ActivationPage
  participant A as Activation API
  participant D as PostgreSQL
  O->>P: review checks + confirm
  P->>A: GET readiness
  A->>D: membership + readiness reads
  A-->>P: ready / checks
  O->>P: activate
  P->>A: POST activation {}
  A->>D: lock + reauthorize + recheck
  alt not ready
    A-->>P: 409 MERCHANT_NOT_READY
  else ready
    A->>D: update AiSetting + insert audit log
    A-->>P: success + activation epoch
    P-->>O: Dashboard navigation
  end
```

## Route protection, errors และ Security

Dashboard layout ตรวจ User session และอย่างน้อยหนึ่ง membership แต่ **ไม่ได้บังคับ complete** ผู้ใช้จึงเปิด Dashboard ด้วย incomplete settings ได้พร้อมสถานะจริง/ข้อความที่ยังไม่พร้อม ถือเป็นพฤติกรรมที่มีใน code ไม่ใช่หลักฐาน auth bypass หาก skip LINE จะ complete ไม่ได้และ activate 409 แต่ยังดู Dashboard ของร้านที่มีสิทธิ์ได้

readiness เป็น snapshot; mutation rechecks ใน transaction ป้องกันเปลี่ยน LINE/ข้อมูลร้านระหว่างหน้า review กับกดเปิด การล็อกไม่ได้รับรอง provider availability หลัง commit หาก DB error ที่ไม่ใช่ HttpException ถูกแปลง 503 คงที่; P2034 เป็น 409 ไม่มี application fixes ในรายงานนี้

## สิ่งที่ควรเข้าใจและคำถามสัมภาษณ์ 10 ข้อ

1. **Complete บันทึก field ไหน?** derived progress; activation บันทึก AiSetting และ log
2. **Merchant เปลี่ยนเป็น ACTIVE หรือไม่?** ไม่เปลี่ยนใน activate
3. **Product/FAQ ศูนย์เปิดได้หรือไม่?** ได้ถ้า checks อื่นครบ
4. **LINE credentials valid อย่างเดียวพอหรือไม่?** ยังต้อง signed webhook proof
5. **ready กับ aiEnabled ต่างกันอย่างไร?** ความพร้อม config เทียบกับ Owner เปิดใช้งานแล้ว
6. **POST ซ้ำทำอะไร?** revalidate แล้วคืน alreadyEnabled หากพร้อมและเปิดแล้ว
7. **ทำไม timestamp monotonic?** invalidate งานค้างจาก epoch เก่า
8. **Pause ล้างวันที่เปิดหรือไม่?** ไม่ล้าง
9. **ป้าย AI ทำงานรับรอง model online หรือไม่?** ไม่รับรอง เป็น DB activation state
10. **Dashboard เปิดก่อน complete ได้หรือไม่?** ได้ แต่การตอบอัตโนมัติมีกฎ readiness/activation ของตนเอง

## Traceability record (รูปแบบเต็ม)

File: `apps/api/src/modules/merchant-activation/merchant-activation.service.ts`  
Function: `MerchantActivationService.activate`  
Lines: `42–55`  
Responsibility: revalidate readiness และเปิด AI ของร้าน  
Called by: MerchantActivationController.activate  
Calls: writeAccess/readinessIn/aiSetting.update/aiActionLog.create  
Input: userId/merchantId; client command{}  
Output: success/aiEnabled/alreadyEnabled/activatedAt  
Database impact: transaction U AiSetting + C AiActionLog + policy trigger หากเปลี่ยนจริง  
Next execution: useMerchantActivation.change → ActivationPage.confirmActivation → Dashboard  



---

## Document: 06-Dashboard-Initialization.md

# Phase 6 — Dashboard Initialization

## ภาพรวมและเหตุผล

Dashboard ใช้ Next Server Component ตรวจ session/membership ก่อน แล้ว hydrate client components ที่อ่านข้อมูลจริงผ่าน TanStack Query เพื่ออัปเดต inbox/status โดยไม่โหลดหน้าใหม่ ไม่มี initial AI generation, order/sales API หรือ Google profile fetch อีกครั้งใน render นี้

## Source traceability

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | Database impact / Next execution |
|---|---|---|---|---|---|
| `apps/web/app/dashboard/layout.tsx` | DashboardLayout | 12–26 | Next route → getCurrentUser/getMyMerchants | cookie → providers/shell หรือ redirect | R AuthSession/User/MerchantUser ผ่าน API → hydration |
| `apps/web/app/dashboard/page.tsx` | DashboardPage | 3–5 | route → MerchantOwnerDashboard | ไม่มี → root view | ไม่มี direct DB → client queries |
| `apps/web/app/dashboard/providers.tsx` | DashboardProviders/suspend/refreshActivation | 24–53 | layout → QueryClientProvider/session context | userId → shared client/session | ไม่มี → query subscriptions |
| `apps/web/components/dashboard/dashboard-shell.tsx` | DashboardShell/selectMerchant | 23–77 | layout → membership query/selection/Sidebar/TopNavbar | memberships + URL → selected context | revalidate merchants → children |
| `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | MerchantOwnerDashboard | 14–49 | page → readiness/inbox/issues hooks | selected merchant → dashboard sections | อ่าน API ต่าง ๆ → overview/Mini Chat |
| `apps/web/components/dashboard/store-profile.tsx` | StoreProfile | 10–25 | Sidebar → useStoreProfile | merchant → OA name/avatar/fallback | profile GET อาจ cache write → Sidebar |
| `apps/web/hooks/use-dashboard-readiness.ts` | useDashboardReadiness | 8–26 | TopNavbar+page → readActivation | scoped merchant → readiness state | readiness reads → AI/LINE indicators |
| `apps/web/hooks/use-conversation-inbox.ts` | useConversationInbox/useConversationHistory | 26–67 | page/Mini Chat → getInbox/getInboxHistory | merchant/search/cursor/room → normalized pages | read rooms/messages + schedule profile refresh → chat |
| `apps/web/components/dashboard/conversation-inbox.tsx` | HistoryPanel/ConversationSummary/ConversationInbox | 26–115 | feed → first/selected room, history/management detail | room → messages,notes/issue/controls | API reads → workspace |
| `apps/api/src/modules/conversations/conversations.service.ts` | list/history | 26–97 | ConversationsController → requireMerchantPermission/scoped SQL/profile.schedule | user/merchant/cursor/room → items/cursor | R rooms/messages; conditional customer cache refresh → JSON |
| `apps/api/src/modules/conversations/conversation-management.service.ts` | member/room/detail/issues | 19–35,69–98,303–326 | management controller → tenant joins/RepeatableRead | user/merchant/room/status → detail/issues | R member/customer/ticket/note/preference → UI |

## Fetching order จริง

| ลำดับเชิง dependency | Request (browser `/api`; SSR เรียก backend โดยตรง) | เงื่อนไข / Component / data |
|---|---|---|
| S1 | GET `/auth/profile` | getCurrentUser ใน server layout; user/session invalid → login |
| S2 หลัง S1 | GET `/merchants` | getMyMerchants; ไม่มี membership → onboarding |
| C1 หลัง hydration | GET `/api/merchants` | DashboardShell revalidation ใช้ SSR memberships เป็น initialData; poll5s/focus |
| C2 ทำขนานเมื่อเลือกร้าน | GET `/api/merchants/:id/line-channel/profile` | Sidebar StoreProfile; OA cached displayName,picture,basicId; stale5min/gc0 |
| C3 ทำขนาน | GET `/api/merchants/:id/activation/readiness` | TopNavbar และ MerchantOwnerDashboard ใช้ shared key จึง deduplicate; poll15s/stale3s |
| C4 ทำขนาน | GET `/api/conversations?merchantId=...&limit=20` | เฉพาะ chat permission; inbox list; search debounce300ms/filter/cursor; poll5s |
| C5 ทำขนาน | GET `/api/conversations/management/issues?merchantId=...&status=all&page=1&pageSize=15` | เฉพาะ chat permission; counts และ top3 issues; poll5s |
| C6 หลัง C4 มีห้อง | GET `/api/conversations/:conversationId/messages?merchantId=...&limit=50` | Mini Chat เลือกห้องแรก/ที่เลือก; history/cursor; poll5s |
| C7 หลังเลือกห้อง | GET `/api/conversations/management/:conversationId?merchantId=...` | permissions/assignee/notes/latest issue/favorite; HistoryPanel และ Summary shared key |

ลำดับ C2–C5 เป็น partial order ไม่รับประกัน network waterfall แบบตายตัว ถ้าหลายร้านและไม่เลือกร้านจะไม่มี selected-merchant feature calls; ถ้าไม่มีห้องจะไม่มี C6/C7 Retry/focus/poll ทำให้จำนวน request จริงมากกว่า unique endpoints นี้ได้ GET merchants ใช้ซ้ำทั้ง SSR/client จึงนับเป็น endpoint เดียวใน inventory

API ที่ **ไม่เรียกตอน root Dashboard โหลดครั้งแรก**: management/stats (All Chat ใช้), legacy conversations/messages/latest, management POST actions, AI settings/faqs/support/playground, merchant store-edit/staff endpoints, LINE configure/verify/disconnect, AI inference และ outbound LINE reply/push

## DB → UI และ cached external reads

| Data | Source จริง | แสดงที่ |
|---|---|---|
| user.name/email/role | User + MerchantUser/Role | Navbar/profile menu |
| shopName | Merchant | selector/fallback profile/chat merchant label |
| OA displayName/picture | Channel verified profile fields; conditional LINE GET bot/info | Sidebar StoreProfile; รูป fail fallback initials |
| connected / aiEnabled | activation readiness จาก DB proofs/settings | connection note / AiRuntimeStatus |
| customer/avatar/last message/unread | Customer/Conversation/Message/ConversationPreference | conversation list |
| thread messages | Message รวม canonical/historical threads แบบ scoped | Mini Chat HistoryPanel |
| issues/counts | HandoverTicket join same-tenant canonical conversation/customer/member | CustomerIssues + waiting count |
| notes/favorite/assignee | ConversationNote/ConversationPreference/MerchantUser | Mini Chat summary/control data |
| sales/orders/trend | unavailable/null series ไม่ใช่ external API | metric เป็น `—`, chart ว่าง และ orders Coming Soon |

StoreProfile GET อาจขอ LINE bot/info และเขียน profile lease/cache (`merchant-line.service.ts:107–151`); inbox/history schedule customer profile GET `/v2/bot/profile/:userId` แล้วเขียน Customer cache เมื่อหมดอายุ (`line-customer-profile.service.ts:19–79`) จึงไม่ถือ authenticated GET ทุกตัวเป็น read-only ต่อฐานข้อมูล

## State, cache, merchant switching และ errors

QueryClient ผูก userId ที่ providers key; suspend บน 401 หรือ logout cancel ทุก query และ clear cache; unmount clear; feature keys รวม userId+merchantId(+conversation/search/filter) ไม่ใช่ merchant-independent shared key response บาง hook ตรวจ returned merchantId ซ้ำ (`use-store-profile.ts:13–15`, readiness hook)

selectMerchant ตรวจ id อยู่ใน memberships, set merchantId ใน URL, ล้าง activation/preview/conversation/issue/status/page/pageSize/filter/search/view, ใช้ transition และระหว่างเปลี่ยนซ่อน selected/children หลังเปลี่ยน keyed inbox reset room/search; backend ตรวจสิทธิ์ใหม่ทุก feature request cached list ไม่มีอำนาจอนุญาตแทน DB

Loading/readiness error มีข้อความ retry; invalid selection เตือนให้เลือกใหม่; denied chat ไม่เรียก inbox/issue queries; membership revalidation error ซ่อน memberships; session invalid suspend data อย่าคิดว่าการซ่อน Sidebar เพียงอย่างเดียวคือ authorization

## Code และตัวอย่าง response

```ts
// merchant-owner-dashboard.tsx:21–24
const canChat=selected?.role.name==="Owner"||selected?.permissions?.["chat.manage"]===true;
const feed = useConversationInbox(canChat?merchantId:null, search);
const issues = useCustomerIssues(canChat?merchantId:null, "all", 1, 15);
```

รูปแบบตัวอย่าง: inbox `{items:[{conversationId,customerId,displayName,pictureUrl,lastMessageAt,...}],nextCursor:null}`; detail `{merchantId,conversationId,status,controlRevision,customer,favorite,assignee,members,notes,issue,permissions}`; issues `{merchantId,counts,total,page,pageSize,pages,items}` ไม่มี customer/order rows ถูกสร้างจากการแสดง empty state

## Sequence diagram

```mermaid
sequenceDiagram
  actor U as Browser
  participant W as Dashboard server layout
  participant C as Client providers and hooks
  participant A as Nest API
  participant D as PostgreSQL
  participant L as LINE
  U->>W: /dashboard?merchantId=...
  W->>A: GET auth/profile then merchants
  A->>D: session and membership reads
  W-->>U: SSR shell + initial memberships
  U->>C: hydrate
  par access revalidate
    C->>A: GET merchants
  and selected tenant profile/readiness
    C->>A: GET line-channel/profile and activation/readiness
  and chat permission
    C->>A: GET conversations and management/issues
  end
  A->>D: scoped reads
  opt profile cache due
    A->>L: bot/info or customer profile
    A->>D: conditional scoped cache update
  end
  A-->>C: tenant data
  C->>A: first room history + management/detail
  A->>D: scoped room/message/detail reads
  A-->>C: messages and permissions
  C-->>U: render Mini Chat and status
```

## Security และสิ่งที่ควรเข้าใจ

root Dashboard ไม่บังคับ onboarding.complete; Session+membership ยังจำเป็น Readiness ป้าย AI เป็น enabled flag พร้อม timestamp ไม่ใช่ health check ของ model การเปิดหน้าไม่เรียก AI ตอบหรือส่ง LINE และ Mini Chat initial load ไม่ POST markRead โดยอัตโนมัติ พฤติกรรม All Chat อาจต่างกัน ต้องอ่านหน้าที่ถูกใช้งานจริง ไม่ใช้ legacy `dashboard-overview.tsx` แทน default MerchantOwnerDashboard

## คำถามสัมภาษณ์ 10 ข้อ

1. **SSR ทำอะไรบ้าง?** ตรวจ user และ membership แล้วสร้าง initial shell
2. **CSR อ่านอะไรเพิ่ม?** profile/readiness/inbox/issues และห้องแรก
3. **ทำไมบาง GET เขียน DB?** best-effort persisted profile lease/cache
4. **Readiness ถูกเรียกสอง component จะยิงซ้ำเสมอหรือไม่?** shared key ช่วย deduplicate
5. **Poll5s คือ WebSocket หรือไม่?** ไม่ใช่ periodic HTTP query
6. **Dashboard สั่ง model generate ตอนโหลดหรือไม่?** ไม่สั่ง
7. **เปลี่ยนร้านเก็บที่ไหน?** URL query + selected context
8. **คีย์ cache ต้องมีอะไร?** user/merchant/resource/query parameters ตาม feature
9. **Orders มาจาก API ไหน?** default view ยัง unavailable ไม่มี initial order API
10. **Mini Chat โหลดแล้ว mark read หรือไม่?** ไม่เห็น POST markRead ใน initial root flow นี้

## Traceability record (รูปแบบเต็ม)

File: `apps/web/components/dashboard/merchant-owner-dashboard.tsx`  
Function: `MerchantOwnerDashboard`  
Lines: `14–49`  
Responsibility: ประกอบ root dashboard จาก scoped live queries  
Called by: DashboardPage  
Calls: useDashboardMerchant/useDashboardReadiness/useConversationInbox/useCustomerIssues/ConversationInbox  
Input: merchant context/session/URL  
Output: React view ของ metrics/issues/Mini Chat/LINE note  
Database impact: ไม่มี direct DB; API reads และ profile-cache side effects ตามที่อธิบาย  
Next execution: เลือกห้องแล้ว load history/detail หรือเลือก merchant ใหม่  



---

## Document: 07-API-Endpoint-Inventory.md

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



---

## Document: 08-Database-Architecture.md

# Database Architecture และ Lifecycle

มี **25 models ที่เกี่ยวข้อง** จาก Prisma schema ทั้งหมด **36 models**: แกน flow23 models สำหรับ authentication, merchant/onboarding/readiness/LINE verification และ initial Dashboard รวม MerchantKnowledgeRevision ที่เปลี่ยนผ่าน trigger เพิ่ม **AiExecution กับ AiPlaygroundSession อีก2 models** เพราะ AuthSessionService.create ใช้ relation filters อ่านว่ามี audit references หรือไม่ก่อนลบ expired session (`auth-session.service.ts:23–24`) ไม่ได้สร้าง inference/playground จาก Login การนับนี้ไม่รวมทุก model ที่มี relation array และไม่รวม HandoverAssignment/vector/catalog/LINE Login ที่ไม่ได้ query ใน initial flow

## Model responsibility, tenant และ sensitive fields

| Model / mapped table | หน้าที่และ ownership | Field ที่ต้องเข้าใจ / sensitive |
|---|---|---|
| User / users | identity กลางหนึ่งคนหลายร้าน | googleId unique, email optional unique, googleVerifiedEmail/googlePictureUrl; passwordHash sensitive (Google flow ไม่สร้าง password), globalRole/status |
| AuthSession / auth_sessions | many sessions ต่อ User; global authentication | tokenHash unique SHA256, expiresAt; ห้ามใช้ raw cookie เป็น DB tokenHash |
| AiExecution / ai_executions | tenant execution/audit; ใน flow นี้เกี่ยวเฉพาะ predicate รักษา session audit FK | capabilityHash/policyIdentity/evidenceLedger sensitive; sessionAuthorityId+actorUserId NoAction; ไม่สร้างงาน inference ขณะ Login |
| AiPlaygroundSession / ai_playground_sessions | tenant+user+membership+authSession context; ใน flow นี้ตรวจ reference ตอน cleanup | history/pendingQuestion sensitive; FK NoAction; ไม่สร้าง playground ตอน Dashboard init |
| GoogleOAuthAttempt / google_oauth_attempts | flow ชั่วคราวยังไม่ผูก User/tenant | stateHash PK/browserHash; verifier+nonce เป็น sensitive temporary proof; expiresAt |
| Merchant / merchants | tenant root | UUID PK, slug unique, status TRIAL default; business/timeZone/publicContacts; informationRevision; onboardingRequestId unique; aiPolicyRevision |
| Role / roles | role catalog กลาง | name/status ไม่ unique ตาม Prisma; service stable Owner ID ช่วย concurrent creation |
| Permission / permissions | permission key catalog | key unique; ไม่ถือ globalRole แทน feature permission |
| RolePermission / role_permissions | role-permission N:M | unique roleId+permissionId, both cascade |
| MerchantUser / merchant_users | User–Merchant N:M membership | unique merchantId+userId; role restrict delete; status/customPermissions; customPermissions มีใน schema แต่ helper ใช้ merchant staffPermissions/role fallback |
| Platform / platforms | provider catalog กลาง | code unique; SQL canonical lower(trim(line)) uniqueness เพิ่ม |
| Channel / channels | many channels ต่อ Merchant, one active LINE ตาม partial index | encrypted access token/secret sensitive; numeric external ID; internal UUID; proof/revision/profile/claim timestamps |
| LineWebhookEvent / line_webhook_events | tenant/channel event dedup | webhookEventId unique (service hashes scoped channel+provider event); rawPayload เป็น JSON แต่ ingestion เก็บ metadata ที่คัดแล้ว |
| Product / products | tenant products; readiness count เท่านั้นใน flow นี้ | name/category/status; default DRAFT; ไม่สร้างสินค้า/order ตอน activate |
| KnowledgeBaseDocument / knowledge_base_documents | tenant FAQ/store_profile | title/content sensitive store policy; status ACTIVE default; optional FAQ archive ไม่ใช่ hard delete |
| Customer / customers | customer identity ต่อ channel | unique channelId+externalUserId; PII email/phone/displayName/picture; profile refresh lease/failures |
| Conversation / conversations | tenant/customer/channel room; historical threads | controlRevision/assignedStaffId/mainConversationId/ownerType/status; assignedStaffId scalar ไม่มี relation FK ใน model นี้ |
| ConversationPreference / conversation_preferences | per tenant/room/member | composite PK merchantId+conversationId+merchantUserId; favorite/lastReadAt |
| ConversationNote / conversation_notes | internal notes tenant room/member | content<=4000; author restrict; UI ไม่ส่ง note ไป LINE |
| Message / messages | tenant room messages | content/metadata sensitive; receivedAt clock_timestamp for unread; senderId scalarไม่ใช่ enforced generic sender FK |
| AiSetting / ai_settings | 0..1 ต่อ Merchant ด้วย unique merchantId | botName/language/tone/rules/capability/fallback; aiEnabled false; activation actor SetNull |
| MerchantAiRule / merchant_ai_rules | many rules ต่อ AiSetting; tenant ผ่าน parent | text/order/enabled; delete settings cascades rules |
| AiActionLog / ai_action_logs | tenant audit | actor ใน inputJson ของ settings/activation logs; conversation/customer/prompt optional SetNull; execution relationมีอยู่แต่ไม่สร้าง inference ใน onboarding |
| HandoverTicket / handover_tickets | tenant issue ที่ Dashboard อ่าน | reason/summary/status/assignee; optional assigned member/admin SetNull; room/customer relationsเป็น single UUID จึง service ต้องตรวจ tenant joins |
| MerchantKnowledgeRevision / merchant_knowledge_revisions | 0..1 revision ต่อ Merchant | merchantId PK/FK cascade, BigInt nonnegative, trigger-driven revision |

## Type, defaults, cardinality, constraints และ cascade

อ่าน **field dictionary ที่คัดจาก schema จริงทุก field** ด้านท้าย: `String @db.Uuid` = PostgreSQL uuid, `String @db.VarChar(N)` = bounded text, `String @db.Text` = text, `Json` = JSON, `DateTime` = timestamp, `Decimal(p,s)` = fixed precision, `BigInt` = bigint, `?` = nullable, `[]` = relation collection `@map`/@@map เป็นชื่อ column/table จริง ไม่ใช่ชื่อ JSON response

UUID ส่วนใหญ่ Prisma @default(uuid()), createdAt now(), updatedAt @updatedAt; ข้อยกเว้น GoogleOAuthAttempt ใช้ stateHash PK, Preference composite PK, KnowledgeRevision ใช้ merchantId PK Session ไม่มี createdAt ใน model จึงห้ามสมมติว่ามี field นี้

Merchant→membership/channel/customer/conversation/message/settings/doc/product/log/ticket เป็น1:N (AiSetting constrained0..1); User→sessions/memberships เป็น1:N; MerchantUser เป็น associative table จึง User–Merchant เป็นN:M; Role→memberships และ Platform→channels เป็น1:N Cascade/Restrict/SetNull/NoAction ราย field อยู่ใน appendix ไม่ใช้คำว่า cascade ทุก relation เหมือนกัน

## SQL ที่ Prisma schema แสดงไม่ครบ

- `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql:6–31`: composite unique+FK merchant/channel/customer/conversation/product, NOT VALID ก่อนแล้ว VALIDATE ภายใน migration เดียวกัน ก่อน drop FK เก่า
- `20261003040000_line_active_constraints/migration.sql:23–44`: one active LINE/merchant, one claimed numeric OA, one claimed bot, numeric identity/proof checks และ canonical line platform unique
- proof check ใช้ **NOT VALID** (`31–40`) เพื่อคง legacy seeded row; row ใหม่/ที่ update ต้องถูกต้อง แต่ไม่ได้รับรอง legacy ทุก row จึง safeMetadata/runtime ยัง fail-closed กับ CONNECTED ที่ไม่มี proof
- `20261003040000_line_active_constraints/migration.sql:46–68`: trigger ห้ามย้าย merchant/platform/external identity ของ LINE channel และห้ามเปลี่ยน canonical platform code
- `20261128000100_local_knowledge_revision/migration.sql:21–86`: product/variant static fields หรือ documents เปลี่ยน→upsert/increment MerchantKnowledgeRevision; ไม่ bump จาก updatedAt-only และ price/stock-only
- `20261128000200_local_ai_execution_policy/migration.sql:133–180`: policy revision monotonic guard และ AiSetting/MerchantAiRule triggers increment Merchant.aiPolicyRevision รวม activation changes ไม่ใช่บรรทัด update revision ใน TypeScript อย่างเดียว
- directory prefix ของ migration bullets ที่ย่อคือ `apps/api/prisma/migrations/` การอ่าน migration เป็นหลักฐาน intended schema ไม่ใช่ยืนยัน deploy/live validation state รอบนี้

## Database lifecycle

| ช่วง | Create | Read | Update | Delete / archive |
|---|---|---|---|---|
| OAuth start | GoogleOAuthAttempt | config | — | expired attempts |
| OAuth callback | User ถ้าใหม่; AuthSession | attempt/User/email conflict; AiExecution/AiPlaygroundSession relation filters ก่อน cleanup | User verified profile; previous session expiry | consume attempt; expired sessions เฉพาะไม่มีสอง relation references |
| session/profile/logout | — | AuthSession/User | logout expiresAt | ไม่ hard-delete active audit-linked session |
| list/select merchant | — | MerchantUser/Role/Merchant/permissions | — | — |
| extra merchant create | Merchant/MerchantUser; Owner Role ถ้าไม่มี | Role | — | — |
| first store save | Merchant/MerchantUser; optional FAQ | memberships/requestId | initial informationRevision1 | — |
| store PATCH | store_profile document/log; optional FAQ | Owner/merchant/current revision | merchant fields/revision; doc; knowledge trigger | omitted active FAQ archives ถ้าส่ง faqs; undefined preserve |
| LINE configure | Channel ถ้าใหม่ | membership/platform/existing/revision/claim | encrypted fields; CONFIGURED/proof reset/revision | ไม่ delete channel |
| credential verify | — | encrypted channel + provider identity | WEBHOOK_PENDING or ERROR/proofs/claim/profile/revision | ไม่เก็บ ephemeral issued token |
| signed empty webhook | — | platform/channel/claim | CONNECTED/webhookVerifiedAt/revision | ไม่มี message/customer/event creation สำหรับ zero events |
| real customer event (extension) | dedup event/customer/room/message ตามที่ยังไม่มี | dedup/channel/control | last message/customer/control as applicable | ไม่ใช่การสร้าง fixture ในงานนี้ |
| context save | AiSetting/rules if new | ownership/settings/scoped rule IDs | settings/rules/order; policy trigger | removed rules hard delete when rules provided |
| readiness/status | — | store/channel/settings/product count/FAQ count/Owner | ไม่มี domain writes | — |
| activate/pause | AiActionLog ถ้าเปลี่ยนจริง | readiness/ownership/locks | AiSetting flag/epoch/actor + policy trigger | — |
| initial Dashboard | — | room/message/customer/tickets/preferences/notes/members | conditional Channel/Customer profile lease/cache จาก GET | ไม่ auto mark-read ใน Mini Chat initial path |
| disconnect | — | ownership/revision | clear secrets/proof/claim/profile, status, revision | เก็บ Channel row/history |

## ER Diagram จาก schema จริง

ภาพนี้เลือก relationships ที่เกี่ยว flow ไม่ใช่ทุก relation ใน schema โดยเฉพาะ HandoverTicket มี direct UUID FKs ส่วน service เพิ่ม tenant checks

```mermaid
erDiagram
  User ||--o{ AuthSession : sessions
  AuthSession o|--o{ AiExecution : audit_authority
  AuthSession ||--o{ AiPlaygroundSession : retained_session
  User ||--o{ MerchantUser : memberships
  Merchant ||--o{ MerchantUser : members
  Role ||--o{ MerchantUser : role
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : permission
  Merchant ||--o{ Channel : channels
  Platform ||--o{ Channel : provider
  Channel ||--o{ LineWebhookEvent : dedup
  Channel ||--o{ Customer : customers
  Merchant ||--o{ Product : products
  Merchant ||--o{ KnowledgeBaseDocument : knowledge
  Merchant ||--o| MerchantKnowledgeRevision : version
  Merchant ||--o| AiSetting : settings
  AiSetting ||--o{ MerchantAiRule : rules
  User o|--o{ AiSetting : activation_actor
  Customer ||--o{ Conversation : rooms
  Channel ||--o{ Conversation : tenant_channel
  Conversation o|--o{ Conversation : historical_threads
  Conversation ||--o{ Message : messages
  Conversation ||--o{ ConversationNote : notes
  MerchantUser ||--o{ ConversationNote : author
  Conversation ||--o{ ConversationPreference : preferences
  MerchantUser ||--o{ ConversationPreference : member
  Conversation ||--o{ HandoverTicket : issues
  Customer ||--o{ HandoverTicket : customer
  Merchant ||--o{ AiActionLog : audit
  User {
    uuid id PK
    string googleId UK
    string email UK
  }
  Merchant {
    uuid id PK
    string slug UK
    bigint aiPolicyRevision
  }
  Channel {
    uuid id PK
    uuid merchantId FK
    string externalChannelId
    string channelSecretEncrypted
    int credentialRevision
  }
  GoogleOAuthAttempt {
    string stateHash PK
    string browserHash
    string verifier
    string nonce
    datetime expiresAt
  }
```

GoogleOAuthAttempt ไม่มี User FK เพราะเกิดก่อนยืนยัน identity นี่เป็นเหตุผลที่แสดง entity แยกในภาพ

## Source traceability ของ schema/trigger

File: `apps/api/prisma/schema.prisma`  
Function: declarative Prisma models (ไม่มี runtime function ชื่อนี้)  
Lines: ranges ของแต่ละ model ใน appendix  
Responsibility: type/column/relation/index/default mapping  
Called by: Prisma generate/migrate และ PrismaClient query  
Calls: PostgreSQL constraints/defaults  
Input: persisted domain rows  
Output: typed client/schema contract  
Database impact: declaration; runtime CRUD มาจาก services ใน lifecycle table  
Next execution: transaction/SQL constraints/triggers

File: `apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql`  
Function: `chatto_bump_ai_policy_revision`  
Lines: 146–180  
Responsibility: bump policy revision ตาม settings/rules mutation  
Called by: AFTER triggers ของ ai_settings/merchant_ai_rules  
Calls: UPDATE merchants  
Input: OLD/NEW row และ TG_OP  
Output: trigger row; merchant revision increment  
Database impact: U Merchant ภายใน transaction เดียวกับ settings/activation  
Next execution: service อ่าน revision ใหม่แล้วตอบ client

## Field dictionary — exact Prisma declarations

คัดครบ 25 model definitions จาก source เป็นเอกสาร ไม่ใช่ DB dump ไม่มีข้อมูลผู้ใช้หรือ credentials จริง Relation arrays ที่อ้าง model นอกขอบเขตแสดงเพื่อรักษา schema ต้นฉบับ ไม่ได้เพิ่มใน count ส่วน AiExecution/AiPlaygroundSession ใช้เฉพาะ reference filters ก่อน cleanup session ใน flow นี้

### User (schema.prisma:106-130)

```prisma
model User {
  aiExecutions                  AiExecution[]
  id                            String               @id @default(uuid()) @db.Uuid
  name                          String               @db.VarChar(255)
  email                         String?              @unique @db.VarChar(255)
  passwordHash                  String?              @map("password_hash") @db.VarChar(255)
  googleVerifiedEmail           String?              @map("google_verified_email") @db.VarChar(255)
  googlePictureUrl              String?              @map("google_picture_url") @db.Text
  googleId                      String?              @unique @map("google_id") @db.VarChar(255)
  lineId                        String?              @unique @map("line_id") @db.VarChar(255)
  sessions                      AuthSession[]
  playgroundSessions            AiPlaygroundSession[]
  activatedAiSettings           AiSetting[]          @relation("AiActivationActor")
  globalRole                    String               @map("global_role") @db.VarChar(50)
  status                        UserStatus           @default(ACTIVE)
  merchantUsers                 MerchantUser[]
  handoverMessagesSent          HandoverMessage[]    @relation("HandoverMessageSenderUser")
  assignedChattoAdminTickets    HandoverTicket[]     @relation("HandoverTicketAssignedChattoAdmin")
  assignedAgentHandoverHistory  HandoverAssignment[] @relation("HandoverAssignmentAssignedAgent")
  assignedByHandoverHistory     HandoverAssignment[] @relation("HandoverAssignmentAssignedBy")
  createdAt                     DateTime             @default(now()) @map("created_at")
  updatedAt                     DateTime             @updatedAt @map("updated_at")

  @@map("users")
}
```

### AuthSession (schema.prisma:132-145)

```prisma
model AuthSession {
  aiExecutions AiExecution[]
  playgroundSessions AiPlaygroundSession[]
  id        String   @id @default(uuid()) @db.Uuid
  tokenHash String   @unique @map("token_hash") @db.VarChar(64)
  userId    String   @map("user_id") @db.Uuid
  expiresAt DateTime @map("expires_at")
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
  @@map("auth_sessions")
  @@unique([id, userId])
}
```

### GoogleOAuthAttempt (schema.prisma:147-156)

```prisma
model GoogleOAuthAttempt {
  stateHash   String   @id @map("state_hash") @db.VarChar(64)
  browserHash String   @map("browser_hash") @db.VarChar(64)
  verifier    String   @db.VarChar(128)
  nonce       String   @db.VarChar(128)
  expiresAt   DateTime @map("expires_at")

  @@index([expiresAt])
  @@map("google_oauth_attempts")
}
```

### Merchant (schema.prisma:169-215)

```prisma
model Merchant {
  aiPolicyRevision       BigInt                  @default(0) @map("ai_policy_revision")
  knowledgeRevision      MerchantKnowledgeRevision?
  aiExecutions           AiExecution[]
  id                     String                  @id @default(uuid()) @db.Uuid
  shopName               String                  @map("shop_name") @db.VarChar(255)
  slug                   String                  @unique @db.VarChar(255)
  businessCategory       String?                 @map("business_category") @db.VarChar(255)
  businessSchedule       Json?                   @map("business_schedule")
  timeZone               String                  @default("Asia/Bangkok") @map("time_zone") @db.VarChar(80)
  publicContacts         Json?                   @map("public_contacts")
  staffPermissions       Json?                   @map("staff_permissions")
  staffPermissionRevision Int                    @default(0) @map("staff_permission_revision")
  staffInvitations       StaffInvitation[]
  operatingHours         String?                 @map("operating_hours") @db.VarChar(255)
  description            String?                 @db.Text
  phone                  String?                 @db.VarChar(50)
  email                  String?                 @db.VarChar(255)
  address                String?                 @db.Text
  informationRevision    Int                     @default(0) @map("information_revision")
  onboardingRequestId    String?                 @unique @map("onboarding_request_id") @db.Uuid
  status                 MerchantStatus          @default(TRIAL)
  merchantUsers          MerchantUser[]
  channels               Channel[]
  lineWebhookEvents      LineWebhookEvent[]
  products               Product[]
  productVariants        ProductVariant[]
  productImages          ProductImage[]
  catalogImports         CatalogImport[]
  knowledgeBaseDocuments KnowledgeBaseDocument[]
  vectorDocuments        VectorDocument[]
  customers              Customer[]
  conversations          Conversation[]
  messages               Message[]
  aiSettings             AiSetting[]
  aiActionLogs           AiActionLog[]
  guardrailEvents        GuardrailEvent[]
  customerMemories       CustomerMemory[]
  handoverTickets        HandoverTicket[]
  handoverMessages       HandoverMessage[]
  handoverAssignments    HandoverAssignment[]
  playgroundSessions     AiPlaygroundSession[]
  createdAt              DateTime                @default(now()) @map("created_at")
  updatedAt              DateTime                @updatedAt @map("updated_at")

  @@map("merchants")
}
```

### Role (schema.prisma:246-257)

```prisma
model Role {
  id              String           @id @default(uuid()) @db.Uuid
  name            String           @db.VarChar(100)
  description     String?          @db.Text
  status          String           @db.VarChar(50)
  merchantUsers   MerchantUser[]
  rolePermissions RolePermission[]
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")

  @@map("roles")
}
```

### Permission (schema.prisma:259-268)

```prisma
model Permission {
  id              String           @id @default(uuid()) @db.Uuid
  key             String           @unique @db.VarChar(150)
  description     String?          @db.Text
  rolePermissions RolePermission[]
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")

  @@map("permissions")
}
```

### RolePermission (schema.prisma:270-281)

```prisma
model RolePermission {
  id           String     @id @default(uuid()) @db.Uuid
  roleId       String     @db.Uuid @map("role_id")
  permissionId String     @db.Uuid @map("permission_id")
  role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@unique([roleId, permissionId])
  @@index([roleId])
  @@index([permissionId])
  @@map("role_permissions")
}
```

### MerchantUser (schema.prisma:283-308)

```prisma
model MerchantUser {
  aiExecutions    AiExecution[]
  playgroundSessions AiPlaygroundSession[]
  id              String          @id @default(uuid()) @db.Uuid
  merchantId      String          @db.Uuid @map("merchant_id")
  userId          String          @db.Uuid @map("user_id")
  roleId          String          @db.Uuid @map("role_id")
  customPermissions Json?         @map("custom_permissions")
  status          UserStatus      @default(ACTIVE)
  merchant        Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  role            Role            @relation(fields: [roleId], references: [id], onDelete: Restrict)
  assignedTickets HandoverTicket[] @relation("HandoverTicketAssignedMerchantUser")
  conversationPreferences ConversationPreference[]
  conversationNotes ConversationNote[]
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  @@unique([merchantId, userId])
  @@index([merchantId])
  @@index([userId])
  @@index([roleId])
  @@map("merchant_users")
  @@unique([merchantId, id, userId])
  @@unique([merchantId, id])
}
```

### Platform (schema.prisma:310-320)

```prisma
model Platform {
  id        String    @id @default(uuid()) @db.Uuid
  code      String    @unique @db.VarChar(50)
  name      String    @db.VarChar(100)
  status    String    @db.VarChar(50)
  channels  Channel[]
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")

  @@map("platforms")
}
```

### Channel (schema.prisma:322-358)

```prisma
model Channel {
  aiExecutions          AiExecution[]
  id                    String        @id @default(uuid()) @db.Uuid
  merchantId            String        @db.Uuid @map("merchant_id")
  platformId            String        @db.Uuid @map("platform_id")
  channelName           String        @map("channel_name") @db.VarChar(255)
  externalChannelId     String?       @map("external_channel_id") @db.VarChar(255)
  accessTokenEncrypted  String?       @map("access_token_encrypted") @db.Text
  refreshTokenEncrypted String?       @map("refresh_token_encrypted") @db.Text
  channelSecretEncrypted String?      @map("channel_secret_encrypted") @db.Text
  webhookUrl            String?       @map("webhook_url") @db.Text
  isConnected           Boolean       @default(false) @map("is_connected")
  credentialRevision    Int           @default(0) @map("credential_revision")
  credentialsVerifiedAt DateTime?     @map("credentials_verified_at")
  webhookVerifiedAt     DateTime?     @map("webhook_verified_at")
  lineBotUserId         String?       @map("line_bot_user_id") @db.VarChar(33)
  lineClaimedAt         DateTime?     @map("line_claimed_at")
  lineBasicId           String?       @map("line_basic_id") @db.VarChar(255)
  lineProfilePictureUrl String?       @map("line_profile_picture_url") @db.Text
  lineProfileUpdatedAt  DateTime?     @map("line_profile_updated_at")
  lineProfileRefreshAfter DateTime?   @map("line_profile_refresh_after")
  status                ChannelStatus @default(DISCONNECTED)
  merchant              Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  platform              Platform      @relation(fields: [platformId], references: [id], onDelete: Restrict)
  lineWebhookEvents     LineWebhookEvent[]
  customers             Customer[]
  conversations         Conversation[]
  createdAt             DateTime      @default(now()) @map("created_at")
  updatedAt             DateTime      @updatedAt @map("updated_at")

  @@unique([merchantId, platformId, externalChannelId])
  @@unique([merchantId, id])
  @@index([merchantId])
  @@index([platformId])
  @@index([externalChannelId])
  @@map("channels")
}
```

### LineWebhookEvent (schema.prisma:360-376)

```prisma
model LineWebhookEvent {
  id             String    @id @default(uuid()) @db.Uuid
  merchantId     String    @db.Uuid @map("merchant_id")
  channelId      String    @db.Uuid @map("channel_id")
  webhookEventId String    @unique @map("webhook_event_id") @db.VarChar(255)
  eventType      String    @map("event_type") @db.VarChar(100)
  rawPayload     Json      @map("raw_payload")
  isDuplicate    Boolean   @default(false) @map("is_duplicate")
  processedAt    DateTime? @map("processed_at")
  merchant       Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  channel        Channel   @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "line_webhook_events_tenant_channel_fkey")
  createdAt      DateTime  @default(now()) @map("created_at")

  @@index([merchantId])
  @@index([channelId])
  @@map("line_webhook_events")
}
```

### Product (schema.prisma:378-395)

```prisma
model Product {
  id          String        @id @default(uuid()) @db.Uuid
  merchantId  String        @db.Uuid @map("merchant_id")
  name        String        @db.VarChar(255)
  description String?       @db.Text
  category    String?       @db.VarChar(255)
  brand       String?       @db.VarChar(255)
  status      ProductStatus @default(DRAFT)
  merchant    Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  variants    ProductVariant[]
  images      ProductImage[]
  createdAt   DateTime      @default(now()) @map("created_at")
  updatedAt   DateTime      @updatedAt @map("updated_at")

  @@index([merchantId])
  @@unique([merchantId, id])
  @@map("products")
}
```

### KnowledgeBaseDocument (schema.prisma:437-450)

```prisma
model KnowledgeBaseDocument {
  id         String         @id @default(uuid()) @db.Uuid
  merchantId String         @db.Uuid @map("merchant_id")
  type       String         @db.VarChar(100)
  title      String         @db.VarChar(255)
  content    String         @db.Text
  status     DocumentStatus @default(ACTIVE)
  merchant   Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  createdAt  DateTime       @default(now()) @map("created_at")
  updatedAt  DateTime       @updatedAt @map("updated_at")

  @@index([merchantId])
  @@map("knowledge_base_documents")
}
```

### Customer (schema.prisma:472-506)

```prisma
model Customer {
  aiExecutions       AiExecution[]
  id                 String            @id @default(uuid()) @db.Uuid
  merchantId         String            @db.Uuid @map("merchant_id")
  channelId          String            @db.Uuid @map("channel_id")
  externalUserId     String            @map("external_user_id") @db.VarChar(255)
  displayName        String?           @map("display_name") @db.VarChar(255)
  phone              String?           @db.VarChar(50)
  email              String?           @db.VarChar(255)
  profilePictureUrl  String?           @map("profile_picture_url") @db.Text
  profileUpdatedAt   DateTime?         @map("profile_updated_at")
  profileRefreshAfter DateTime?        @map("profile_refresh_after")
  profileRefreshFailures Int           @default(0) @map("profile_refresh_failures")
  isBlocked          Boolean           @default(false) @map("is_blocked")
  blockedReason      String?           @map("blocked_reason") @db.Text
  merchant           Merchant          @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  channel            Channel           @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "customers_tenant_channel_fkey")
  conversations      Conversation[]
  aiActionLogs       AiActionLog[]
  guardrailEvents    GuardrailEvent[]
  customerMemories   CustomerMemory[]
  handoverTickets    HandoverTicket[]
  handoverMessagesSent HandoverMessage[] @relation("HandoverMessageSenderCustomer")
  createdAt          DateTime          @default(now()) @map("created_at")
  updatedAt          DateTime          @updatedAt @map("updated_at")

  @@unique([channelId, externalUserId])
  @@unique([merchantId, id])
  @@index([merchantId])
  @@index([channelId])
  @@index([externalUserId])
  @@index([email])
  @@map("customers")
  @@unique([merchantId, id, channelId])
}
```

### Conversation (schema.prisma:508-545)

```prisma
model Conversation {
  aiExecutions    AiExecution[]
  id              String             @id @default(uuid()) @db.Uuid
  merchantId      String             @db.Uuid @map("merchant_id")
  customerId      String             @db.Uuid @map("customer_id")
  channelId       String             @db.Uuid @map("channel_id")
  status          ConversationStatus @default(AI_ACTIVE)
  ownerType       String?            @map("owner_type") @db.VarChar(50)
  controlRevision Int               @default(0) @map("control_revision")
  assignedStaffId String?            @db.Uuid @map("assigned_staff_id")
  lastMessageAt   DateTime?          @map("last_message_at")
  // Historical threads retain their message/execution identities and join this inbox room.
  mainConversationId String?        @db.Uuid @map("main_conversation_id")
  mainConversation Conversation?    @relation("InboxConversationGroup", fields: [merchantId, mainConversationId, customerId, channelId], references: [merchantId, id, customerId, channelId], onDelete: NoAction, onUpdate: NoAction, map: "conversations_main_identity_fkey")
  previousConversations Conversation[] @relation("InboxConversationGroup")
  merchant        Merchant           @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  customer        Customer           @relation(fields: [merchantId, customerId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_customer_fkey")
  channel         Channel            @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_channel_fkey")
  messages        Message[]
  aiActionLogs    AiActionLog[]
  guardrailEvents GuardrailEvent[]
  sourceMemories  CustomerMemory[]   @relation("CustomerMemorySourceConversation")
  handoverTickets HandoverTicket[]
  preferences ConversationPreference[]
  notes ConversationNote[]
  createdAt       DateTime           @default(now()) @map("created_at")
  updatedAt       DateTime           @updatedAt @map("updated_at")

  @@index([merchantId])
  @@index([customerId])
  @@index([channelId])
  @@index([assignedStaffId])
  @@index([merchantId, mainConversationId])
  @@index([merchantId, lastMessageAt, id])
  @@map("conversations")
  @@unique([merchantId, id, customerId, channelId])
  @@unique([merchantId, id])
}
```

### ConversationPreference (schema.prisma:547-557)

```prisma
model ConversationPreference {
  merchantId String @map("merchant_id") @db.Uuid
  conversationId String @map("conversation_id") @db.Uuid
  merchantUserId String @map("merchant_user_id") @db.Uuid
  favorite Boolean @default(false)
  lastReadAt DateTime? @map("last_read_at")
  conversation Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade)
  member MerchantUser @relation(fields: [merchantId, merchantUserId], references: [merchantId, id], onDelete: Cascade)
  @@id([merchantId, conversationId, merchantUserId])
  @@map("conversation_preferences")
}
```

### ConversationNote (schema.prisma:559-570)

```prisma
model ConversationNote {
  id String @id @default(uuid()) @db.Uuid
  merchantId String @map("merchant_id") @db.Uuid
  conversationId String @map("conversation_id") @db.Uuid
  merchantUserId String @map("merchant_user_id") @db.Uuid
  content String @db.VarChar(4000)
  createdAt DateTime @default(now()) @map("created_at")
  conversation Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade)
  author MerchantUser @relation(fields: [merchantId, merchantUserId], references: [merchantId, id], onDelete: Restrict)
  @@index([merchantId, conversationId, createdAt])
  @@map("conversation_notes")
}
```

### Message (schema.prisma:572-595)

```prisma
model Message {
  aiExecutions      AiExecution[]
  id                String       @id @default(uuid()) @db.Uuid
  merchantId        String       @db.Uuid @map("merchant_id")
  conversationId    String       @db.Uuid @map("conversation_id")
  senderType        SenderType   @map("sender_type")
  senderId          String?      @db.Uuid @map("sender_id")
  messageType       MessageType  @map("message_type")
  content           String       @db.Text
  receivedAt        DateTime     @default(dbgenerated("clock_timestamp()")) @map("received_at")
  metadata          Json?
  externalMessageId String?      @map("external_message_id") @db.VarChar(255)
  merchant          Merchant     @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  conversation      Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "messages_tenant_conversation_fkey")
  createdAt         DateTime     @default(now()) @map("created_at")

  @@index([merchantId])
  @@index([conversationId])
  @@index([externalMessageId])
  @@index([senderId])
  @@index([merchantId, conversationId, createdAt, id])
  @@map("messages")
  @@unique([merchantId, id, conversationId])
}
```

### AiSetting (schema.prisma:609-646)

```prisma
model AiSetting {
  id                     String    @id @default(uuid()) @db.Uuid
  merchantId             String    @db.Uuid @map("merchant_id")
  botName                String    @map("bot_name") @db.VarChar(100)
  language               String    @db.VarChar(20)
  tone                   String?   @db.VarChar(100)
  formality              String?   @db.VarChar(100)
  handoverThreshold      Decimal?  @map("handover_threshold") @db.Decimal(5, 4)
  maxRecommendedProducts Int?      @map("max_recommended_products")
  memoryEnabled          Boolean?  @map("memory_enabled")
  allowedTopics          Json?     @map("allowed_topics")
  forbiddenActions       Json?     @map("forbidden_actions")
  storeRules             Json?     @map("store_rules")
  pronoun                String?   @db.VarChar(80)
  useEmoji               Boolean   @default(true) @map("use_emoji")
  responseLength         AiResponseLength @default(MEDIUM) @map("response_length")
  recommendProducts      Boolean   @default(true) @map("recommend_products")
  checkStock             Boolean   @default(true) @map("check_stock")
  compareProducts        Boolean   @default(true) @map("compare_products")
  answerFaq              Boolean   @default(true) @map("answer_faq")
  showPrices             Boolean   @default(true) @map("show_prices")
  showPromotions         Boolean   @default(true) @map("show_promotions")
  recommendRelatedProducts Boolean @default(true) @map("recommend_related_products")
  fallbackBehavior       AiFallbackBehavior @default(NOTIFY_AND_HANDOFF) @map("fallback_behavior")
  rulesConfigured        Boolean   @default(false) @map("rules_configured")
  aiEnabled              Boolean   @default(false) @map("ai_enabled")
  aiActivatedAt          DateTime? @map("ai_activated_at")
  aiActivatedByUserId    String?   @db.Uuid @map("ai_activated_by_user_id")
  activationActor        User?     @relation("AiActivationActor", fields: [aiActivatedByUserId], references: [id], onDelete: SetNull, map: "ai_settings_activation_actor_fkey")
  rules                  MerchantAiRule[]
  merchant               Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  createdAt              DateTime  @default(now()) @map("created_at")
  updatedAt              DateTime  @updatedAt @map("updated_at")

  @@unique([merchantId])
  @@index([merchantId])
  @@map("ai_settings")
}
```

### MerchantAiRule (schema.prisma:648-660)

```prisma
model MerchantAiRule {
  id           String    @id @default(uuid()) @db.Uuid
  aiSettingsId String    @map("ai_settings_id") @db.Uuid
  text         String    @db.VarChar(500)
  sortOrder    Int       @map("sort_order")
  isEnabled    Boolean   @default(true) @map("is_enabled")
  aiSettings   AiSetting @relation(fields: [aiSettingsId], references: [id], onDelete: Cascade)
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  @@index([aiSettingsId, sortOrder])
  @@map("merchant_ai_rules")
}
```

### AiActionLog (schema.prisma:676-704)

```prisma
model AiActionLog {
  logicalDecisionKey String?       @unique @map("logical_decision_key") @db.VarChar(255)
  executionId      String?         @unique @map("execution_id") @db.Uuid
  execution        AiExecution?   @relation(fields: [merchantId, executionId], references: [merchantId, id], onDelete: NoAction, onUpdate: NoAction, map: "ai_action_logs_tenant_execution_fkey")
  id               String         @id @default(uuid()) @db.Uuid
  merchantId       String         @db.Uuid @map("merchant_id")
  conversationId   String?        @db.Uuid @map("conversation_id")
  customerId       String?        @db.Uuid @map("customer_id")
  actionType       String         @map("action_type") @db.VarChar(100)
  status           AiActionStatus @default(PROPOSED)
  confidence       Decimal?       @db.Decimal(5, 4)
  inputJson        Json?          @map("input_json")
  outputJson       Json?          @map("output_json")
  validationResult Json?          @map("validation_result")
  reason           String?        @db.Text
  promptVersionId  String?        @db.Uuid @map("prompt_version_id")
  merchant         Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  conversation     Conversation?  @relation(fields: [conversationId], references: [id], onDelete: SetNull)
  customer         Customer?      @relation(fields: [customerId], references: [id], onDelete: SetNull)
  promptVersion    PromptVersion? @relation(fields: [promptVersionId], references: [id], onDelete: SetNull)
  createdAt        DateTime       @default(now()) @map("created_at")

  @@index([merchantId])
  @@index([conversationId])
  @@index([customerId])
  @@index([promptVersionId])
  @@map("ai_action_logs")
  @@unique([merchantId, executionId])
}
```

### HandoverTicket (schema.prisma:751-778)

```prisma
model HandoverTicket {
  id                    String          @id @default(uuid()) @db.Uuid
  merchantId            String          @db.Uuid @map("merchant_id")
  conversationId        String          @db.Uuid @map("conversation_id")
  customerId            String          @db.Uuid @map("customer_id")
  reason                String          @db.VarChar(100)
  priority              TicketPriority  @default(MEDIUM)
  status                TicketStatus    @default(OPEN)
  aiSummary             String?         @map("ai_summary") @db.Text
  assignedMerchantUserId String?        @db.Uuid @map("assigned_merchant_user_id")
  assignedChattoAdminId String?         @db.Uuid @map("assigned_chatto_admin_id")
  merchant              Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  conversation          Conversation    @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  customer              Customer        @relation(fields: [customerId], references: [id], onDelete: Cascade)
  assignedMerchantUser  MerchantUser?   @relation("HandoverTicketAssignedMerchantUser", fields: [assignedMerchantUserId], references: [id], onDelete: SetNull)
  assignedChattoAdmin   User?           @relation("HandoverTicketAssignedChattoAdmin", fields: [assignedChattoAdminId], references: [id], onDelete: SetNull)
  messages              HandoverMessage[]
  assignments           HandoverAssignment[]
  createdAt             DateTime        @default(now()) @map("created_at")
  updatedAt             DateTime        @updatedAt @map("updated_at")

  @@index([merchantId])
  @@index([conversationId])
  @@index([customerId])
  @@index([assignedMerchantUserId])
  @@index([assignedChattoAdminId])
  @@map("handover_tickets")
}
```

### MerchantKnowledgeRevision (schema.prisma:821-828)

```prisma
model MerchantKnowledgeRevision {
  merchantId String   @id @map("merchant_id") @db.Uuid
  revision   BigInt   @default(0)
  updatedAt  DateTime @default(now()) @map("updated_at")
  merchant   Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade, onUpdate: Cascade)

  @@map("merchant_knowledge_revisions")
}
```

### AiExecution (schema.prisma:831-906)

```prisma
model AiExecution {
  id                     String   @id @default(uuid()) @db.Uuid
  merchantId             String   @map("merchant_id") @db.Uuid
  requestId              String   @map("request_id") @db.VarChar(128)
  purpose                String   @db.VarChar(20)
  scopedOperation        String?  @map("scoped_operation") @db.VarChar(64)
  requestDigest          String   @map("request_digest") @db.VarChar(64)
  capabilityHash         String   @unique @map("capability_hash") @db.VarChar(64)
  channelId              String?  @map("channel_id") @db.Uuid
  customerId             String?  @map("customer_id") @db.Uuid
  conversationId         String?  @map("conversation_id") @db.Uuid
  inboundMessageId       String?  @map("inbound_message_id") @db.Uuid
  actorUserId            String?  @map("actor_user_id") @db.Uuid
  actorMembershipId      String?  @map("actor_membership_id") @db.Uuid
  sessionAuthorityId     String?  @map("session_authority_id") @db.Uuid
  policyIdentity         String   @map("policy_identity") @db.VarChar(64)
  policyRevision         BigInt   @map("policy_revision")
  allowedOperations      Json     @map("allowed_operations")
  responseClass          String   @map("response_class") @db.VarChar(30)
  activationEpoch        DateTime? @map("activation_epoch")
  credentialRevision     Int?     @map("credential_revision")
  workDeadline           DateTime @db.Timestamptz(3) @map("work_deadline")
  decisionDeadline       DateTime @db.Timestamptz(3) @map("decision_deadline")
  deliveryDeadline       DateTime @db.Timestamptz(3) @map("delivery_deadline")
  authorizationState     String   @default("issued") @map("authorization_state") @db.VarChar(20)
  decisionState          String   @map("decision_state") @db.VarChar(20)
  resourceState          String   @default("not_required") @map("resource_state") @db.VarChar(20)
  deliveryState          String   @map("delivery_state") @db.VarChar(20)
  rowVersion             BigInt   @default(0) @map("row_version")
  runtimeId              String   @map("runtime_id") @db.VarChar(64)
  runtimeEpoch           String   @map("runtime_epoch") @db.Uuid
  workerId               String?  @map("worker_id") @db.VarChar(64)
  ownerFence             String?  @map("owner_fence") @db.Uuid
  ownerLeaseUntil        DateTime? @db.Timestamptz(3) @map("owner_lease_until")
  leaseObservedAt        DateTime? @db.Timestamptz(3) @map("lease_observed_at")
  evidenceLedger         Json     @default("[]") @map("evidence_ledger")
  ledgerSequence         BigInt   @default(0) @map("ledger_sequence")
  registeredOperations   Json     @default("[]") @map("registered_operations")
  terminalObservations   Json     @default("[]") @map("terminal_observations")
  terminalProofs         Json     @default("[]") @map("terminal_proofs")
  compactedLedger        Json     @default("{\"through_sequence\":0,\"terminal_count\":0,\"digest\":null}") @map("compacted_ledger")
  sharedBuildOwnership   Json     @default("[]") @map("shared_build_ownership")
  terminalProofSummary   Json     @default("[]") @map("terminal_proof_summary")
  generationOutstanding  Int      @default(0) @map("generation_outstanding")
  embeddingOutstanding   Int      @default(0) @map("embedding_outstanding")
  sqlOutstanding         Int      @default(0) @map("sql_outstanding")
  callbackOutstanding    Int      @default(0) @map("callback_outstanding")
  cpuOutstanding         Int      @default(0) @map("cpu_outstanding")
  buildOutstanding       Int      @default(0) @map("build_outstanding")
  createdAt              DateTime @db.Timestamptz(3) @default(now()) @map("created_at")
  updatedAt              DateTime @db.Timestamptz(3) @updatedAt @map("updated_at")
  merchant               Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  channel                Channel? @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_channel_fkey")
  customer               Customer? @relation(fields: [merchantId, customerId, channelId], references: [merchantId, id, channelId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_customer_fkey")
  conversation           Conversation? @relation(fields: [merchantId, conversationId, customerId, channelId], references: [merchantId, id, customerId, channelId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_conversation_fkey")
  inboundMessage         Message? @relation(fields: [merchantId, inboundMessageId, conversationId], references: [merchantId, id, conversationId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_inbound_fkey")
  actor                  User? @relation(fields: [actorUserId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  membership             MerchantUser? @relation(fields: [merchantId, actorMembershipId, actorUserId], references: [merchantId, id, userId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_membership_fkey")
  session                AuthSession? @relation(fields: [sessionAuthorityId, actorUserId], references: [id, userId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_actor_session_fkey")
  decision               AiActionLog?
  pendingPlayground      AiPlaygroundSession? @relation("PendingPlaygroundExecution")

  @@unique([merchantId, id])
  @@index([merchantId, requestId])
  @@index([merchantId, authorizationState, workDeadline], map: "ai_executions_merchant_authorization_deadline_idx")
  @@index([merchantId, decisionState, decisionDeadline], map: "ai_executions_merchant_decision_deadline_idx")
  @@index([merchantId, deliveryState, deliveryDeadline], map: "ai_executions_merchant_delivery_deadline_idx")
  @@index([runtimeId, resourceState, runtimeEpoch], map: "ai_executions_runtime_resource_epoch_idx")
  @@index([channelId])
  @@index([customerId])
  @@index([conversationId])
  @@index([inboundMessageId])
  @@index([actorMembershipId])
  @@index([sessionAuthorityId])
  @@map("ai_executions")
}
```

### AiPlaygroundSession (schema.prisma:925-947)

```prisma
model AiPlaygroundSession {
  id String @id @default(uuid()) @db.Uuid
  merchantId String @map("merchant_id") @db.Uuid
  userId String @map("user_id") @db.Uuid
  membershipId String @map("membership_id") @db.Uuid
  authSessionId String @map("auth_session_id") @db.Uuid
  status String @default("ACTIVE") @db.VarChar(16)
  history Json @default("[]")
  pendingExecutionId String? @unique @map("pending_execution_id") @db.Uuid
  pendingQuestion String? @map("pending_question") @db.VarChar(2500)
  pendingRequestId String? @map("pending_request_id") @db.Uuid
  expiresAt DateTime @map("expires_at") @db.Timestamptz(3)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)
  merchant Merchant @relation(fields:[merchantId],references:[id],onDelete:NoAction,onUpdate:NoAction)
  user User @relation(fields:[userId],references:[id],onDelete:NoAction,onUpdate:NoAction)
  membership MerchantUser @relation(fields:[merchantId,membershipId,userId],references:[merchantId,id,userId],onDelete:NoAction,onUpdate:NoAction)
  authSession AuthSession @relation(fields:[authSessionId,userId],references:[id,userId],onDelete:NoAction,onUpdate:NoAction)
  pendingExecution AiExecution? @relation("PendingPlaygroundExecution",fields:[merchantId,pendingExecutionId],references:[merchantId,id],onDelete:NoAction,onUpdate:NoAction)
  @@unique([merchantId,pendingExecutionId])
  @@index([merchantId,userId,status,createdAt])
  @@map("ai_playground_sessions")
}
```

## Enum values และ DB mappings ที่เกี่ยวข้อง

คัด enum declarations จาก schema เพื่ออธิบายค่า Prisma กับค่าที่ @map ลง PostgreSQL

### UserStatus (schema.prisma:11)

```prisma
enum UserStatus {
  ACTIVE    @map("active")
  INACTIVE  @map("inactive")
  SUSPENDED @map("suspended")
  DELETED   @map("deleted")
}
```

### MerchantStatus (schema.prisma:18)

```prisma
enum MerchantStatus {
  ACTIVE    @map("active")
  INACTIVE  @map("inactive")
  SUSPENDED @map("suspended")
  TRIAL     @map("trial")
}
```

### ChannelStatus (schema.prisma:25)

```prisma
enum ChannelStatus {
  CONFIGURED           @map("configured")
  CREDENTIALS_VERIFIED @map("credentials_verified")
  WEBHOOK_PENDING      @map("webhook_pending")
  ERROR                @map("error")
  CONNECTED     @map("connected")
  DISCONNECTED  @map("disconnected")
  INVALID_TOKEN @map("invalid_token")
  DISABLED      @map("disabled")
}
```

### ProductStatus (schema.prisma:36)

```prisma
enum ProductStatus {
  DRAFT    @map("draft")
  ACTIVE   @map("active")
  INACTIVE @map("inactive")
  ARCHIVED @map("archived")
}
```

### DocumentStatus (schema.prisma:43)

```prisma
enum DocumentStatus {
  ACTIVE   @map("active")
  INACTIVE @map("inactive")
  ARCHIVED @map("archived")
  OUTDATED @map("outdated")
}
```

### ConversationStatus (schema.prisma:50)

```prisma
enum ConversationStatus {
  AI_ACTIVE          @map("ai_active")
  HANDOVER_REQUESTED @map("handover_requested")
  HUMAN_ACTIVE       @map("human_active")
  RESOLVED           @map("resolved")
  CLOSED             @map("closed")
}
```

### SenderType (schema.prisma:58)

```prisma
enum SenderType {
  CUSTOMER    @map("customer")
  AI          @map("ai")
  HUMAN_AGENT @map("human_agent")
  SYSTEM      @map("system")
}
```

### MessageType (schema.prisma:65)

```prisma
enum MessageType {
  TEXT          @map("text")
  IMAGE         @map("image")
  STICKER       @map("sticker")
  PRODUCT_CARD  @map("product_card")
  ORDER_SUMMARY @map("order_summary")
  PAYMENT_QR    @map("payment_qr")
  SYSTEM_EVENT  @map("system_event")
}
```

### TicketStatus (schema.prisma:75)

```prisma
enum TicketStatus {
  OPEN        @map("open")
  ASSIGNED    @map("assigned")
  IN_PROGRESS @map("in_progress")
  RESOLVED    @map("resolved")
  CLOSED      @map("closed")
}
```

### TicketPriority (schema.prisma:83)

```prisma
enum TicketPriority {
  LOW    @map("low")
  MEDIUM @map("medium")
  HIGH   @map("high")
  URGENT @map("urgent")
}
```

### AiActionStatus (schema.prisma:90)

```prisma
enum AiActionStatus {
  PROPOSED              @map("proposed")
  VALIDATED             @map("validated")
  REJECTED              @map("rejected")
  EXECUTED              @map("executed")
  HUMAN_REVIEW_REQUIRED @map("human_review_required")
  FAILED                @map("failed")
}
```

### AiResponseLength (schema.prisma:597)

```prisma
enum AiResponseLength {
  SHORT    @map("short")
  MEDIUM   @map("medium")
  DETAILED @map("detailed")
}
```

### AiFallbackBehavior (schema.prisma:603)

```prisma
enum AiFallbackBehavior {
  NOTIFY_AND_HANDOFF   @map("notify_and_handoff")
  HANDOFF_IMMEDIATELY  @map("handoff_immediately")
  GENERAL_KNOWLEDGE   @map("general_knowledge")
}
```


---

## Document: 09-End-to-End-Execution-Trace.md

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


---

## Document: 10-Security-Review.md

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


---

## Document: 11-Complete-Study-Guide.md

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
