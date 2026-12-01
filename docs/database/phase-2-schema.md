# Phase 2 Schema

## Local live price revision

The additive `20261201000100_local_live_price_revision` migration extends the
existing variant trigger to cover changes to price and currency. A variant
update that changes both a catalog field and a live price field advances the
merchant revision once. Price and currency remain live SQL facts. The shared
revision lets the Backend reject a reply prepared before either fact changed.

## P2 DDL review — 2026-11-29

This section records new implementation selections for the owner-authorized P2 work;
they are not historical approvals in reports 01–06. Part06 AR01/AR06/AR07/AR08
and the accepted P1 wire amendment govern the database design. Customer AI remains
disabled. There is no execution issuer, scheduler, model transport or decision writer here.

1. **Knowledge migration review (DB02/N06).** Adapt the pinned M static trigger,
   keeping its exact three field sets, null-safe comparison, ordered distinct merchant
   upserts and parent-exists cascade check. Add a nonnegative BigInt CHECK. Existing
   merchants receive revision zero; new merchants need no row until their first static
   write. No vector or nullable numeric fact changes are permitted.
2. **Execution/policy migration review (DB01/X09).** Add exactly two models overall
   (32 total) and preserve all ten old migrations (13 total). Store closed lifecycle
   values as bounded strings with SQL CHECKs rather than new PostgreSQL enums.
   Use UTC millisecond timestamps, signed BigInt revisions and safe-integer ledger
   sequences. Store only a SHA256 capability hash. Runtime ID/epoch identify the
   original runtime; worker/fence are assigned once, never reclaimed through a lease.
   New composite unique targets/FKs bind execution scope to the complete LINE chain
   or the existing MCP membership/session and actor. Existing parent FKs retain their
   original Cascade/SetNull actions. New scope references use NO ACTION and retain
   terminal scope identities until a separately reviewed O04 retention procedure.
   Merchant cascade may remove terminal execution records only when every AR01
   terminal condition holds; an audit association still prevents direct execution deletion.
3. **Policy review (X09).** AiSetting insert/delete and actual non-timestamp setting
   changes, including stored legacy rule/default fields and activation fields, increment
   each affected Merchant revision atomically. MerchantAiRule insert/delete or actual
   parent/text/order/enabled changes do likewise. Stored-only fields remain stored-only;
   invalidation does not enable their behavior. No arbitrary Merchant timestamp bump.
   Reject negative/decreasing revisions and nonzero initial revisions. Multiple increments
   per transaction are intentional. A failed increment aborts its source write.
4. **Lifecycle migration review (X10).** Enforce the four independent AR01 state
   machines, immutable bindings, version +1 CAS discipline and one-time owner binding.
   Keep operation registrations/observations/proofs as separate bounded JSON arrays
   using P1 shapes, explicit typed counters, monotonic sequence and terminal compaction
   summary. Preserve outstanding registrations across every update and allow removal
   only after terminal observation plus a covering compaction sequence/digest.
   Recompute counters from registrations; uncertain observations remain outstanding.
   Structural terminal proofs do not authenticate provider completion or operator reset.
   Only future trusted Backend code may attest observations. No expiry/lease/epoch/
   HTTP/decision change implicitly clears a ledger or releases resources.
5. **Decision review (X09/X10).** Nullable unique key/execution pair preserves all
   historical audits, including duplicate NULL-key decisions. Every new ai_reply_decision
   must bind one chat_line execution, its merchant/customer/conversation and the key
   merchantUUID:inboundMessageUUID:ai_reply. New decisions and their payloads are
   immutable. Historical decisions cannot be promoted or relabelled; FK-driven SetNull
   of old optional parents remains possible after the parent is gone. No timestamp
   cutoff, legacy marker, guessed backfill or synthesized execution is used.
6. **Grants and locks review (IN05/IN23).** Keep invoker functions and the P whitelist.
   Add only reviewed revision/execution/settings/rule/audit/guard/ticket permissions;
   UPDATE(users.updated_at) supplies the activation FOR SHARE requirement without
   granting status/identity mutation. Triggers introduce no advisory-lock namespace or
   late advisory acquisition. Writers must take existing canonical LINE then POLICY
   barriers before row locks; direct maintenance writers must follow that protocol or
   run with admission stopped and drained. Protected legacy application writers still
   need P3 coordination. READ ONLY barriers use shared advisory locks and plain reads,
   with receipt writes in a later reauthorized writable transaction (P4).

O04 retention/reset authority, O07 actual legacy-data review/optional audit-ticket
hardening, O05 model/topology/live environment evidence and O08 later phase/milestone
authorization remain pending. Only synthetic disposable database integrity is tested;
the existing application database is outside this work. Validation results are recorded
below after execution; this review alone is not acceptance evidence.

Additional physical selections before lifecycle DDL: MCP stores its exact P1
`operation` as nullable `scoped_operation` (required only for MCP); its non-chat
response class is `deterministic`. All three purposes use the P1 closed permission
vocabulary. Evidence storage contains bounded P1 Source objects with receipt/scope
bindings; DB shape checks do not replace P4 provenance/semantic verification.
The redundant composite audit unique index is required by Prisma's one-to-one
relation validation in addition to global execution-ID uniqueness. Initial schema
validation rejected the missing composite unique; adding it resolved P1012.

Disposable test attempt 1 exposed session-timezone conversion of new lifecycle
`timestamp` defaults versus UTC deadlines. Before revising the draft DDL, select
`timestamptz(3)` for new execution deadlines, creation/update and lease observations.
The captured activation epoch keeps the existing P timestamp representation. This
fix changes no old columns or historical migration. Compare current deadlines using
`clock_timestamp()` directly. Rehearse the complete revised chain on freshly recreated,
verified task-only databases; retain failed-attempt evidence. Variant mutation and
catalog DELETE trigger tests use maintenance because the P runtime whitelist does
not authorize those writers; do not broaden runtime privileges to satisfy a harness.

Final scope review additionally requires a `chat_line` channel to reference the
canonical LINE platform. The insert guard joins the existing Channel/Platform
identity; the preserved P LINE identity/platform triggers keep that binding stable.
This is structural purpose validation, not signature, activation or live authority.

The retained Phase 2 core naming and relationships use the pinned P platform as
their implementation foundation. The P2 additions below are additive and preserve
the existing data semantics; commerce remains excluded.

## Phase 2 Tables

- `users`
- `auth_sessions`
- `google_oauth_attempts`
- `line_oauth_attempts`
- `merchants`
- `roles`
- `permissions`
- `role_permissions`
- `merchant_users`
- `platforms`
- `channels`
- `line_webhook_events`
- `products`
- `product_variants`
- `product_images`
- `catalog_imports`
- `knowledge_base_documents`
- `vector_documents`
- `customers`
- `conversations`
- `messages`
- `ai_settings`
- `merchant_ai_rules`
- `merchant_knowledge_revisions`
- `ai_executions`
- `prompt_versions`
- `ai_action_logs`
- `guardrail_events`
- `customer_memories`
- `handover_tickets`
- `handover_messages`
- `handover_assignments`

## Tables Excluded From Phase 2

- `subscription_plans`
- `merchant_subscriptions`
- `subscription_usages`
- `orders`
- `order_items`
- `payments`
- `payment_webhook_events`
- `inventory_reservations`
- `inventory_ledger`
- `analytics_events`
- `audit_logs`
- `error_logs`
- `notifications`

## Columns Removed For Phase 2

- `conversations.current_order_id`
- `handover_tickets.order_id`

## User and Merchant Onboarding

- Google and LINE login redirect to `/merchants`. Active `MerchantUser` records determine the user's shops: zero redirects to `/merchants/new`, one opens `/merchants/[merchantId]`, and multiple show a plain list.
- Shop creation is explicit. Login never creates a shop or merges Google and LINE accounts.
- `GET /merchants` returns `{ memberships: [{ merchant, role }] }` for the session user. `merchant` contains `id`, `shopName`, `slug`, and `status`; `role` contains `name`.
- `POST /merchants` accepts `{ "shopName": "My shop" }` and returns `{ merchant }` with HTTP 201. The name is trimmed, required, and limited to 255 characters. User ID and role come from the backend, never the request body. The request must include the configured `WEB_URL` Origin.
- `GET /merchants/:merchantId` returns `{ merchant, role, owners: [{ user: { id, name } }] }` only for an active member. Other users receive 404. All merchant endpoints require a valid session cookie and return 401 for missing or expired sessions.
- The web app forwards `/api/merchants` requests to the API, using the existing session cookie. Restart the web server after changing rewrite configuration.
- `MerchantsService.create` uses one database transaction for the Owner role lookup/setup and the nested creation of `Merchant` and `MerchantUser`. A failed membership write rolls back the shop. New shops retain the schema's `TRIAL` default and get a generated UUID slug.
- Ownership uses the existing `Role.name = "Owner"` relationship. Existing Owner roles are reused; otherwise a stable UUID upsert initializes the role safely for concurrent requests. No schema migration or seed run is required.
- Backend callers can use `MerchantsService.findOwnedByUser(userId)` and `findOwners(merchantId)` to query ownership in either direction. These return active memberships; owner records expose only user ID and name.
- Direct dashboard visits also check membership: users without a shop go to creation and users with several shops go to selection. The existing dashboard remains a scaffold; the new shop page shows real shop identity and ownership only.
- This change does not add staff invitation, member management, ownership transfer, permission enforcement, or product/chat API authorization.

## Phase 2 Vector Note

- `vector_documents.embedding` is stored as `Json` in Phase 2.
- The old Prisma TODO mentioning pgvector is retained source history, not an
  approved P2 storage change. Existing JSON vectors remain unchanged; the local
  rebuild's initial retrieval remains the separately planned RAM design.

## P2 implementation and validation record

Result: **OFFLINE_COMPLETE_RUNTIME_PENDING**, validated on 2026-11-29
(Asia/Bangkok). No customer AI, existing database access, stage, commit, push,
merge, deployment or P3 implementation is authorized by this result.

### Exact source delta and responsibilities

| Path | Treatment | Work IDs |
|---|---|---|
| `apps/api/prisma/schema.prisma` | ADAPT; 30 → 32 models, 50-column execution model | DB01 |
| `apps/api/prisma/migrations/20261128000100_local_knowledge_revision/migration.sql` | ADD | DB02, N06 |
| `apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql` | ADD | DB01, X09 |
| `apps/api/prisma/migrations/20261128000300_local_ai_lifecycle_integrity/migration.sql` | ADD | X10 |
| `apps/api/prisma/provisioning/api-runtime-grants.sql` | ADAPT | IN05 |
| `docs/architecture/repo-structure.md` | ADAPT; actual structure | supporting documentation |
| `docs/database/phase-2-schema.md` | ADAPT; review and evidence | S15 |

DB03/DB04/DB05/DB06 and IN23 are KEEP: seven validated tenant FKs/four original
composite targets, LINE claim/proof/identity constraints, activation epoch/actor,
foundation migration and PrismaService remain unchanged. There are 13 migrations
(10 unchanged + 3 new), 32 application tables and `_prisma_migrations`. SQL-only
CHECKs, triggers and partial indexes are deliberately retained outside Prisma's
representable datamodel. Fresh schema has 20 user triggers and 15 `chatto_*`
functions: 18 triggers/13 functions are new; the original two LINE guards remain.

### ตารางและ field groups อธิบายสำหรับ review

`MerchantKnowledgeRevision` เป็นเลขรุ่นความรู้ของร้าน: `merchant_id` เป็นทั้ง PK
และ FK, `revision` เป็น BigInt ไม่ติดลบ, `updated_at` เป็นเวลาสังเกตการเปลี่ยนแปลง
ร้านเดิมเริ่ม 0; ร้านใหม่ที่ยังไม่มีแถวให้อ่านเป็น 0 และ static write ครั้งแรก upsert
เป็น 1 การเพิ่มใช้ atomic increment จึงไม่เสียจำนวนเมื่อเขียนพร้อมกัน

Trigger หลัง INSERT/DELETE หรือ UPDATE ที่เปลี่ยนจริง ใช้ field sets เท่านั้น:

| Table | Static fields |
|---|---|
| products | merchant_id, name, description, category, brand, status |
| product_variants | merchant_id, product_id, variant_name, sku, color, size, status |
| knowledge_base_documents | merchant_id, type, title, content, status |

การแก้ราคา สกุลเงิน stock/reserved หรือ timestamp อย่างเดียวไม่เพิ่ม revision
การย้าย parent ที่ FK เดิมอนุญาตเพิ่มทั้งร้านเก่า/ใหม่ตาม UUID ที่ sort แล้ว
การลบร้านผ่าน Cascade ไม่สร้าง revision กลับมา ไม่มี vector rewrite/re-embedding

`Merchant.aiPolicyRevision` เป็นเลขรุ่นนโยบายที่ย้อนกลับไม่ได้ เริ่ม 0 และ trigger
ห้ามค่าติดลบ/ลด/reset การแก้ settings, legacy store_rules/rules_configured,
activation/pause และ rule text/order/enabled/parent ที่เปลี่ยนจริงเพิ่ม revision
ใน transaction เดียวกัน การเปลี่ยน A → B → A เพิ่มสองครั้ง แม้ hash กลับเท่าเดิม
No-op และ Merchant.updated_at ไม่เพิ่ม; การเพิ่มล้มเหลวทำให้ source write rollback
ไม่มีการเปลี่ยนความหมาย stored-only settings หรือ activation epoch เดิม

`AiExecution` เป็นหลักฐานสถานะของงานหนึ่งงานสำหรับ Backend ในระยะถัดไป:

| Field group | Responsibility |
|---|---|
| id, merchant/request/purpose/scoped_operation, request_digest, capability_hash | ผูกงานกับ request เดิมและเก็บเฉพาะ hash ของ capability; immutable |
| LINE channel/customer/conversation/inbound IDs | ผูก owned chain และ customer inbound จริง; channel ต้องเป็น canonical LINE |
| MCP actor/membership/session IDs | ใช้ User/MerchantUser/AuthSession เดิม ไม่สร้าง LINE IDs สมมติ |
| policy_identity/revision, allowed_operations, response_class | เก็บนโยบาย/สิทธิ์ที่จับไว้; closed permission vocabulary; ไม่ใช่ live authorization |
| activation_epoch/credential_revision | ใช้เฉพาะ LINE และรักษา epoch/proof semantics เดิม |
| work/decision/delivery deadlines | เวลา absolute ที่เรียงลำดับ; timestamptz(3) ป้องกัน session timezone drift |
| authorization/decision/resource/delivery states | สี่มิติแยกกันตาม AR01; terminal state ไม่ย้อนกลับ |
| row_version | เพิ่มหนึ่งทุก UPDATE; P3 ต้องใช้ WHERE id/version เพื่อทำ CAS จริง |
| runtime_id/epoch, worker_id/fence, lease observations | ผูก owner ครั้งเดียว; lease/epoch ไม่ทำให้ release โดยอัตโนมัติ |
| evidence_ledger | P1 Source root shapes/bindings, ไม่เกิน 160 receipts/512 KiB; P4 ยังต้องตรวจ provenance/เนื้อหาจริง |
| registrations/observations/proofs, sequence/compaction, proof summary | แต่ละ array ไม่เกิน 256; sequence safe integer; digest ครอบ terminal prefix; ห้ามลืม outstanding entry |
| typed outstanding counters/shared ownership | generation≤1, embedding≤3, รวม provider≤3, SQL/callback/CPU/build≤1; children≤6, waiters≤32 |

ตัวอย่างอนาคต ลูกค้าถาม “เสื้อรุ่นนี้ราคาเท่าไร มีของไหม” execution จะผูกกับร้าน
ช่องทาง บทสนทนา และ inbound นั้น พร้อมนโยบายและ deadline หากหมดเวลา
แต่ underlying work ยังไม่จบ แถวต้องอยู่ owned/draining ต่อ แม้ HTTP จบแล้ว
P2 ทดสอบโครงสร้างนี้ด้วยข้อมูลสังเคราะห์เท่านั้น ยังไม่มีผู้สร้าง execution จริง
ไม่มี admission, model call, SQL executor, receipt authority หรือการตอบลูกค้า

`AiActionLog.logicalDecisionKey` และ `execution_id` เป็น nullable unique พร้อม
paired CHECK ประวัติเดิม/duplicate เดิมคง NULL ทั้งคู่ ไม่มี guessed backfill
INSERT ใหม่ของ `ai_reply_decision` ต้องมี execution ของ LINE ที่ตรง tenant และ
key `merchantUUID:inboundMessageUUID:ai_reply` UPDATE เปลี่ยน decision/key/
association/payload ไม่ได้ ไม่มี created_at cutoff หรือ legacy marker ให้ bypass
การ SetNull ของ optional parent ใน historical NULL-key logs ยังทำงานตามเดิม
Unique race commit ได้หนึ่ง decision; execution ที่ audit อ้างยังลบตรง ๆ ไม่ได้

Delete guards ปฏิเสธ Merchant/Execution/active scope parent ที่ยังมี nonterminal
authority/decision/delivery หรือ queued/owned/draining/unsettled work การ expiry,
HTTP abort, worker exit, lease หมด หรือเปลี่ยน epoch ไม่ใช่ terminal proof
Proof ใน SQL เป็น structural correlation เท่านั้น Backend/operator ต้องตรวจจริง
ก่อนเขียน ขณะนี้ไม่มี release/recovery service และไม่มี retention cleanup

### Exact grants และ writer/lock findings

P whitelist เดิมยังอยู่ทั้งหมด เพิ่มเฉพาะ:

| Object | Added privilege | Reason |
|---|---|---|
| ai_settings | INSERT, UPDATE (SELECT เดิม) | settings/activation writers |
| merchant_ai_rules | SELECT, INSERT, UPDATE, DELETE | CRUD ของ rules เดิม |
| users | UPDATE(updated_at) | activation FOR SHARE; ไม่ให้แก้ identity/status |
| merchant_knowledge_revisions | SELECT, INSERT, UPDATE | invoker static trigger |
| ai_executions | SELECT, INSERT, UPDATE | future Backend persistence; ไม่มี DELETE |
| ai_action_logs | SELECT, INSERT, UPDATE | activation/audit/coordinator; immutable decision guard |
| guardrail_events | SELECT, INSERT | scoped guard audit |
| handover_tickets | SELECT, INSERT, UPDATE | scoped ticket/coordinator |

CONNECT ใช้ identifier ที่ quote จาก `current_database()` แทน hardcoded ชื่อ
chatto_phase2 เพื่อให้ provisioning ใช้ฐานที่ maintenance เลือกอย่างชัดเจน
ไม่มี GRANT ALL, sequence/history grants, ownership, SECURITY DEFINER หรือ DDL
สคริปต์ fail closed ถ้า runtime มี privileged attributes/memberships/ownership,
INHERIT หรือ effective PUBLIC/default CREATE/TEMP privilege ที่ไม่ผ่าน review
การ revoke PUBLIC TEMP/CREATE ทำเฉพาะ cluster ทดสอบ ไม่ได้เปลี่ยนฐานเดิม
Actual deployment ต้อง review role/default privileges แยก ไม่ silently remediate

Writer audit: MerchantAiSettingsService upsert + rule delete/update/create,
MerchantActivationService setting update + AI_ACTIVATED/AI_DEACTIVATED logs,
MerchantsService/StoreInformationService/catalog imports, Google/LINE user creation,
AuthSessionService create/delete, LINE channel/runtime/message writers เดิม
คง read-only ทั้งหมด Placeholder factory คืน scaffold payload ไม่ได้เขียน Prisma
M AiSafetyService.record ยังไม่ถูก port; writer แบบเดิมที่ไม่มี execution/key
จะถูก new INSERT guard ปฏิเสธ ต้องย้ายใน P3/P7 ขณะ AI ยัง disabled

Namespaces เดิม: LINE=`merchant-line:`+lowercase merchant UUID,
POLICY=lowercase merchant UUID; future runtime=`ai-runtime:`+stable runtime ID
Triggers ไม่ขอ advisory lock ย้อนหลัง; revision rows เก่า/ใหม่เรียง UUID
H-A ต้อง LINE→POLICY→merchant→channel→conversation→execution→sorted messages→audit/ticket
Runtime admission/release เป็นอีก domain ก่อน execution CAS ไม่ซ้อนใต้ callback locks
READ ONLY ใช้ shared advisory barriers/plain reads; ห้าม row locks/receipt DML
ใน transaction นั้น Exact-role blocking test ผ่าน แต่ protected application writers
ยังต้อง canonicalize/coordinate/revoke ใน P3 และ receipt registration เป็นงาน P4
Direct maintenance writers ต้องใช้ protocol หรือทำเมื่อ admission stopped/drained

### Disposable isolation และผลจริง

PG 16.16 x64, Node 22.14.0, pnpm 9.12.0, Prisma 5.22.0 ไม่มี normal stack
Docker daemon ไม่พร้อมจึงใช้ PostgreSQL-only ZIP จาก [official Windows page](https://www.postgresql.org/download/windows/)
และ [EDB binaries](https://www.enterprisedb.com/download-postgresql-binaries)
archive `postgresql-16.16-2-windows-x64-binaries.zip` ตรวจ SHA256 กับ official checksum:
`add1de261b150e6923266abee293f05050795e73f5356158aee4221a2170c073`
ไม่มี OS service/global installation หรือ model download

| Identity | Verified value |
|---|---|
| task ID | 6ad4a848-06d0-4da4-aac8-1a715866a310 |
| temporary root T | C:/Users/User/Chatto-local-llm-rebuild/.tmp/p2-validation-20261129-89260dc7 |
| storage | T/pg-data-6ad4a848; initialized empty, no existing volumes |
| executable | T/postgresql-binaries/pgsql/bin/postgres.exe |
| postmaster PID | 13776 during testing |
| binding | 127.0.0.1:59677 only; verified OS process/listener and SQL |
| system identifier | 7713467279161914036; pg_controldata and live SQL agree |
| maintenance | p2_maintenance_6ad4a848; isolated bootstrap/DDL owner |
| API runtime | chatto_api_runtime; LOGIN, NOINHERIT, NOSUPERUSER/NOCREATEDB/NOCREATEROLE/NOREPLICATION/NOBYPASSRLS, no memberships/ownership |
| final fresh/upgrade/restore | chatto_p2_fresh_r3_6ad4a848 / chatto_p2_upgrade_r3_6ad4a848 / chatto_p2_restore_r3_6ad4a848 |

Earlier task-only databases with the same names minus `_r3` retain previous
synthetic attempts until cluster cleanup. Four regression clones:
`chatto_b_test_a1c9ec4cd400c57d`, `chatto_b_test_c1dc74d866ceedc2`,
`chatto_b_test_3c0b864389b98365`, `chatto_b_test_5df1760f953e6637`.
All ten databases belong to this verified new cluster; no existing application
database was queried. Credentials are random test-only values, never sourced from
private .env files. One initial helper assertion printed an unused synthetic runtime
password; it was rotated before role creation. No password is included in source/docs.

| Validation | Actual final result |
|---|---|
| fresh full original + additive chain | PASS 13/13, real Prisma deploy/history/checksums |
| upgrade | PASS original 10 → 13; 47 original synthetic rows compared exactly after excluding only new defaults/NULL columns |
| knowledge zero backfill | PASS 3 existing merchants; new merchant missing row/first-write semantics passed |
| historical integrity | PASS seven validated composite FKs, four old targets, LINE partial claims/proof NOT VALID, activation/SetNull, duplicate NULL audits, DRAFT/ACTIVE/archive, NULL/zero/currency and vector768 preserved |
| P2 SQL matrix | PASS 75/75; valid and invalid scopes/states, CAS, ledger limits, compaction, deletion, exact grants, UTC/Bangkok and terminal merchant cascade |
| concurrency/failure matrix | PASS 10/10; 8 static writers, 8 rule writers, opposite moves, shared/exclusive barriers, trigger-failure rollback, decision race, CAS race, reconnect/draining |
| backup/restore | PASS 33 tables including history, 90 synthetic rows, row hashes/schema/FKs/indexes/triggers/functions/ACLs/runtime attributes; restored draining delete still denied |
| archive | 192006 bytes; SHA256 d391a302929477dbafb51f6bf607239c736b98c267276707d21e6bcc9108d8bc |
| schema drift | PASS empty Prisma diff on final fresh, upgrade and restore |
| client | PASS validate + generate; API resolves actual generated 32-model client |
| builds | PASS shared/config/API/AI under strict TS; no package/lock changes |
| P1 contracts/boundary/API offline | PASS 13 + 6 + 66 = 85/85; boundary intercepts zero outbound generation/embedding attempts |
| unchanged existing DB tests under exact whitelist | PASS onboarding 1, store/import 1, settings 1, activation 10 = 13/13, skipped 0 |

Upgrade pre/post raw row JSON hashes differ as expected because new columns exist:
before `22cc1de30f05e79f6396373209ea37ec5cfb74cfb2288d9b9a4d00befbe8c3fa`,
after `b00a51a63e45d2b105fa962fc5b925663d59a25ffba4465ddab4d9df2cb3cde8`.
Row-by-row normalized comparison passed; no original field was rewritten. Restore
normalizes only the verified distinct database name in information_schema ACL views.
Five CHECKs deparse with equivalent AND/cast formatting after pg_restore; both
definitions were reparsed against identical column types and required to produce
identical canonical CHECKs. No predicate or validation flag was waived.

### Actual command inventory and resolved failures

`T` below is the exact temporary root above. Every child uses an allowlisted target,
sanitized environment, test-only DATABASE_URL and a preload denying private dotenv
reads. Prisma workspace wrappers were inspected and never executed. No install or
automatic package lifecycle hook was needed. Temporary harnesses are not permanent
source additions and are removed with the task resources after evidence capture.

| Actual command / equivalent child invocation | Result |
|---|---|
| read-only git root/status/worktree/show-ref/pinned show/hash checks; `git diff --check` | PASS; preservation details below |
| curl official ZIP/checksum, Get-FileHash SHA256, selected bin/lib/share extraction | PASS after permitted network retry; initial restricted curl exit 7 |
| task `initdb --encoding=UTF8 --locale=C --auth=scram-sha-256` with fresh maintenance password file | PASS |
| task `pg_ctl start -D T/pg-data-6ad4a848` and explicit loopback config | PASS; initial restricted-token error 87 resolved by authorized process launch |
| task `psql -X -w -h 127.0.0.1 -p 59677 -U <test role> -d <allowlisted db> -v ON_ERROR_STOP=1` | PASS identity/isolation/DDL/tests; passwords only in child environment |
| `node T/prepare-db.cjs` | PASS after IP-mask representation/unused synthetic-password encoding helper fixes; no DB mutation before isolation assertions passed |
| `node T/migrate.cjs fresh full` | PASS on draft and final cycles; child: direct Prisma CLI `migrate deploy --schema <isolated copy>` |
| `node T/migrate.cjs upgrade preproof`; `node T/fixtures.cjs legacy` | PASS; 7 old migrations then synthetic unverified legacy LINE row |
| `node T/migrate.cjs upgrade baseline`; `node T/fixtures.cjs full` | PASS; 10 old migrations; first full fixture attempt rolled back for missing required handover assignment status, corrected |
| `node T/snapshot.cjs before`; `node T/migrate.cjs upgrade resume`; `node T/snapshot.cjs after` | PASS; initial Windows CRLF table-name parsing helper corrected |
| `node T/reset-task-databases.cjs` | PASS once before any persisted executions; only three positively verified empty-of-executions task databases recreated |
| `node T/next-validation-cycle.cjs` | PASS; final r3 targets created while earlier synthetic draining records/archive remained intact |
| `node T/validate-db.cjs` | final 75/75; first draft 46/63 with 17 failures (timezone, maintenance-only mutation tests and error matcher); all resolved without widening grants |
| `node T/concurrency.cjs` | 10/10; actual separate sessions and commit races, no lost increments/deadlock in declared cases |
| `node T/restore.cjs`; earlier `node T/restore.cjs verify` | final PASS; child pg_dump `--format=custom --file <task archive> --dbname <upgrade>` and pg_restore `--exit-on-error --dbname <restore>` with fixed host/port/test maintenance role |
| restore comparison attempts | first Node comparator exhausted heap on large metadata diff; fixed database-name normalization and PostgreSQL CHECK parse/deparse equivalence, not data or assertions |
| `node T/prisma-checks.cjs` | PASS final; direct CLI validate/diff/generate. Initial P1012 required composite audit unique; two isolated client-resolver failures resolved by invoking installed generator-build/index.js explicitly, autoinstall disabled |
| direct CLI `migrate diff --from-schema-datasource <temp schema> --to-schema-datamodel <temp schema> --script --exit-code` | final fresh/upgrade/restore all exit 0, empty migration |
| `node T/build-regression.cjs` | PASS; invokes installed pnpm9.12.0 CLI directly with `--filter @chatto/shared build`, config build, API build, AI build |
| `node --test scripts/ai-contract.test.cjs` (shared cwd) | 13/13 |
| `node --test scripts/p1-local-boundary.test.cjs` (AI cwd) | 6/6, zero AI transport attempts in declared matrix |
| `node --test --test-concurrency=1 tests/tenant-security.test.cjs tests/latest-messages.test.cjs tests/onboarding.test.cjs tests/store-information.test.cjs tests/catalog-parser.test.cjs tests/merchant-ai-settings.test.cjs tests/merchant-activation.test.cjs` (API cwd) | 66/66 |
| `node T/existing-db-regressions.cjs` | PASS; unmodified assertions on four verified clones, actual runtime whitelist |
| `node --require T/deny-dotenv.cjs --test tests/onboarding-db.test.cjs`, store-information-db, merchant-ai-settings-db, merchant-activation-db (separate API invocations) | 1/1, 1/1, 1/1, 10/10; no skips; real PostgreSQL + mocked provider/loopback fixtures |
| `node T/preservation.cjs` | PASS; exact source allowlist, original files/index/refs/reports, staged empty and diff check |

Source read helpers and a Windows rg shell-glob read error were corrected without
source mutation. Read-only source inspection is not counted as a test pass.
Protected cloud-coupled AI suites remain deferred to P5; stale `test:auth` still
references an absent file. The legacy tenant DB runner deliberately omits old FKs
for corruption tests and the Docker activation runner grants ALL: neither was used
as evidence for the P2 schema or exact whitelist. Existing assertion/gold files were
not modified. Web/browser/full-root/Docker/model/live LINE/SQL-service/provider-reset
tests remain unexecuted. Mocked LINE tests do not certify live delivery or new QA.

### Gate disposition and owner prerequisites

| Gate | Passed P2 portion | Still pending |
|---|---|---|
| V03 | unchanged onboarding/store/import DB assertions, DRAFT semantics, trigger rollback/exact role | authorized ACTIVE snapshot/QA integration |
| V06 | seven old FKs, new purpose/tenant associations, immutable bindings, protected vectors/source | live principal/capability/receipt/cache authorization |
| V08 | exact-role READ ONLY, row-lock/write rejection, shared advisory barriers | P4 compiler/executor, bounded statement completion and receipt registration |
| V11 | full chain/checksums, revision concurrency/ABA, grants, restore | live consistent snapshots/cache refresh/receipts |
| V12 | four dimensions, bounded ledgers/compaction, deletion/reconnect/CAS | admission/queue fairness, real provider/DB terminal proof and reset recovery |
| V14 | logical key/unique execution association and race/immutability | H-A writer transaction, SDK/gateway/LINE reservation/delivery/crash behavior |

O04 remains open: retention duration/minimization, operator reset authority, recovery
seals and cleanup protocol. New NO ACTION scope FKs retain even terminal references
until reviewed cleanup; in particular P3 must coordinate session logout/revocation
and parent deletion before enabling real MCP executions. Do not silently fail logout,
discard resource ownership or disable guards to work around retention.
O05 remains open for actual model/digest/hardware/topology/live integration; only the
disposable DB portion is evidenced. O07 actual legacy-data/NOT VALID/duplicates and
optional audit-ticket hardening remain uninspected/unapproved. O08 requires explicit
P3 and applicable product-milestone authorization. No retention duration, cloud
fallback, extra lifecycle table/service, automatic rollback or deployment is added.

### Source provenance and preservation

Checkpoint `59acb137799e222644fbfbac4fcbf2c1a366c24a`, branch
`integration/local-llm-rebuild`, remained unchanged with no staging. P is
`d936580c06f7af8ef27fc14da7c57a2edf5a28e7`; M is
`604ffb6035f84efd9e74d935d5fab5b7f639c054`. Direct pinned reads verified P schema
blob `fec8925195c3473875bb1838385d9a3c245e559d`, grants
`dac8fafc2d795c603fc5953ca6ed1a9ef883b7f1`, M revision migration
`aa04f6c92be56cefdbe8b527b9a8efc964bcaa43` (SHA256
728d5214b2f8b6f5116b6b4b729d36a7de0b1fd017774702c5a1c3657a2e1149).
P settings writer blob `557f4057a3c8d95da154278a4d88a8f8cf3f5624`, activation
`936c90b73b208e19c8a912902cc31759cd8ff7f2`, LINE runtime
`a42d36f4859913644b7b57a379a5fcf5bafba53e`, PrismaService
`0bb7874c2f3ececc412b72185abf397e6281ff06` and M safety writer
`e21024f65ddefee98472a051c5d8a54e874ba343` were reviewed, not edited.

All 389 protected candidate tracked files and all 395 original tracked/report files
match preflight raw hashes. Original remains dev at
`8e7a82eae0c9605663dcd97252e715fb7b19459b`; original raw index SHA256 remains
`ac3a846e90675aa477d67ab8ecb597536a95b50830ad0b024d45730110c8acc5`.
All refs/worktree registrations remain identical. Frontend/auth/P1 contracts/AI
entry, original P/M sources, manifests/lock, tests/gold, AGENTS and six reports are
unchanged. No private credentials were copied into the seven source files.

| Original migration | SHA256 of pinned LF Git blob (raw working-file equality checked separately) |
|---|---|
| 20260620085648_phase_2_foundation | d922f629615d661926ad5d47e15e91fc2a92e30806f897d51752cb12d6d1eb49 |
| 20260923000000_google_oauth | ab126a6be52f372edd6cbd9a46015967ecaa9c1645c924dccb0447147f4a374b |
| 20260929000000_line_login | 25283a007681059d41b574914b07972a56d3014875be94e164474bac7cea0c86 |
| 20261002000000_store_information_catalog_import | 96544d6f30553e8aa4d0ac0f7ce9bec265a9638faecd3a17b90a440ae182d708 |
| 20261003010000_line_credential_states | 6625271241a5d8705eb653f68abff0391ec1c4e6d8e9d111a912be6ba9b8ad3a |
| 20261003020000_line_credential_columns | 56e34095ee0830908d4d7bebb218a9990b862cc80bb6e486de39bf8b71b63788 |
| 20261003030000_tenant_composite_relations | 1d610bc9a234e278d77149a7230553c434443dac6baa3927563a37ad69006dc8 |
| 20261003040000_line_active_constraints | 5913f8e5975052e04a0f6a82dfda0eb0d317cdcf3ec6aa041eead89956ffcc74 |
| 20261006000000_merchant_ai_context_settings | 3c18e61986ef8eb605571db36dd62300b139258b18ee730edf79f075f5adeb11 |
| 20261006010000_merchant_ai_activation | 260b5965c63c2144788bb2c68d085fa4605fe15a3b4d31d965efaff10264ee46 |

Reports 01–06 remain untracked and identical in both workspaces:

| Report | SHA256 |
|---|---|
| 01 | dcc8e3ff180d60d3a070e7664353bd1fbc2180025cc0d4189cae53ca4ac220ce |
| 02 | b581603cf9d5a9ffbee3215f577aca713f3e6afb7163aec185986c5ac6963160 |
| 03 | 57760072fd052cb8947af7641fb3077833a6b07128813feea7f9a5d610f49dbe |
| 04 | 99b6db98fec8ddaf9705dff6d23159f509c4bdebd7174191001baa912ba1becc |
| 05 | 7013deaa69b3e902b7c8aac7d8a2d97e0d44581b5672482b918a8d83f8920b53 |
| 06 | a7dbefdd22b3851b68ca03a2a18109b08e1186cfd181dd9fa99098c75ad30882 |

### Final resource and Git state

Shutdown/cleanup completed. `node T/stop-task-postgres.cjs` verified the exact
system identifier/storage, ten task database identities and zero other client
connections. The sandbox first rejected the stop signal with Operation not permitted;
the authorized elevated retry stopped only PID 13776's task cluster. Its log ends
`database system is shut down`, the process is absent and postmaster.pid is gone.
The earlier start helper had retained inherited process pipes; after shutdown its
late postmaster.pid read returned ENOENT. This helper exit did not invalidate the
independently verified running-cluster/test evidence or the successful shutdown.

PowerShell's first nonrecursive junction removal returned NullReferenceException.
The three positively identified task-only junctions were then unlinked without
traversing their API dependency target. After verifying exact absolute boundaries,
no postmaster.pid and zero remaining reparse points, native PowerShell removed only
T: 8161 task files / 723243449 bytes. The PostgreSQL binary/archive/storage, ten
synthetic databases, password files, temporary schemas/harnesses/logs and synthetic
dump are removed. No original .tmp content, database volume or application service
was removed. No global PostgreSQL installation/service was created.

Global roles were not claimed to be restored by pg_dump: the restore used the same
isolated cluster and verified existing role attributes/effective restored database
ACLs separately. No actual deployment role/credential was inspected or altered.

Generated ignored Prisma/build outputs remain for local review, including the
32-model API client. No application database configuration changed. Final source
changes are exactly the four ADAPT and three ADD paths listed above, with no deletes;
the six pre-existing reports remain untracked. Staged diff is empty, HEAD stays at
59acb137 and the original workspace/index/refs remain unchanged. `git diff --check`
passes; Git's LF/CRLF working-copy notice is not a whitespace failure. Stop at P2.

## Why Commerce and Subscription Tables Are Excluded

Phase 2 is focused on onboarding, channel integration, data foundations, conversations, AI scaffolding, and handover structure. Payment, order, subscription, and inventory tables are intentionally excluded so the team can avoid premature implementation of commerce operations before the messaging and AI workflow foundation is stable. This keeps the schema expandable back to the full Core V2 model later without renaming the retained Phase 2 tables.
