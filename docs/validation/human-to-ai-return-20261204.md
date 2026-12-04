# Human → AI return workflow — 4 ธันวาคม 2026

อัปเดต UI ตามคำขอถัดมา: ลบข้อความเตือนปัญหาค้างในกรอบสีส้มออกจาก modal ทั้ง All Chat และ Mini Chat โดยคงหัวข้อ รายละเอียด ปุ่มยืนยัน และ workflow/ข้อมูล ticket เดิมไว้ ส่วนการแสดง warning และภาพประกอบที่บันทึกด้านล่างเป็นผลทดสอบก่อนคำขอปรับ UI นี้

Branch ที่ตรวจ: `integration/local-llm-multi-tenant`, HEAD `d31c7ecd0a1d38750bb83d39fcf61a739df5c122` ก่อนแก้ไข ไม่มี commit/push และเก็บงาน tracing/เอกสารที่มีอยู่ใน working tree ก่อนเริ่มงานนี้ไว้

## Root cause จากโค้ดจริง

- `apps/api/src/modules/conversations/conversation-management.service.ts`: `canReturn()` เดิมอนุญาตเฉพาะ HUMAN_ACTIVE หรือ RESOLVED ที่ owner เป็น HUMAN และต้องเป็นผู้รับมอบหมายหรือ Owner
- `returnToAi()` นับ ticket สถานะ OPEN/ASSIGNED/IN_PROGRESS ทั้ง canonical conversation และ historical threads แล้วตอบ 409 `UNRESOLVED_ISSUE`
- `apps/web/lib/conversation-management-api.ts` แปลงรหัสนี้เป็นข้อความไทยที่บังคับให้แก้ปัญหาก่อนส่งกลับ AI ส่วนปุ่มใช้ permission จาก Backend ซึ่งไม่ได้นับ ticket จึงเปิด modal ได้แต่ยืนยันไม่สำเร็จ
- `resolve()` เดิมเปลี่ยน Conversation เป็น RESOLVED เมื่อแก้ ticket สุดท้าย ทำให้สถานะการดูแลสนทนาผูกกับสถานะปัญหา
- ตรวจ `apps/api/prisma/schema.prisma` แล้ว: Conversation.status ใช้ ConversationStatus และ HandoverTicket.status ใช้ TicketStatus แยกกันอยู่แล้ว ไม่มีข้อบังคับจาก schema ที่ห้ามคืน AI จึงไม่ต้องเปลี่ยน schema หรือเพิ่ม migration

## Before / After

| กรณี | ก่อน | หลัง |
| --- | --- | --- |
| Staff มี chat.manage แต่ไม่ได้รับมอบหมาย | ส่งกลับไม่ได้ | ส่งกลับได้ในร้านเดียวกัน |
| มี unresolved tickets | 409 UNRESOLVED_ISSUE | เตือนจำนวนรายการใน modal และยืนยันได้ |
| HANDOVER_REQUESTED ยังไม่มีคนรับ | ต้องรับช่วงต่อก่อน | ส่งกลับได้โดยตรง |
| Legacy RESOLVED/CLOSED | จำกัดตาม owner/status | คืน AI ได้เมื่อผ่านสิทธิ์และ readiness เดิม |
| ยืนยันส่งกลับ | ต้อง resolve ticket ก่อน | Conversation → AI_ACTIVE, ownerType → AI, assignedStaffId → null, controlRevision + 1 |
| Ticket, assignment audit และประวัติเก่า | เก็บไว้ แต่บังคับ resolve | เก็บทุก field ของ ticket/assignment audit และข้อความเดิมไว้ ไม่มี auto resolve/close/delete |
| Resolve Issue | เปลี่ยน room เป็น RESOLVED เมื่อเหลือ 0 ปัญหา | เปลี่ยนเฉพาะ ticket เป็น RESOLVED; room/status/owner/revision ไม่เปลี่ยน |
| ข้อความใหม่หลังคืน AI | ใช้ conversation เดิม | ใช้ conversation และ delivered human/customer/AI history เดิมตาม memory policy เดิม |

การ Resolve ยังต้องเป็น Owner หรือผู้รับมอบหมายของ **ticket** ที่มีสิทธิ์จัดการแชท สามารถ Resolve ขณะ Conversation เป็น AI_ACTIVE ได้ การส่งข้อความโดยคนยังต้องเป็นผู้รับมอบหมายของ **conversation** และอยู่ใน HUMAN_ACTIVE ตามเดิม

การส่งกลับยังตรวจ session, CSRF Origin, active user/membership/role, chat.manage ของ Staff, ACTIVE/TRIAL merchant, merchant/customer/channel scope, control revision, blocked customer, AI enabled, activation/channel readiness และ AI service availability ไม่มีการข้ามสิทธิ์หรือบังคับใช้ AI ที่ปิดอยู่ ปุ่มและ mutation ใช้ `canReturn()` เดียวกัน; หากเป็น AI_ACTIVE อยู่แล้วและ revision ปัจจุบันตรงกัน API จะตอบสำเร็จแบบ no-op

## การป้องกัน loop

ตรวจ `LineWebhooksService.ingest/respond()` และ `LocalAiAuthorityService.issue/reserve()` แล้ว ไม่พบการนำ unresolved ticket มาใช้ร้องขอ handover อัตโนมัติ การ handover ใหม่เกิดจาก decision ของ execution ที่รับรองสำหรับ inbound message ใหม่เท่านั้น

คง fence เดิมไว้ใน return action: ปิด pending webhook event ของ room, revoke pending AI execution และ suppress reserved deliveries ก่อนเปลี่ยน control จึงไม่มีการ replay ข้อความเก่าตอนคืน AI ข้อความที่มี webhook event/message ID เดิมยังถูก deduplicate; issue list/detail polling ไม่มีการเริ่ม AI หรือสร้าง ticket ระบบยังส่งต่อให้คนได้ตามปกติเมื่อ **เหตุการณ์ใหม่** เข้าเงื่อนไข escalation เดิม

## Files changed สำหรับงานนี้

| ไฟล์ | สิ่งที่เปลี่ยน |
| --- | --- |
| `apps/api/src/modules/conversations/conversation-management.service.ts` | eligibility, warning count, return no-op, independent issue resolution |
| `apps/web/lib/conversation-management-api.ts` | typed unresolvedIssueCount และเอา error mapping ของเงื่อนไขที่ยกเลิกออก |
| `apps/web/components/conversations/conversation-control.tsx` | nonblocking warning ใช้ร่วมกันใน All Chat/Mini Chat; title/body ตรงตามโจทย์อยู่แล้ว |
| `apps/web/components/conversations/conversations.module.css` | สี/พื้นหลัง warning ใน modal เท่านั้น |
| `apps/api/tests/conversation-management-db.test.cjs` | real DB/API authorization, lifecycle, history, preserved issues และ no-loop cases |
| `apps/api/tests/helpers/conversation-management-ui-fixture.cjs` | รับรหัสผ่าน disposable runtime role จาก test environment ได้ |
| `apps/web/tests/conversation-management-api.test.cjs` | เอา code ที่ยกเลิกออกจาก error contract test |
| `apps/web/tests/conversation-management-ui.cjs` | focused production-browser return workflows และปรับ resolution assertion |
| `docs/architecture/bidirectional-handover.md` | current state/permission/issue semantics |
| `docs/architecture/conversation-management.md` | independent issue resolution |
| `docs/validation/bidirectional-handover.md` | ระบุว่าเงื่อนไขเดิมในรายงานเก่าถูกแทนที่แล้ว |
| `docs/validation/human-to-ai-return-20261204.md` | รายงานนี้ |

ไม่มีการแก้ Prisma schema, route/controller, AI generation policy, model configuration, LINE provider transport, commerce modules หรือข้อมูลลูกค้าจริง

## Test results

- **PASS: 21 PostgreSQL/API scenarios** (`conversation-management-db.test.cjs`, Node รายงาน 22 tests เมื่อนับ parent test) ใช้ Nest controller, Prisma และ restricted database role จริงใน disposable `chatto_conversations_test`
- ครอบคลุม Owner, assigned Staff, unassigned Staff, OPEN/ASSIGNED/IN_PROGRESS ทั้ง canonical/history, pending handover, legacy RESOLVED/CLOSED, stale revision/retry/no-op, ไม่มี chat.manage, unauthenticated, foreign membership/room, CSRF, revoked membership และ human send/AI execution fences
- ตรวจเทียบ ticket ทุก field รวม updatedAt/assignee ก่อนและหลัง return, assignment audit และข้อความเก่าทั้งหมดตรงกัน ทดสอบ resolve หลัง AI_ACTIVE แล้วยังเป็น AI_ACTIVE และ revision เดิม
- ทดสอบ inbound ใน human mode → คืน AI โดย Staff ที่ไม่ใช่ assignee → replay event เก่า → อ่าน detail/issues → ไม่ generate/ไม่ส่งข้อความ จากนั้น inbound ใหม่เรียก AI หนึ่งครั้ง มี delivered human context, ส่ง reply หนึ่งครั้ง และ replay inbound ใหม่นี้ไม่ส่งซ้ำ ห้องยัง AI_ACTIVE และ ticket IN_PROGRESS เดิมไม่เปลี่ยน
- **PASS: 3 Backend unit tests** readiness/provider/history-to-evidence behavior
- **PASS: 5 Frontend API client tests** tenant scope, credentials, revision transport และ safe errors
- **PASS: 6 production Chromium return workflows** Owner pending, assigned Staff, unassigned Staff, unassigned Owner, Dashboard Mini Chat พร้อม unresolved issue, mobile return รวม cancel, exact modal text, enabled confirm, readiness failure และ resolve แยกจาก AI handling; zero unhandled browser exceptions / zero real provider calls
- Strict API build, frontend typecheck และ production Next build: **PASS**; Next เปลี่ยน generated types include เฉพาะภายใน disposable container ไม่ได้แก้ tsconfig ใน source workspace
- Broad UI regression รอบแรกผ่าน geometry ของ All Chat/Customer Issues 12 viewport checks แต่หยุดที่ `Timed out: older history` ก่อนถึง handover checks จึง **ไม่อ้างว่า full UI suite ผ่าน** ไม่แก้ history pagination ซึ่งอยู่นอกงานนี้; focused workflow ข้างต้นผ่านแยกต่างหาก
- `git diff --check`: **PASS**

ใช้ AI/LINE transport จำลองใน integration tests เพื่อไม่ส่งหาลูกค้าจริง การตรวจนี้ยืนยัน pipeline/authorization/history/decision-delivery coordination ไม่ใช่การรับรองคุณภาพคำตอบ live model หรือการรับข้อความบนเครื่องลูกค้า

Artifacts (ignored build directory): [browser results](../../build/handover-return-20261204/return-workflow-results.json), [unassigned Staff warning](../../build/handover-return-20261204/unassigned-staff-confirmation.png), [mobile confirmation](../../build/handover-return-20261204/mobile-return-confirmation.png), [broad UI partial result](../../build/handover-return-20261204/broad-ui-results.json)

## Local deployment

Docker build API/Web สำเร็จและ replace เฉพาะสอง service นี้ใน local stack โดยเก็บ runtime flags/credentials เดิม ไม่เปลี่ยน AI service, Ollama, PostgreSQL, LINE gateway, ngrok หรือ Prisma Studio และไม่รัน migration กับฐานข้อมูลจริง

Web/API healthy, `/login`, `/health` และ Prisma Studio ตอบ HTTP 200 ข้อมูลก่อน/หลัง deploy: **48 messages, 2 conversations, 2 tickets** เท่าเดิม SHA-256 ของ conversation control fields และ ticket status/assignee/updatedAt ตรงกัน ไม่มีการกดเปลี่ยนสถานะห้องจริงเพื่อทดสอบ Refresh หน้าเว็บเดิมก่อนใช้งาน workflow ใหม่
