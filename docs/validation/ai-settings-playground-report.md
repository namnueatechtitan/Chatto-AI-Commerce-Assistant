# รายงาน AI Settings และ AI Playground

วันที่ 3 ธันวาคม 2026 ตรวจ runtime เวลา 15:55 น. Asia/Bangkok งานที่ทำได้ภายใน Phase 2 เสร็จและอัปเดตระบบ local แล้ว เข้าใช้งานที่ `http://localhost:3000/dashboard/settings` หลังลงชื่อเข้าใช้ด้วย Owner ของร้าน

## สถานะ AS0–AS8

| Phase | งาน | Implementation | หลักฐาน runtime / ข้อจำกัด |
| --- | --- | --- | --- |
| AS0 | ตรวจ architecture และ asset | COMPLETE | ตรวจ existing pipeline, schema, permissions, CSS reference และ hero.png |
| AS1 | AI Settings layout และ shared avatar | COMPLETE | 4 settings cards และ asset เดิมแสดงถูกต้อง |
| AS2 | บุคลิกและความสามารถ AI | PARTIAL | Persistence/flags ที่รองรับทดสอบผ่าน; สต็อก ราคา และความจำระยะยาว NOT_SUPPORTED |
| AS3 | กฎร้านและ FAQ | COMPLETE | บันทึกจริง ใช้ knowledge pipeline เดิม ตรวจ policy/knowledge revision |
| AS4 | Playground frontend | COMPLETE | Flow หลักและ responsive 4 ขนาดผ่าน |
| AS5 | Playground backend | COMPLETE | DB/authority isolation ผ่าน และเรียก Qwen/BGE-M3 จริงแล้ว |
| AS6 | ภาพและชื่อ Chatto ในห้องแชท | COMPLETE | All Chat/Mini Chat ผ่าน โดยรักษาตัวตนผู้ส่งอื่น |
| AS7 | Security และ regression | COMPLETE | Relevant automated checks 63/63; local health/readiness ผ่าน |
| AS8 | Visual verification | PARTIAL | มี screenshots ครบ 4 ขนาดและตรวจภาพแล้ว; ไม่มีต้นฉบับ PNG/Figma URL สำหรับ overlay |

Implementation และ runtime แสดงแยกกัน: การผ่าน browser fixture ไม่ใช่หลักฐานว่าได้ส่ง LINE จริง ส่วน Local LLM มี smoke test แยกที่ตรวจว่าใช้ actual-local-model mode ก่อนเริ่ม

## รายงานตามข้อกำหนด 23 ข้อ

### 1. Git branch และ HEAD

Branch ปัจจุบัน `integration/local-llm-multi-tenant`, HEAD `b60da6a` (`feat: update merchant dashboard, conversation management and store settings`) ตอน audit เริ่มต้นบันทึก `e0ea6d6`; HEAD เปลี่ยนจากภายนอกคำสั่งของงานนี้ ไม่มีคำสั่ง commit, push, merge, switch branch หรือ reset จากงานนี้ และเก็บงานเดิมไว้ครบ

### 2. Architecture เดิมที่พบ

หน้า `/dashboard/settings` เดิมแสดง activation เป็นหลัก ข้อมูลบุคลิก ความสามารถ และกฎร้านมีอยู่แล้วใน onboarding และ `MerchantAiSettingsService` FAQ ใช้ knowledge documents และ revision เดิม ส่วน AI ใช้ `QaEngine` กลาง, Ollama `qwen3.5:9b`, embedding `bge-m3`, read-only backend callbacks, execution fencing และ evidence validation ยังไม่มี endpoint Playground ที่แยกจาก LINE อย่างปลอดภัย จึงเพิ่ม purpose และ session ทดสอบโดยเฉพาะ รายละเอียดอยู่ใน [architecture](../architecture/ai-settings-playground.md)

### 3. สิ่งที่นำกลับมาใช้

ใช้ dashboard shell, sidebar/header, authentication cookie/Origin, merchant permission policy, settings writer/resolver, FAQ writer, knowledge revisions/retrieval, local QA engine/model servers, admission controller, execution ledger และ asset เดิม ไม่เพิ่ม cloud provider หรือ engine อีกชุด

### 4. ไฟล์สร้างและแก้ไข

ไฟล์ใหม่:

```text
apps/web/components/ai-settings/ai-settings-page.tsx
apps/web/components/ai-settings/settings-editors.tsx
apps/web/components/ai-settings/ai-playground.tsx
apps/web/components/ai-settings/ai-settings.module.css
apps/web/components/ai/chatto-ai-avatar.tsx
apps/web/components/ai/chatto-ai-avatar.module.css
apps/web/lib/ai-settings-api.ts
apps/api/src/modules/ai-playground/ai-playground.controller.ts
apps/api/src/modules/ai-playground/ai-playground.service.ts
apps/api/src/modules/ai-playground/ai-playground.module.ts
apps/api/prisma/migrations/20261203000200_ai_playground/migration.sql
apps/ai-service/src/modules/qa/personality.ts
apps/api/tests/ai-settings-playground-db.test.cjs
apps/api/tests/ai-playground-live-smoke.cjs
apps/api/tests/helpers/ai-settings-playground-fixture.cjs
apps/ai-service/scripts/playground-boundary.test.cjs
apps/web/tests/ai-settings-playground-ui.cjs
docs/architecture/ai-settings-playground.md
docs/validation/ai-settings-playground-progress.md
docs/validation/ai-settings-playground-report.md
```

ไฟล์เดิมที่แก้ในงานนี้:

```text
apps/web/app/dashboard/settings/page.tsx
apps/web/app/dashboard/faq/page.tsx
apps/web/components/dashboard/top-navbar.tsx
apps/web/components/dashboard/conversation-inbox.tsx
apps/web/components/conversations/conversation-room.tsx
apps/web/components/conversations/conversations.module.css
apps/web/lib/ai-context-settings.ts
apps/web/tests/conversation-management-ui.cjs
apps/web/package.json
apps/api/src/app.module.ts
apps/api/src/auth/auth-session.service.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts
apps/api/src/modules/ai-integration/ai-integration.service.ts
apps/api/src/modules/ai-integration/local-ai-authority.service.ts
apps/api/src/modules/conversations/ai-availability.service.ts
apps/api/src/modules/store-information/store-information.service.ts
apps/api/prisma/schema.prisma
apps/api/prisma/provisioning/api-runtime-grants.sql
apps/api/tests/auth.test.cjs
apps/api/tests/merchant-ai-settings.test.cjs
apps/api/tests/store-hours-ai.test.cjs
apps/api/package.json
apps/ai-service/src/app.ts
apps/ai-service/src/modules/qa/admission.ts
apps/ai-service/src/modules/qa/backend.ts
apps/ai-service/src/modules/qa/engine.ts
apps/ai-service/src/modules/qa/planner.ts
apps/ai-service/scripts/local-qa.test.cjs
apps/ai-service/package.json
packages/shared/src/ai-contract.ts
docs/api-contract/phase-2-draft.md
```

ส่วน Store Information เปลี่ยนเฉพาะการเปิดใช้ FAQ writer ภายใน module boundary เดิมและเพิ่ม information revision เมื่อ FAQ เปลี่ยน เพื่อป้องกัน onboarding เก่าทับ FAQ ใหม่ ไม่มีการเปลี่ยนระบบพนักงาน ข้อมูลติดต่อ ตารางเวลา หรือส่วน commerce

### 5. บุคลิก AI

แก้ชื่อผู้ช่วย สรรพนาม tone ภาษา emoji และความยาวได้ บันทึกลงระบบเดิม แต่ละ card มี draft/save/cancel แยกกัน ชื่อ product identity เป็น Chatto ส่วนชื่อ persona ที่ร้านบันทึกไว้ยังคงเดิม ร้านที่ยังไม่มีการตั้งค่าอ่าน default ได้โดยไม่สร้าง row อัตโนมัติ และกด Save default ได้ Metadata `configured/policyRevision/canEdit` ถูกตัดออกก่อนส่ง mutation ของ onboarding

Saved preferences เข้า planner/selector และ bounded response presentation จริง หลักฐาน exact quote ถูกตรวจทั้งก่อนและหลังจัดรูปแบบ ค่าความยาวเป็น preference ไม่อนุญาตให้ตัดข้อเท็จจริงที่จำเป็น ส่วน safety/clarify/handover templates ยังคงข้อความเดิม จึงอาจไม่ตามสรรพนามของ persona ทุกกรณี

### 6. Capability enforcement

ใช้ flags/policy resolver ฝั่ง backend เดิม Browser ไม่สามารถส่ง draft หรือ capabilities มาปลอมเป็น authority ของ Playground เปิด/ปิด FAQ มีผลต่อคำตอบจริงและทดสอบแล้ว Product-dependent capabilities แสดง availability จาก published data ของร้าน หากไม่มีข้อมูลจะไม่สร้างคำตอบขึ้นเอง สต็อก ราคา และ long-term interest memory ปิดการแก้ไขพร้อมสถานะ unavailable โดยรักษาค่าเก่าที่บันทึกไว้

### 7. กฎร้าน

เพิ่ม แก้ ลบ และบันทึกกฎได้ พร้อม ID และลำดับเดิม ใช้ optimistic policy revision ป้องกันการทับข้อมูล กฎถูกใส่ใน existing planner/selector ในฐานะ policy รองจาก system/backend/evidence และไม่ใช่แหล่งข้อเท็จจริง Smoke test จริงพบว่าหลังบันทึกกฎห้ามตอบเรื่องเปลี่ยนสินค้า Qwen เปลี่ยนจาก answer เป็น clarify; เป็นผลของรอบทดสอบนี้ ไม่ใช่คำรับรองว่าโมเดลจะตัดสินเหมือนกันทุกครั้ง

### 8. FAQ และ retrieval

FAQ editor ใช้ `StoreInformationService.saveFaqs` เดิมและ published knowledge documents; ไม่สร้าง knowledge store ใหม่ ลบแล้ว archive, ตรวจ knowledge revision, invalidation ตาม trigger เดิม และเพิ่ม information revision กัน stale onboarding overwrite FAQ ที่แก้ถูกนำมาใช้ผ่าน authenticated retrieval เดิมใน DB tests และ actual Qwen smoke

### 9. Playground frontend

แสดง saved/default/unsaved state, readiness, empty state, ตัวอย่างคำถาม 4 ข้อ, timeline, diagnostics, composer, busy/error/retry/reset/cancel รองรับ Enter, Shift+Enter และ IME สร้าง session เมื่อเริ่มส่งครั้งแรก ใช้ saved configuration เท่านั้น Desktop sticky และ timeline scroll โดย composer อยู่ล่าง Mobile เรียงแนวตั้งและยุบ panel ได้ ไม่มีพื้นที่ว่างสูงค้างหลังยุบ เปลี่ยนร้านหรือ reset แล้วไม่รับผลลัพธ์เก่ามาแสดง

### 10. Playground backend flow

ตรวจ actor/auth session/membership/permission → สร้าง test session → lock/check quota/idempotency → issue `AiExecution(purpose=ai_playground)` จาก saved settings → เรียก `/local/playground` → engine เดิมกับ read-only callbacks → revalidate policy/knowledge/authority ก่อนบันทึก test history การเรียกโมเดลอยู่นอก DB transaction

### 11. Local LLM

ใช้ Ollama `qwen3.5:9b` และ `bge-m3` เดิมบน GPU เดิม ไม่มี cloud หรือ model server ซ้ำ Real smoke ผ่าน 3 turns: คำถามแรกและต่อเนื่องตอบ fact ร้าน A ว่า 7 วัน โดยไม่ปน fact ร้าน B ที่ 14 วัน; turn หลังใส่กฎได้ clarify มี exact source evidence ในสอง answer แรก ระยะเวลาประมาณ 4,263 / 1,884 / 646 ms ตาม evidence file ผลตอบกลับใน production ไม่ได้ถูกแทนด้วย fake response

### 12. ป้องกัน side effects

เขียนเฉพาะ test sessions และ execution authority Purpose ทดสอบมี production conversation/customer/channel/inbound/activation/credential เป็น null และ delivery เป็น `not_applicable` ไม่เรียก LINE delivery, production reservation, handover ticket writer หรือ business writers Read-only SQL/tool restrictions ยังบังคับจริง ทดลอง reset, cancellation, write-query denial, missing permission และ late result แล้วผ่าน Simulated handover ไม่สร้าง Customer Issue

### 13. Merchant isolation

ทุก session ผูก merchant/user/membership/auth-session ใช้ composite FK และ current permission การส่ง merchant ID ของร้านอื่นหรือ session ของอีกคน/อีก auth session ถูกปฏิเสธ การสลับร้านบน UI ล้าง session และ draft ตาม scope พร้อมเตือนการเปลี่ยนแปลงที่ยังไม่บันทึก Backend โหลด saved settings/knowledge ของร้านที่มีสิทธิ์เท่านั้น

### 14. RBAC

รักษา policy `ai.configure` ปัจจุบันที่ให้ Owner จัดการส่วนนี้ Staff ถูกปฏิเสธทั้ง direct route/operation และ API ไม่เพิ่มสิทธิ์ให้ Staff เพื่อให้ UI ผ่าน ตรวจ logout/revocation และ membership guard ซ้ำก่อนรับผล

### 15. Mascot

ใช้ `ChattoAIAvatar` กับ asset `/images/onboarding/hero.png` ซึ่ง hash ตรงกับไฟล์ที่ผู้ใช้ระบุ `apps/web/images/Onboarding Progress/hero.png` ทุก byte ขนาด 3,091,826 bytes ไม่สร้างภาพใหม่หรือทำสำเนาเพิ่ม ภาพอยู่ในกรอบสี่เหลี่ยมและ `object-fit: contain`; ตรวจโหลดจริงและสัดส่วนจาก browser

### 16. Avatar ใน All Chat และ Mini Chat

เปลี่ยนเฉพาะ presentation ของข้อความ AI/AI summary เป็นภาพและชื่อ Chatto ใช้ component เดียวกัน ข้อมูลผู้ส่ง customer/store/owner/Google avatar และข้อความประวัติที่บันทึกไว้ไม่ถูก rewrite มี browser assertions และ screenshots แยกสองหน้าผ่านแล้ว

### 17. Database

Migration `20261203000200_ai_playground` เพิ่มตาราง test session พร้อม status/history/pending invariants, ownership FKs และ indexes ขยาย execution scope/validator แบบเจาะจง purpose โดยเก็บ ledger/fencing/budget constraints เดิม ปรับ restricted grants เท่าที่จำเป็น ไม่ reset/seed production

Logout เปลี่ยนเป็น expire session แทน delete เพื่อรักษา execution FK และเพิกถอนสิทธิ์ทันที Cleanup ลบเฉพาะ expired sessions ที่ไม่มี execution/test-session อ้างอิง ตรวจการ sign-in ใหม่หลัง revoke แล้วผ่าน

สำรองฐานข้อมูล local ก่อน migrate ที่ `build/ai-settings-playground/local-before-ai-settings.dump` Migration local สำเร็จ ตาราง Playground ยังไม่มี session ทดสอบใน production ข้อมูลลูกค้าและค่าตั้งจริงไม่ได้ถูกใช้สร้าง fixtures

### 18. Tests และ builds

| ชุดตรวจ | ผล | หลักฐานใต้ `build/ai-settings-playground/` |
| --- | --- | --- |
| Playground DB/security/defaults | 7/7 | `playground-db-tests.log` |
| Auth/settings/store/handover unit regressions | 13/13 | `backend-regressions.log` |
| Shared contracts และ AI service boundary | 16/16 | `contract-boundary-tests.log` |
| Existing local QA regressions | 9/9 | `local-qa-regressions.log` |
| Existing conversation/handover DB regressions | 18/18 | `handover-db-regressions.log` |
| Actual Qwen/BGE-M3 smoke | ผ่าน 3 turns | `live-qwen-results.json` |
| AI Settings/Playground browser | ผ่าน 4 viewports และ interaction flows | `ui-results.json` |
| AI avatar integration | All Chat และ Mini Chat ผ่าน | `conversation-avatar/*.png` |
| Prisma generate/validate + shared/API/AI builds | ผ่าน | `source-build.log`, `local-image-build.log` |
| Frontend TypeScript + production Next build | ผ่าน | `frontend-build.log`, `local-image-build.log` |
| API/web/AI Docker images + additive local rollout | ผ่าน | `local-rollout.log` |

รวม node:test ที่รายงานในห้าชุดด้านบน 63/63 โดยตัวเลขรวม parent/subtests ตามรายงานของ Node ใช้ PostgreSQL disposable ที่ opt-in และ restricted runtime grants ไม่ทดสอบเขียนข้อมูลร้านจริง Browser fixture ใช้ model double เพื่อควบคุม error/retry; real Qwen ทดสอบแยกและบังคับ actual-local-model mode ไม่มี lint script ใน repository จึงไม่อ้างว่า lint ผ่าน และไม่ได้อ้างว่ารันทุก suite ทั้ง repository

เพิ่มคำสั่ง `test:playground:db`, `test:playground:live`, `test:playground` และ `test:ai-settings:ui` ตาม package ที่เกี่ยวข้อง Fixture scripts บังคับ opt-in และ database ชื่อทดสอบ; อย่าชี้ไป production

### 19. ภาพหน้าจอและการเทียบแบบ

สร้าง `settings-1920.png` (1920×1080), `settings-1440.png` (1440×900), `settings-1280.png` (1280×800), `settings-390.png` (390×844), `playground-empty-390.png`, `playground-chat-1440.png` และภาพ avatar สองหน้า ตรวจ desktop/mobile ภาพจริงหลังแก้ composer visibility, initial scroll และ collapsed height แล้ว ไม่มี horizontal overflow หรือ browser exceptions ใน assertions

อ้างอิง CSS export ที่ผู้ใช้ส่งสำหรับ 4 numbered cards, สีเขียว, ขอบ, radius และ shell เดิม แต่ attachment ไม่มี PNG ต้นฉบับหรือ Figma URL จึงยังทำ overlay/pixel comparison ไม่ได้ และไม่อ้างว่า pixel-perfect

### 20. Runtime ที่ตรวจแล้วและที่ยังรอ

Local rollout ผ่าน: Web/API/AI service/PostgreSQL healthy; `/login` 200, `/health` 200, protected settings/FAQ redirect 307 ก่อน login, settings/Playground API ไม่มี cookie ตอบ 401, internal AI readiness 200/ready=true/execution_enabled=true รายละเอียด `local-runtime-results.json`

จำนวน production domain ก่อน/หลังเท่ากัน: merchants 1, users 3, memberships 1, channels 1, customers 2, conversations 2, messages 26, issues 1, memory 0, products 0, settings 1, rules 0, knowledge 1 ไม่ได้สร้าง production Playground test session

ยังไม่ได้ใช้งานผ่านบัญชี Owner จริงหลัง rollout หรือส่งข้อความจริงผ่าน LINE OA/provider/OAuth ใหม่ การทดสอบ integration ใช้ disposable DB และ controlled providers ตามข้อห้ามส่งหาลูกค้าจริง ดังนั้น live provider delivery เป็น RUNTIME_PENDING แยกจาก regression ที่ผ่านแล้ว

### 21. ความสามารถที่ยังไม่รองรับ

Stock, prices และ long-term customer-interest memory เป็น NOT_SUPPORTED ในขอบเขตนี้ คง controls พร้อม availability ชัดเจนและไม่เพิ่ม Phase 3 backend Promotions ตอบได้เฉพาะ fact ใน published FAQ ไม่ใช่ promotion management Product-related answers ต้องมี published data ที่ pipeline เดิมอนุญาต Short-term test/conversation history ยังคงใช้ได้ตาม contract เดิม ไม่ผูกกับ toggle ความจำระยะยาว

### 22. ความเสี่ยงและ blockers

ไม่มี blocker สำหรับงาน Phase 2 ที่รองรับอยู่ Original-design overlay รอ reference ต้นฉบับ และความสามารถ Phase 3 รอขอบเขต/backend ที่ได้รับอนุญาต Cold model load อาจใช้เวลาจน timeout; ตั้งงบเฉพาะ Playground 45 วินาที/browser 50 วินาที ขณะที่ LINE ยัง 30 วินาที ใช้ busy/retry แทนผลลัพธ์ปลอม Global Playground limit 1, 12 executions/min/user, session 1 ชั่วโมง/20 turns และ 20 session creations/hour/user

Saved merchant rules ถูกใช้จริงแต่ไม่ใช่ข้อรับรองความสม่ำเสมอของ generative model; evidence/authority guards ยังคงเป็นขอบเขตบังคับ ส่วน safety templates อาจไม่ตาม persona การเก็บ execution-referenced auth sessions ตั้งใจรักษา audit FK และต้องใช้นโยบาย retention ในงานแยกหากต้องการภายหลัง

Evidence directory มีฐานข้อมูล backup และ test fixtures จึงไม่ควรเผยแพร่ทั้ง folder; รายงาน/docs ไม่มี credentials และไม่ได้เปลี่ยน secrets หรือ ngrok/LINE configuration

### 23. จุดทำงานต่อที่แน่นอน

ไม่มีงาน implementation ของ Phase 2 ที่รองรับค้างอยู่ หากได้รับ PNG/Figma URL ให้เริ่ม AS8 จากภาพที่มีแล้ว ทำ overlay และแก้เฉพาะความคลาดเคลื่อนจริง หากต้องตรวจ production UX ให้ Owner เข้า `/dashboard/settings` และทดลอง Playground กับข้อมูลร้านที่มี โดยแยกการยืนยัน live LINE delivery ตามขั้นตอนที่ได้รับอนุญาตภายหลัง ไม่ต้องเริ่ม AS0 ใหม่ และอย่าสร้าง Phase 3 services เพียงเพื่อเปิด controls ที่ระบุ NOT_SUPPORTED

ลบ disposable containers `chatto-ai-settings-validation` และ `chatto-ai-settings-db` หลังเก็บหลักฐานเรียบร้อยแล้ว Local application stack, Ollama, gateway และ Penpot ยังทำงานอยู่ ไม่เปลี่ยนการตั้งค่า ngrok
