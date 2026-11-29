# Chatto Rebuild — Part 3: Deep Compatibility Analysis

## 1. Executive Summary

รายงานนี้เปรียบเทียบ original committed source แบบ static หลังอ่าน Part 1 และ Part 2 รวมภาคผนวกครบ ใช้ Multi-tenant เป็นแหล่งอ้างอิง Web Platform และ MCP เป็นแหล่งอ้างอิง Local AI Engine ตามการตัดสินใจของเจ้าของโครงการ ไม่มี implementation, migration, live inference หรือการเลือก final integration strategy ในงานนี้

**ข้อสรุป: ทั้งสอง branch มีพื้นฐานร่วมกัน แต่ไม่ใช่ drop-in replacement และการย้ายเฉพาะ `apps/ai-service` ไม่เพียงพอที่จะรักษา MCP Backend QA capabilities พร้อมพฤติกรรมของ Multi-tenant** [VERIFIED SOURCE FACT: E03–E14; INFERRED: ผลการต่อระบบโดยตรง]

| ข้อค้นพบหลัก | ผลต่อ compatibility | หลักฐาน |
|---|---|---|
| P ไม่ส่ง `backend_retrieval`; M เลือก Backend QA เมื่อ flag เป็น true และ provider เป็น `ollama` เท่านั้น | ย้าย AI อย่างเดียวจะเข้า inline path ซึ่งไม่มี SQL planner/live hydration/evidence renderer แบบ Backend QA | E04P:73–110, E11M:22–45 |
| M ไม่มี `execution`, `policy_denied`, `vector_sync_allowed`, `ai_profile` ใน Zod object | request ผ่านได้บางส่วน แต่ฟิลด์เหล่านี้ถูก strip ก่อนใช้ ไม่รักษา deadline และ merchant policy semantics | E03P, E14M:9–64 |
| M Backend QA ต้องเรียก version/snapshot/query กลับ API | P ไม่มีสาม endpoints, `ReadonlyQueryService`, compiler หรือ revision model/migration | E06P/M, E07–E09M, E12–E13M |
| P คุม session/membership, LINE credentials, activation epoch และ tenant FKs; M มี safety audit/ticket/transition จริง | คัดลอก backend M ทั้งชุดจะสูญเสีย platform/security controls; คัดลอก safety serviceตรง ๆ ก็ขัดกับ P reply reservation | E15–E21, E23–E25 |
| P มี 30 models; M มี 26; ร่วมกัน 25 | physical catalog/knowledge columns ใช้กับ M scoped SQL ได้จากการอ่าน schema แต่ไม่ได้แปลว่า revision/API/grants/answer semantics พร้อม | E02, E07–E09 |
| P stock unknown ใช้ `stock_known:false` คู่ legacy numbers; M ใช้ nullable quantities | M strip flag; unknown อาจถูกตีความเป็น known zero ใน consumer ที่อ่านเลขโดยตรง และ SQL ถือ reserved NULL เป็น 0 | E03, E05, E07M |
| M QA ใช้ binary acceptance 0/1; inline ใช้ heuristic evidence confidence | threshold, guardrails, fallback และ settings ไม่เท่ากันระหว่างสอง M paths หรือกับ P | E11–E12, E30–E31 |
| P deadline 20s รวม export; M per-call Ollama 60s และอาจเรียก generation ถึง 4 ครั้ง | ไม่มี source guarantee ว่า M จะจบภายใน P budget; M ไม่ส่ง cancellation ต่อไปยังงาน downstream | E04, E12–E13, E28–E29 |
| ทั้งสอง branch ยังมี Gemini implementation และ OpenAI configuration/stub | คำว่า Local/default Ollama ไม่เท่ากับไม่มี cloud dependencies; ยังไม่ได้ลบอะไร | E26–E27, E35–E36 |

การจัดประเภททั้งหมดหมายถึง **source compatibility** เท่านั้น ไม่ยืนยัน build, deployment, applied migrations, model quality, latency หรือความปลอดภัยของ runtime จริง ข้อกำหนด full local เป็นบริบทอนาคต ไม่ใช่คุณสมบัติที่พิสูจน์แล้วของ source ทั้งชุด

## 2. Inspection Metadata

| รายการ | ค่าที่บันทึก |
|---|---|
| วันที่ / timezone | 28 พฤศจิกายน 2026 / Asia/Bangkok |
| Workspace | `C:\Users\User\Chatto-AI-Commerce-Assistant-1` |
| Branch / HEAD ก่อนและหลัง inspection | `dev` / `8e7a82eae0c9605663dcd97252e715fb7b19459b` |
| Tracked modifications / staged changes ก่อนงาน | ไม่มี / ไม่มี |
| Pre-existing untracked files | `docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md`, `docs/rebuild-study/02_MCP_SOURCE_ANALYSIS.md` |
| Output conflict check | Part 3 ยังไม่มี ก่อนเริ่มสร้าง |
| Part 1 SHA-256 | `DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE` |
| Part 2 SHA-256 | `B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160` |
| วิธีตรวจ | `git show`, `git diff`, `git grep -n`, `git ls-tree`, `git merge-base`, refs/status และ in-memory schema comparison |
| สิ่งที่ไม่ได้ execute | install/build/test/migration/Docker/model download/inference/external API/production DB |
| ขอบเขตไฟล์ | สร้างรายงานนี้เพียงไฟล์เดียว; ไม่แก้ Part 1/2, AGENTS.md หรือ application |

ใช้ `git -c safe.directory=C:/Users/User/Chatto-AI-Commerce-Assistant-1` แบบ per-command เพื่ออ่าน repository ownership boundary ไม่ได้แก้ Git config ไม่มี fetch/checkout/worktree/ref/index mutation และไม่มี temporary/helper files

**Evidence vocabulary:** `VERIFIED SOURCE FACT` = ตรวจ declaration/control flow/blob โดยตรง; `INFERRED` = ผลที่อนุมานเมื่อต่อ source เหล่านั้น; `PARTIALLY VERIFIED` = ยืนยันบางชั้นแต่ไม่ครบ end-to-end; `HISTORICAL EVIDENCE` = ข้อมูล run/report เก่า; `UNVERIFIED` = ยังไม่มีหลักฐานเพียงพอ ตาราง source comparisons ด้านล่างเป็น VERIFIED SOURCE FACT เว้นระบุ label อื่น ส่วน Potential Consequence เป็น INFERRED

**Classification:** `IDENTICAL` ใช้กับ implementation/blob หรือ normalized schema declarations ที่ตรวจว่าเหมือนจริง; `COMPATIBLE` ใช้กับ interface/behavior ที่เข้ากันได้จาก source; `PARTIALLY_COMPATIBLE` มีส่วนเหมือนและส่วนต่าง; `INCOMPATIBLE` ต่อโดยตรงแล้วขาดพฤติกรรมที่ต้องรักษาหรือไม่ทำงาน; `MISSING_IN_MULTI_TENANT` / `MISSING_IN_MCP` ระบุความสามารถเฉพาะอีกฝั่ง; `UNVERIFIED` ยังตัดสินไม่ได้ ไม่ใช้จำนวนไฟล์เหมือนกันเป็น proof ของ end-to-end compatibility

## 3. Source Snapshot Verification

นิยาม **P** = branch `feature/multi-tenant`, commit **`d936580c06f7af8ef27fc14da7c57a2edf5a28e7`** และ **M** = branch `feature/mcp-confidence-guardrail`, commit **`604ffb6035f84efd9e74d935d5fab5b7f639c054`** ทุก E-ID และ P/M line reference ในรายงานนี้ผูก exact hashes นี้ตลอด ไม่อ้าง source บน working-tree `dev`

ทั้งสอง object ผ่าน `rev-parse --verify <hash>^{commit}` และอ่าน blobs ได้; remote-tracking refs ที่มีในเครื่องตรงกับ pinned baseline ทั้งคู่ ไม่มี local heads ชื่อสอง feature branches ใน workspace นี้ ไม่ fetch จึง **UNVERIFIED** ว่า server-side remote heads ปัจจุบันตรงหรือไม่

| Local / remote-tracking ref | Object ID |
|---|---|
| `refs/heads/dev` | `8e7a82eae0c9605663dcd97252e715fb7b19459b` |
| `refs/remotes/origin/HEAD` | `8e7a82eae0c9605663dcd97252e715fb7b19459b` |
| `refs/remotes/origin/dev` | `8e7a82eae0c9605663dcd97252e715fb7b19459b` |
| `refs/remotes/origin/feature/ai-integration` | `8759b6f543aaf9432385364cbd5787a47c857f5e` |
| `refs/remotes/origin/feature/line-integration` | `429aa8095561e68067b793da151fc280f216a64e` |
| `refs/remotes/origin/feature/mcp-confidence-guardrail` | `604ffb6035f84efd9e74d935d5fab5b7f639c054` |
| `refs/remotes/origin/feature/multi-tenant` | `d936580c06f7af8ef27fc14da7c57a2edf5a28e7` |
| `refs/remotes/origin/feture/Authen-google` | `ef80db2574b531ec2bc7aacb425b94f651ac36af` |
| `refs/remotes/origin/main` | `386eeed2dcaccffddd07973b9a53fba5ddf69dfc` |

Common merge-base คือ `8759b6f543aaf9432385364cbd5787a47c857f5e` แต่ไม่ใช้ base แทน pinned endpoints; ไม่ใช้ `integration/multi-tenant-local-llm` หรือ archived implementation overlays เป็นหลักฐาน implementation

### ความสัมพันธ์กับรายงานเดิมและข้อขัดแย้ง

| ประเด็น | สิ่งที่อ่านได้ / การจัดการ |
|---|---|
| Part 2 เคยหา Part 1 ไม่พบ และทำใน `C:\Users\User\Chatto-AI-Commerce-Assistant` | เป็น provenance ของงานเดิม ปัจจุบันทั้งสองรายงานมีใน workspace `...-1` และอ่านครบ ไม่แก้ข้อความเดิม |
| Part 2 บันทึก local M branch ไว้ | workspace นี้ไม่มี local feature head; remote-tracking M ตรง commit ไม่ silently สร้าง branch หรือเปลี่ยน baseline |
| Part 1 ระบุ handover เป็น signal; Part 2 ระบุ persist ticket | ถูกทั้งคู่เมื่อแยก branch; ไม่ใช่ capability ที่ย้ายตาม AI service มาเอง (E19, E24–E25) |
| Part 2 เรียก settings/response fields optional ตาม TS | runtime validator บังคับ confidence, guardrails, actions=[]; optional declaration ไม่เท่ากับ optional wire acceptance (E03M, E24M) |
| Part 2 test intent ว่า internal endpoints authenticate ก่อน work | M ใช้ manual token check ใน handler; Nest global validation pipe ทำก่อน handler จึงไม่เท่ากับ P class guard ก่อน DTO validation (E06, E37) |
| Part 2 archived inventory heading “129 files” | มี original `docs/implementation/...md` หนึ่งไฟล์ถูกรวมในกลุ่มนั้นด้วย; actual `outputs/.../implementation/` มี 128 files, outputs ทั้งหมด 240; ไม่ใช่ original application 129 files |
| “Full Local” / report quality claims | M ยังมี explicit Gemini paths; historical run source ไม่ตรง exact M ทุกไฟล์ จึงไม่ยกผลเก่าเป็น current runtime proof (E26–E27, E41) |

## 4. Repository and Module Comparison

### 4.1 Git blob inventory

นับจาก tracked trees ทั้งสอง snapshot; shared path จัด identical เมื่อ blob ID ตรงเท่านั้น รวม tests/config/assets ภายใน area ไม่ใช้ rename detection หรือ archived overlays มาทดแทน source

| Area | P files | M files | Same blob | Changed same path | P only | M only |
|---|---:|---:|---:|---:|---:|---:|
| `apps/web/` | 130 | 49 | 21 | 27 | 82 | 1 |
| `apps/api/` | 141 | 73 | 35 | 26 | 80 | 12 |
| `apps/ai-service/` | 31 | 52 | 6 | 15 | 10 | 31 |
| `packages/shared/` | 3 | 3 | 2 | 1 | 0 | 0 |
| `packages/config/` | 3 | 3 | 2 | 1 | 0 | 0 |
| `docs/` committed | 55 | 14 | 2 | 5 | 48 | 7 |
| `outputs/` | 0 | 240 | 0 | 0 | 0 | 240 |

Whole tree P=389, M=446 files; M original application/config/docs/scripts=206, historical outputs=240. นับ docs ไม่รวม untracked study reports งานนี้ [E01]

### 4.2 Module Compatibility Matrix

| Module / responsibility | P | M | Compatibility | Evidence |
|---|---|---|---|---|
| AI intent classifier, context builder, memory loader, chunker, legacy `AiResponse` | deterministic classifier / aggregation / empty memory / chunker | same blobs | IDENTICAL เฉพาะไฟล์ ไม่รวม orchestration | E01, E32 |
| Health controllers/services, PrismaModule, chat mapper/DTO, latest-message DTO | common definitions | same blobs | IDENTICAL | E01, E03, E37 |
| Generic resource module declarations | common products/variants/images/KB/vectors/customers/messages/roles/permissions/handover/logs | same wrapper blobs | IDENTICAL declarations; factory policy ต่าง | E01, E38 |
| Web routes/layout/dashboard/feed | session + selected merchant + readiness | mock platform + unscoped feed | INCOMPATIBLE เมื่อใช้แทน P | E18, E20–E21 |
| Auth / merchant management | OAuth/session/membership/real create | scaffold mock register/login/merchant CRUD | MISSING_IN_MCP สำหรับ P flows | E15–E17, E38 |
| Store/FAQ/import/LINE setup/settings/activation | real modules | ไม่มี modern modules | MISSING_IN_MCP | E16–E21 |
| `ai-integration` | policy export + 20s + identity validation | backend flag + 150s + response safety persistence | PARTIALLY_COMPATIBLE | E03–E04, E24–E25 |
| `internal-ai` export/history | tenant checks + modern settings | revision/snapshot + legacy settings | PARTIALLY_COMPATIBLE | E05–E06 |
| `ReadonlyQueryService` + compiler | ไม่มี | AST compiler + scoped read-only transaction | MISSING_IN_MULTI_TENANT | E07–E08 |
| AI entry/orchestration | index monolith + RequestBudget | app/ChatPipeline/QaEngine/MCP modules | INCOMPATIBLE ใน policy/deadline/selection semantics | E10–E14, E28 |
| RAG | weighted cosine/lexical/intent | dense/BM25/RRF/optional deterministic rerank | PARTIALLY_COMPATIBLE | E29, E33 |
| Embeddings | Gemini + P metadata | Ollama/Gemini/none + stricter identity | INCOMPATIBLE vector reuse โดยตรง | E27 |
| LLM façade | mock/Gemini/OpenAI stub | Ollama/Gemini/mock/OpenAI reserved | PARTIALLY_COMPATIBLE | E26 |
| Guardrail/confidence/evidence binding | mock guardrail / classifier score | actual input/context/output gates, QA binding | MISSING_IN_MULTI_TENANT สำหรับ M controls | E30–E31, E34 |
| Modern merchant policy/trusted catalog fallback/budget/auth policy | P-specific modules | ไม่อยู่ M tree | MISSING_IN_MCP | E01, E18, E28, E39 |
| Schema/migrations | auth/tenant/LINE/settings/activation | static knowledge revision | PARTIALLY_COMPATIBLE; histories diverge | E02, E09 |
| Shared domain/config exports | ChannelStatus additions + nullable user email + strong config guidance | older enums/email + global LINE keys | PARTIALLY_COMPATIBLE | E40 |
| Docker/root scripts | same monorepo targets; Node22 | Node20 + external Ollama + auto db-init | PARTIALLY_COMPATIBLE | E35–E36 |

Duplicate contracts อยู่ API `ai-contract.types.ts`, AI `types/ai-contract.types.ts`, shared `AiResponse` และ web settings types ไม่ใช่ schema เดียวกัน M Zod runtime เป็นอีกชั้นหนึ่ง (E03, E14, E40) Cross-app coupling ที่สำคัญคือ API→AI HTTP, AI→API callbacks, shared build order, P AI policy tests require API compiled defaults และ browser fixture tests ใช้ API defaults ไม่มีหลักฐานว่า shared/config package เป็น runtime authority ของทุก app

## 5. Platform Compatibility

| Platform behavior | P actual implementation | M actual implementation | Compatibility / dependency | Evidence |
|---|---|---|---|---|
| Routes | `/`, `/login`, `/merchants`, `/merchants/new`, `/merchants/[merchantId]`, `/onboarding`, `/onboarding/store`, `/onboarding/store-information`, `/onboarding/[step]`, dashboard + products/faq/conversations/handover/settings | `/`, `/auth`, dashboard + same six dashboard areas | MISSING_IN_MCP สำหรับ login/merchant/onboarding; shared URLs ไม่รับประกัน layout/behavior | E01, E20 |
| Login/logout/session | Google + LINE Login, opaque session cookie, ACTIVE user, expiry/revoke | mock tokens/profile; `/auth` scaffold | INCOMPATIBLE; DB/session dependency ไม่มี Gemini | E15 |
| Merchant selection/creation | authorized memberships, explicit selection, real create | mock IDs/placeholder | MISSING_IN_MCP; ไม่ควรให้ AI callerเลือก tenantแทน session/channel | E16, E20 |
| Onboarding | six steps จาก persisted prerequisites | ไม่มี workflow | MISSING_IN_MCP; settings/LINE/DB readiness ไม่เรียก model | E17, E21 |
| Dashboard | real scoped latest feed/readiness/activation + mock business charts | unscoped latest feed + mock business widgets | PARTIALLY_COMPATIBLE สำหรับ visual scaffolds; tenant feed INCOMPATIBLE | E20, E23 |
| Catalog | upload parser CSV/XLSX/structured PDF, preview/confirm, new DRAFT | generic products placeholder | MISSING_IN_MCP สำหรับ ingestion; P publish UI ยังไม่จริง | E17, E38 |
| FAQ | save/archive KnowledgeBaseDocument ผ่าน store info | generic KB placeholder | PARTIALLY_COMPATIBLE data representation; CRUD flowsต่าง | E05, E17 |
| LINE OA setup | per-merchant encrypted credentials/revision/proofs | global environment channel | INCOMPATIBLE tenant lifecycle | E19, E22 |
| AI settings | normalized modern profile; GET/PATCH + preview UI | settings page mock; legacy DB export | MISSING_IN_MCP modern flow; ดู §10 | E18, E20 |
| Conversation management | latest-message read; management pagesส่วนใหญ่ mock | latest-message read unscoped; management mock | PARTIALLY_COMPATIBLE; ไม่มี complete agent console ทั้งคู่ | E23, E38 |
| Human handover | signal ยังไม่ route ticket | API safety สร้าง ticket/transition; UIยังmock | MISSING_IN_MULTI_TENANT backend capability; ไม่ใช่ complete human service | E19, E24–E25 |
| Activate/pause/readiness | Owner command, DB audit, proof + settings + activation epoch | conversation AI_ACTIVE check; ไม่มี merchant activation | INCOMPATIBLE ถ้าแทน P checks | E21, E25 |

P platform CRUD/auth/onboarding/settings/activation ไม่พึ่ง Gemini โดยตรง AI automatic reply พึ่ง generic chat contract; current engine generation/embeddings เป็นจุดที่ผูก Gemini Readiness เป็น persisted configuration ไม่ใช่ AI HTTP/model readiness; Compose startup ยังคงรอ AI health ดังนั้น code isolation ไม่เท่ากับ startup independence (E04, E19, E21, E26–E27, E35)

## 6. Backend Compatibility

### 6.1 Controllers, guards, DI และ error boundaries

| Boundary | P | M | Compatibility / implication | Evidence |
|---|---|---|---|---|
| Internal AI controller | class `InternalServiceGuard` ก่อน pipes; UUID pipes, vector DTO, no-store | manual token check ใน methods; query DTO; exportsใช้ TS interface/query string | PARTIALLY_COMPATIBLE; auth/validation orderingและinput guaranteesต่าง | E06, E37, E39 |
| InternalAiModule | Prisma + settings service composition | Prisma + ReadonlyQueryService | PARTIALLY_COMPATIBLE; ไม่ควรแทน moduleแล้วเสีย normalized settings | E05–E08, E18 |
| AiIntegrationModule | InternalAiModule + integration service | เพิ่ม AiSafetyService | PARTIALLY_COMPATIBLE; safety provider/persistence ไม่อยู่ใน AI app | E04, E25 |
| Browser APIs | session/membership/Owner/Origin guardsตาม route | authและmerchant CRUD scaffold; latest feed public | INCOMPATIBLE trust boundary | E15–E17, E23, E38 |
| LINE controller/service | UUID route, raw HMAC, runtime credential resolver, provider adapter | global route/config/signature, serviceส่งreplyเอง | INCOMPATIBLE channel/epoch/delivery behavior | E19, E22 |
| Product/KB/vector public CRUD | generic placeholders; real export/importเป็นอีก path | generic placeholders; internal export/SQLเป็นอีก path | IDENTICAL wrapper หลายไฟล์ แต่ไม่ใช่ authenticated CRUD persistence | E01, E05, E38 |
| Audit/handover modules | generic route declarations; activationใช้ AiActionLogจริง | safety serviceใช้ log/guard/ticket tablesจริง | PARTIALLY_COMPATIBLE schema; runtime responsibilityต่าง | E02, E21, E25 |
| AI failure | P throw → webhook failed_or_stale ไม่มี API fallback | M transport/invalidresponse → safe handover response แล้ว persist; context export errorอยู่ก่อน try | INCOMPATIBLE error semantics | E04, E19, E24–E25 |

### 6.2 Complete Local QA dependency trace

```mermaid
flowchart TD
  Caller[API chat caller] --> Integration[AiIntegrationService: fresh settings/history + backend flag]
  Integration --> HTTP[POST /mcp/chat]
  HTTP --> Schema[Zod chatSchema + merchant consistency]
  Schema --> Choice{backend_retrieval and exact ollama}
  Choice -->|true| QA[QaEngine]
  Choice -->|false| Inline[Inline MCP tool pipeline]
  QA --> Ollama[OllamaClient: planner + selector + bounded repairs]
  QA --> Backend[HttpKnowledgeBackend]
  Backend --> Version[GET knowledge-version]
  Backend --> Snapshot[GET knowledge-snapshot]
  Backend --> SQL[POST query]
  Version --> Revision[MerchantKnowledgeRevision + static triggers]
  Snapshot --> Export[InternalAiService: active products + knowledge]
  SQL --> Compiler[compileReadonlyQuery + pgsql-ast-parser]
  Compiler --> Readonly[ReadonlyQueryService + Prisma scoped transaction]
  QA --> Index[EmbeddingsService + RAM cache + RagService]
  QA --> Bind[bindClaims + deterministic customer renderer]
  HTTP --> Validate[API assertAiChatResponse]
  Validate --> Safety[AiSafetyService transaction: audit + optional ticket/state]
  Safety --> Delivery[LINE delivery lifecycle]
```

Diagram แสดง M dependencies ไม่ใช่ target architecture (E04M, E06–E14M, E24–E25M)

| Dependency | Data / behavior needed | มีใน P หรือไม่ | Finding |
|---|---|---|---|
| `QaEngine` | backend, Ollama, embeddings, RAG, guardrails, grounding/renderer/fallback classifier | ไม่มี QA class | MISSING_IN_MULTI_TENANT (E12M:1–237) |
| `HttpKnowledgeBackend` | INTERNAL_API_BASE_URL/TOKEN; version/snapshot/query HTTP 10s | มี callback config สำหรับ sync แต่ไม่มีสาม API | MISSING_IN_MULTI_TENANT (E13M:7–27, E06P) |
| Version | Merchant lifecycle ACTIVE/TRIAL; revision BigInt string; version `merchant:revision` | ไม่มี model/relation/query | MISSING_IN_MULTI_TENANT (E05M:74–90, E09) |
| Snapshot | lifecycle gate + active scoped products/KB; ไม่รวม stored vector/settings | P exportsมีแต่ไม่มี snapshot endpoint/gateชุดเดียวกัน | PARTIALLY_COMPATIBLE (E05P/M) |
| SQL service | UUID/lifecycle, Prisma read-only transaction + logical CTEs | Prisma/physical fieldsมี, serviceไม่มี | PARTIALLY_COMPATIBLE physical inputs; MISSING service (E02, E07) |
| SQL compiler | AST parser12.0.1, allowed dialect, rebuilt SQL+bound literals | ไม่มี parser dependencyหรือcompiler | MISSING_IN_MULTI_TENANT (E08, E36) |
| Runtime response validator | IDs + bounded text/score + coherent decision + guards + empty actions | Pเช็ค IDs/reply stringเท่านั้น | MISSING_IN_MULTI_TENANT (E04P:52–59, E24M) |
| Safety persistence | Prisma transaction lock, audit dedup, guards, ticket reuse, AI_ACTIVE→HANDOVER_REQUESTED | tablesมี แต่ service/decision persistenceไม่มี | MISSING_IN_MULTI_TENANT runtime; grantsยังไม่พอ (E02, E25, E39) |
| LINE cooperation | allow one handover notification while suppressing subsequent AI; epoch/revision/reservation consistency | P ownedJob บังคับ AI_ACTIVE ทุกช่วง | INCOMPATIBLE กับการใส่ M safetyตรง ๆ (E19P:139–148,218–244; E25M:60–72) |

**การย้าย AI app อย่างเดียวไม่พอ:** แม้ dependencies ฝั่ง npm ถูกจัดให้แล้ว P จะส่ง requestแบบเดิมเข้าสู่ M inline path; ถ้าเพียงเพิ่ม flag จะพบ missing backend APIs; ถ้าเพิ่ม APIโดยไม่พิจารณา settings จะเปิดการอ่าน authoritative corpusที่ไม่ผ่าน P pre-export policy; ถ้าเสียบ M safetyตรง ๆ handover transitionจะทำให้ P `ownedJob()` ไม่ยอม reserve/sendข้อความของ requestนั้น นี่เป็น control-flow inference จาก source ไม่ใช่ผลทดสอบ (E04–E14, E19, E25)

## 7. Chat Contract Matrix

### 7.1 Request: complete field-level comparison

Type shorthand: `s` string, `n` number, `b` boolean, `?` optional, `null` nullable; P/M เป็น API declarations + AI runtime consumers ไม่ถือ TypeScript interface เป็น validator โดยตัวมันเอง [E03, E10, E14]

| Field | Multi-tenant Type | MCP Type | Required/Optional | Actual Consumer | Behavioral Difference | Compatibility | Evidence |
|---|---|---|---|---|---|---|---|
| request_id | s | trimmed s 1..255 | required both | echo/API identity/audit | P channel hash; M original LINE `line_`+event ID; รูปแบบไม่ต้อง UUID | COMPATIBLE ปกติ; Mมีlength bound | E03, E19, E22, E14M:56–60 |
| merchant_id | s | trimmed s 1..255 | required | tenant export/retrieval/query | AIไม่ตรวจUUID; PinternalและMqueryตรวจ; header/bodyต้องตรงในM | PARTIALLY_COMPATIBLE | E03, E06, E07, E10M:63–66 |
| conversation_id | s | trimmed s 1..255 | required | history/identity/safety | AI serviceไม่lookupconversation; APIเป็นauthority | COMPATIBLE UUID producers | E03, E04, E25 |
| channel | line/web_chat/messenger | same enum + Zod | required | routing metadata | actual callersเป็นLINE; ไม่มี working web chat intakeในทั้งคู่ | COMPATIBLE enum; UNVERIFIED channelsอื่น | E03, E14M:57–59 |
| customer.id | s | trimmed s 1..255 | required | API safety scopes customer | DB UUID ไม่ใช่ LINE external ID; AI ไม่lookupownership | COMPATIBLE validproducer | E03, E25M:10–16 |
| customer.display_name | s? | s≤255? | optional | prompt input/mapper | P LINEไม่ส่ง; Mส่งชื่อเมื่อมี | COMPATIBLE | E03, E19P:210–212, E22M:395–405 |
| message.id | s | trimmed s 1..255 | required | history exclusion/audit | persisted inbound UUIDทั้งคู่ | COMPATIBLE | E03, E04, E25 |
| message.text | s | trimmed nonblank s≤5000 | required | classifier/planner/guards | P LINEรับได้10000; Mปฏิเสธยาว>5000/blank หลังtrim | INCOMPATIBLE accepted input range | E19P:78–84, E14M:59 |
| message.timestamp | s | ISO datetime offset | required | transport contract | Pmapper ISO; timestampส่วนใหญ่ไม่เปลี่ยนAI logic; arbitrary sไม่ผ่านM | PARTIALLY_COMPATIBLE | E03, E14M:59 |
| execution.deadline_at_ms | finite integer? runtime | ไม่มี | P optional/sent byAPI | P RequestBudget | M Zodstrip executionทั้งหมด; ไม่ใช้deadline | INCOMPATIBLE | E04P:35, E14M, E28P |
| ai_options | object? | object? | optional | pipeline selection/options | emptyได้; ไม่รับnull | PARTIALLY_COMPATIBLE | E03, E14M:60 |
| ai_options.language | s? | s≤20? | optional | Pprofileoverride; MThai detection/selector language | MThai customer textมีpriority; ไม่ enforce merchant chosenlanguageเสมอ | PARTIALLY_COMPATIBLE | E04P:100, E11M:54–55, E12M:93,203 |
| ai_options.top_k | n? | integer1..10? | optional | P/Minline retrieval | mapperทั้งคู่5; M QA hardcodes5ไม่อ่านoption | PARTIALLY_COMPATIBLE | E03, E11M:86, E12M:83–87 |
| ai_options.backend_retrieval | ไม่มี | b? | M optional | M ChatPipeline branch | Pไม่ส่ง; absence→inline; true+exactollama→QA | MISSING_IN_MULTI_TENANT | E04, E11M:24 |
| ai_context | object? | Zod object? | optional | context validation/retrieval | notnullable; Mstripunknownnestedfields | PARTIALLY_COMPATIBLE | E03, E14M:46–64 |
| ai_context.policy_denied | b? | ไม่มี | P optional | Ppolicy fallback | Mstrip; emptycontextไม่เท่ากับexplicitdenial | INCOMPATIBLE policy semantics | E04P:102, E14M, E18 |
| ai_context.vector_sync_allowed | b? | ไม่มี | P optional | Psync gate | Mstrip; inline syncเมื่อgenerated>0ไม่อ่านflag | INCOMPATIBLE | E04P:103, E11M:80–82 |
| merchant_settings.merchant_id | s | trimmed s1..255 | settings optional; field requiredifobject | scope assertion | Mตรวจsame merchantก่อนprovider I/O | COMPATIBLE | E03, E14M:67–78 |
| merchant_settings.store_name | s | s≤255 | requiredifsettings | Pprompt; Mplanner | selector/rendererMไม่รับsetting | PARTIALLY_COMPATIBLE behavior | E05, E12M:114,203,227 |
| merchant_settings.bot_name | s | s≤100 | requiredifsettings | Pprompt/mock; Mplanner/inlineLLM | MQA fixed greeting/rendererไม่ใช้botname | PARTIALLY_COMPATIBLE | E05, E11–E12 |
| merchant_settings.default_language | s | s≤20 | requiredifsettings | fallback language/metadata | MQAไม่ใช้default_languageแทนai_optionsเอง | PARTIALLY_COMPATIBLE | E05, E11M:28–29, E12M:93 |
| merchant_settings.ai_tone | s | s≤100 | requiredifsettings | Pprompt; Mplanner/inline | QAselector/rendererไม่applytone | PARTIALLY_COMPATIBLE | E03, E12M |
| merchant_settings.rules | s[] | s≤12000[] max100 | requiredifsettings | Pprompt; Mplanner/inline | MQAselectorไม่รับrules; Pmax20×500จากmodernDTO | PARTIALLY_COMPATIBLE | E14M:6–17, E18, E12M:114,203 |
| merchant_settings.enabled_features | boolean map | requiredfivekeys + booleancatchall | requiredifsettings | MQA product_qa; otherflagsส่วนใหญ่metadata | Pproduct_qa=trueเสมอไม่แทน8caps | PARTIALLY_COMPATIBLE | E03, E05P:371–376, E12M:122–142 |
| enabled_features.product_qa | b | b | required | MQAroute/productfilter | Pไม่มีmoderncontrolนี้; trueแม้showPrices/checkStockoff | INCOMPATIBLE policy mapping | E05P, E12M |
| recommendation/checkout/memory/human_handover | b each | b each | required | export/prompt metadata | MQAไม่gatehandoverตามhuman_handover; memoryloaderยัง[] | PARTIALLY_COMPATIBLE | E05, E11–E12, E32 |
| merchant_settings.ai_profile | modern MerchantAiSettings? | ไม่มี | P optionaltype แต่APIrequire | Ppolicy/prompt/output | Mstripทั้งprofileรวม8caps/pronoun/emoji/fallback | INCOMPATIBLE | E03P:155–171, E04P:79, E14M:9–17 |
| merchant_settings.handover_threshold | ไม่มีในPexporttype | n>0≤1? | M optional | Minlineconfidence | PDBมีแต่ไม่export; QAไม่ใช้merchanthreshold | MISSING_IN_MULTI_TENANT wirefield | E03, E05, E31M |
| products.merchant_id / products[] | s / ProductForAi[] | same + max1000 | context optional; innerrequired | chunkbuilder | Pexportไม่กำหนด1000bound; Mอาจrejectlargecorpusinline | PARTIALLY_COMPATIBLE | E03, E05, E14M:48 |
| product.id/merchant_id/name/status/updated_at | s each | same IDsbounded; otherstrings | required | scope/chunking/filter | active statuslowercase; updated_atไม่validateISO | COMPATIBLE normalexport | E03, E14M:25–29, E33M |
| product.description/category/brand | s/null optional | same; description≤12000 | optionalnullable | statictext | DBTextPไม่จำกัด12000; inlineMrejectoverlongdescription | PARTIALLY_COMPATIBLE | E02, E03, E14M:27 |
| product.price/currency/image_urls | n/null, s, s[] | same + finiteprice | required | Pnumericchunks; Mstaticmetadata | Mbuilderไม่ใส่priceในtext; QAอ่านSQLสด | COMPATIBLE shape; behaviorต่าง | E03, E33 |
| product.variants | variant[] | same max500 | required | chunkbuilder/exports | Pไม่มี500cap | PARTIALLY_COMPATIBLE | E03, E14M:29 |
| variant.id/product_id/variant_name/status | s each | same; IDsbounded | required | parent assertion/statictext | Mตรวจproduct_id==parent.id | COMPATIBLE normalproducer | E03, E14M:18–24,76–78 |
| variant.sku/color/size | s? | s? | optional | retrieval/SQLidentity | nullต้องomitทั้งคู่; Pexportทำแล้ว | COMPATIBLE | E03, E05 |
| variant.price/currency | n/null, s | same finiteprice | required | facts | missingpriceยังnull; nofabricatedprice | COMPATIBLE shape | E03, E14M:21 |
| variant.stock_known | b? | ไม่มี | P optional | Ptrustedfallback | Mstrip; ไม่ใช้flagรักษาunknown | INCOMPATIBLE meaning | E03P:98–102, E14M |
| variant.stock_qty/available_qty | n/n (legacy0unknown) | n/null each | required | exports/QA/renderer | numeric0ผ่านMschema แต่สูญเสียunknownflag | INCOMPATIBLE untransformed facts | E03, E05, E07 |
| variant.reserved_qty | n | n finite | required | availablecalculation | MphysicalreservedNULL→0; Pstock_known=false | PARTIALLY_COMPATIBLE | E03, E05, E07M:18–19 |
| variant.low_stock_threshold | n/null? | same finite | optionalnullable | metadata | noinventorymutation | COMPATIBLE | E03, E14M:23 |
| knowledge_base.merchant_id/knowledge_base[] | s/items[] | same max1000 | optionalwrapper; innerrequired | chunking | Pไม่มี1000cap | PARTIALLY_COMPATIBLE | E03, E14M:49 |
| knowledge item id/merchant_id/type/title/content/status/updated_at | s each | same; content≤200000 | required | retrieval/knowledge SQL | typeopenstring; contentPDBTextอาจเกิน; onlyactive | PARTIALLY_COMPATIBLE limits | E03, E14M:31–34 |
| vector_documents[] | VectorDocumentForAi[]? | same max5000 | optional | inline merge/re-embed | QA snapshotไม่โหลดstoredvectors | PARTIALLY_COMPATIBLE | E03, E05M:92–99, E14M:50 |
| vector id | s? | trimmedbounded s? | optional | stablechunk/sync | databaseUUIDauthorityแยกจากAIidSchema | COMPATIBLE validproducer | E03, E14M:35–39 |
| vector merchant_id/source_type/source_id/chunk_text/status | s each | same; chunk≤12000 | required | scope/retrieval/sync | Psyncไม่กำหนดtextcap; source_idpolymorphicไม่มีFK | PARTIALLY_COMPATIBLE | E02, E03, E14M |
| vector embedding/metadata | n[]/null?, object/null? | finite1..4096[]/null?, unknownrecord/null? | optionalnullable | embeddingidentity | JSONshapeได้แต่vectorspaceต่าง; QAไม่ใช้DBvectors | PARTIALLY_COMPATIBLE storage; INCOMPATIBLE legacyreuse | E03, E27 |
| conversation_history[] | messages[]? | max50messages? | optional | P12messages; Mlast8modelhistory | P/Mnormalexport12; inlineMfullcontextscan | COMPATIBLE bounds normalpath | E03, E05, E11–E12 |
| history.sender_type/content/created_at | s/s/s | s/s≤12000/s | requiredifrow | prompt/reference/clarification | human_agentเป็นopenstringได้; created_atไม่ISOvalidate; longcontentreject | PARTIALLY_COMPATIBLE | E03, E14M:51–53 |

### 7.2 Response, acceptance และ errors

| Field | Multi-tenant Type | MCP Type | Required/Optional | Actual Consumer | Behavioral Difference | Compatibility | Evidence |
|---|---|---|---|---|---|---|---|
| request_id/merchant_id/conversation_id | s each | s each | requiredboth | APIidentity | equalitychecksทั้งคู่; ไม่echo customer/message/channelสำหรับvalidation | COMPATIBLE | E03, E04, E24 |
| intent | AiIntent or s | sameopenstring | required | diagnostics/audit | QA emits greeting/knowledge_questionนอกliteralunionได้; Pไม่validateintent | PARTIALLY_COMPATIBLE semantics | E03, E11M:35, E24M:16 |
| reply.text | s | s | required | LINEdelivery | PAPIเช็คstring/LINEtrim+cap5000; Mvalidatornonblank≤4500 | PARTIALLY_COMPATIBLE; PoutputบางแบบMreject | E04P:54–56, E19P:214,226, E24M:17 |
| reply.confidence | n | n finite0..1 | requiredtypes | Mvalidator/audit | Pclassifierconfidence; Minlineevidenceheuristic; MQA0/1 ไม่calibratedprobability | INCOMPATIBLE meaning | E03, E11M:31–40, E31 |
| confidence.score/threshold/level/decision/reasons/signals | ไม่มี | structuredobject? | Mtypeoptional แต่validatorrequired | Mdecisionpersistence | score==replyconfidence; threshold>0; coherentanswer/clarify/handover; signals intent/evidence0..1 source_countinteger | MISSING_IN_MULTI_TENANT | E24M:23–30 |
| guardrails[].allowed/severity/stage/reasons/requires_handover | ไม่มีresponsefield | structuredarray? | Mtypeoptional แต่nonemptyrequiredruntime | Mvalidator/safety | nonhandoverทุกcheckต้องallowedและไม่requireshandover; Pignored | MISSING_IN_MULTI_TENANT | E24M:31–36, E25 |
| sources[].source_type/source_id/title | s each | s each | optional | Preplyไม่persist; Maudit | QAoriginUUIDหรือlocalrag/sqlIDสำหรับaggregate; source_typeknowledge/sql/greetingเป็นopenstringได้ | PARTIALLY_COMPATIBLE | E03, E11M:33–38, E25M:48 |
| generation.provider/model | s / s or null | same | optional | Pmetadataallowlist | Pdropgenerationเมื่อproviderollama; ไม่rejectreply | INCOMPATIBLE observability | E19P:151–158, E11M:42 |
| generation.used_external_provider/fallback_used/fallback_reason/latency_ms/timed_out | b/b/s?/n/b? | same | objectrequiredcore + optionals | logs | MเรียกlocalOllamaก็external=trueเมื่อมีcompletion; QA latencytotal, inlineLLMlatency; Pallowlistreasonต่าง | PARTIALLY_COMPATIBLE meaning | E03, E11M:42–43,143–149, E19P:159–170 |
| generation.pipeline_latency_ms/context_export_ms/stage_timings/provider_request_attempted/provider_success/error_category/provider_http_status/retrieved_chunk_count/fallback_source | optionalPdiagnostics | ไม่มีdeclaredชุดนี้ | optional | Pmetadata | Mไม่ให้Pstageoutcomes; Pเติมcontext_export_msได้แต่providerollamaทำให้discardทั้งgeneration | MISSING_IN_MCP | E03P:69–78, E04P:58, E19P |
| handover_required | b | b | required | Psignalignored; Msafety | Mสร้างticket/state; Pส่งtextต่อโดยไม่transition | INCOMPATIBLE operationalmeaning | E19, E25M:60–72 |
| handover_reason | ไม่มี | s≤100? | optional | ticket/log | Pไม่persist; QAerrorcodesเป็นreasonไม่ใช่rawerror | MISSING_IN_MULTI_TENANT | E03, E24M:21, E25 |
| clarification_required | ไม่มี | b? | optional | Mdecision/nextturnhistory | trueห้ามhandoverพร้อมกัน; belowthresholdclarifyได้; Pไม่รู้stateนี้แต่ส่งtextได้ | PARTIALLY_COMPATIBLE text; MISSINGdecisionbehavior | E11M:26–39, E24M:19–30 |
| actions | record[]? | record[]? | Mvalidatorต้อง=[] | noexecution | Pไม่validate/use; ทั้งสองengineคืน[] | COMPATIBLE currentemptyactions; validatorต่าง | E03, E24M:22 |
| mcp.server/resources_used/tools_called | strings/arrays? | same; AItypenamedunions | optional | diagnostics | Pstaticlist; Minlineactualinvokedlist; MQAไม่มีmcpfield | PARTIALLY_COMPATIBLE | E10P:643–665, E11M:46–51,151 |
| debug (undeclared) | PHTTPprompt/context/retrievaldiagnostics | ไม่มีchatdebugแบบP | optionalextra | PAPIไม่persist | ห้ามใช้Pdebugเป็นrequiredconsumercontract | PARTIALLY_COMPATIBLE | E10P:667–680, E11M |
| HTTP errors | Pvalidation/customJSONRPC/errors | 400BAD_AI_CHAT_REQUEST/scope,401auth,403origin,413body,500AI_PIPELINE_FAILED | errorpath | APItransport | PthrowsและLINEไม่fallback; MAPIcreatespersistedhandoverเมื่อtransport/validatorfailed | INCOMPATIBLE | E04, E10M:26–80 |

M validator ไม่ตรวจ sources/generation/mcp อย่างลึก และ `source_count` เช็ค integerโดยไม่มีnonnegativebound จึงไม่ใช่ complete response schema แม้เข้มกว่า P (E24M) M input schema strip unknownfields แทน rejectโดยdefault; same route `/mcp/chat` จึงเป็น **PARTIALLY_COMPATIBLE wire envelope / INCOMPATIBLE required policy, deadline และ safety semantics**

## 8. Database Compatibility Matrix

### 8.1 Model-level findings

ครบทุก model/field/constraint declaration อยู่ใน §8.5 ด้านล่าง นับ P30/M26/shared25; shared models ที่ normalized declarations เหมือนกัน 14 และต่างกัน 11 เทียบ types, nullability, defaults, relations, indexes และ unique constraints ครบ รวม PostgreSQL mappings [E02]

| Models / group | Findings | Compatibility |
|---|---|---|
| Role, Permission, RolePermission, MerchantUser, Platform | fields, PK/FK, Cascade/Restrict, unique/indexตรงกัน | IDENTICAL declarations |
| KnowledgeBaseDocument, VectorDocument, PromptVersion | columnsและconstraintsตรง; vectorsJsonไม่มีprovider-specificDBtype | IDENTICAL declarations; vector semanticsแยก§11 |
| AiActionLog, GuardrailEvent, CustomerMemory, HandoverTicket, HandoverMessage, HandoverAssignment | fields/optionalrefs/SetNull/Cascadeตรง; relatedtenantconsistencyไม่ได้บังคับทุกrelation | IDENTICAL declarations; runtimeต่าง |
| User | Pnullableemail/password,googleId,lineId,sessions,activationactorrelations; Memail/passwordrequired | PARTIALLY_COMPATIBLE; M schemaใช้แทนPจะขัดOAuthrecords |
| Merchant | Pstorecontact/hours/description/revision/requestID/catalogrelation; MknowledgeRevisionrelation | PARTIALLY_COMPATIBLE |
| Channel | Pproof/revision/botclaimfields+4extraenumstates+compositeunique; Mไม่มี | PARTIALLY_COMPATIBLE; Mไม่represent lifecyclePครบ |
| LineWebhookEvent, ProductVariant, ProductImage, Customer, Conversation, Message | scalarcolumnsเหมือน; Pใช้7tenantcompositeFKs และuniqueparentkeysเพิ่ม | PARTIALLY_COMPATIBLE integrity |
| Product | scalarcolumnsเหมือน ไม่มีpricecolumn; Punique(merchantId,id)เพิ่ม | PARTIALLY_COMPATIBLE constraints; SQLcolumnsCOMPATIBLE |
| AiSetting | legacyfieldsตรง; Ppreferences/capabilities/rulesConfigured/activationเพิ่ม17declarationsรวมrelations | PARTIALLY_COMPATIBLE |
| AuthSession, GoogleOAuthAttempt, LineOAuthAttempt, CatalogImport, MerchantAiRule | Ponly | MISSING_IN_MCP |
| MerchantKnowledgeRevision | Monly merchantPK/FKCascade,BigInt0,updatedAt | MISSING_IN_MULTI_TENANT |

### 8.2 Field/constraint deltas ที่มีผลโดยตรง

P-only Merchant columns: `operating_hours varchar(255)?`, `description text?`, `phone varchar(50)?`, `email varchar(255)?`, `address text?`, `information_revision int default0`, `onboarding_request_id uuid? unique` P-only Channel: `credential_revision int default0`, `credentials_verified_at timestamp?`, `webhook_verified_at timestamp?`, `line_bot_user_id varchar(33)?`, `line_claimed_at timestamp?` P-only AiSetting scalarfieldsครบในledger: pronoun/useEmoji/responseLength,7capabilitybooleansที่แยกจากmemoryEnabled, fallbackBehavior/rulesConfigured,aiEnabled/aiActivatedAt/aiActivatedByUserId รวม15scalarfields (E02)

P มี `@@unique([merchantId,id])` ที่ Channel/Product/Customer/Conversation และเปลี่ยน 7 FKsให้ parentมีmerchantเดียวกัน: webhookEvent→channel, variant/image→product, customer→channel, conversation→customer/channel, message→conversation ทั้งคู่ Cascade; Pระบุ onUpdate Cascadeและmappedconstraintnames ไม่ใช่การเปลี่ยนscalarcolumnชื่อเดียวกัน (E02, E09P)

Shared enums 11ชุดเหมือนกัน: UserStatus,MerchantStatus,ProductStatus,DocumentStatus,ConversationStatus,SenderType,MessageType,TicketStatus,TicketPriority,AiActionStatus,GuardrailSeverity; ChannelStatus Pเพิ่ม CONFIGURED/CREDENTIALS_VERIFIED/WEBHOOK_PENDING/ERROR Ponly enums AiResponseLengthและAiFallbackBehavior ไม่มี commerce implementationเกิดจากการมีMessageType ORDER_SUMMARY/PAYMENT_QR (E02)

### 8.3 Complete migration histories

ทุกชื่อด้านล่างเป็น directoryใต้ `apps/api/prisma/migrations/`; มี migration_lock.toml PostgreSQLเหมือนกัน; foundation blobตรงกัน `97eaed4ce91bc257b57d40dacbf7f7c56b3bc545`

| Migration | P | M | Dependency / protection |
|---|---|---|---|
| 20260620085648_phase_2_foundation | yes | yes | common25models/enums/FKs |
| 20260923000000_google_oauth | yes | no | nullablepassword/google/session/state |
| 20260929000000_line_login | yes | no | nullableemail/lineID/state |
| 20261002000000_store_information_catalog_import | yes | no | storefields/import/statusCHECK |
| 20261003010000_line_credential_states | yes | no | enumextensionก่อนproofconstraints |
| 20261003020000_line_credential_columns | yes | no | credentialproof/revisioncolumns |
| 20261003030000_tenant_composite_relations | yes | no | add+validate7FKsก่อนdropold;4uniquetargets |
| 20261003040000_line_active_constraints | yes | no | canonicalLINE/partialunique/identityproof/immutabletriggers |
| 20261003133000_static_knowledge_revision | no | yes | revisiontable/backfill/statictriggers |
| 20261006000000_merchant_ai_context_settings | yes | no | enums+settings+rules |
| 20261006010000_merchant_ai_activation | yes | no | enabledfalse/actorFK/enabledtimestampCHECK |

P SQL-only constraints: canonical LINE code unique; oneactiveLINEpermerchant; oneclaimperOA/bot; immutablechannelmerchant/platform/externalID; proof CHECK `NOT VALID`เพื่อเก็บlegacyrows แต่new/updatedrowsต้องผ่าน; activationenabledต้องมีtimestamp CatalogImportstatusCHECKอยู่นอกPrismaenum M SQL-only revisionfunction/triggersไม่อยู่P ไม่มีRLS policyในmigrationทั้งคู่ [E09] Applied migration state/constraintvalidation/grantsจริง = UNVERIFIED

### 8.4 Physical compatibility กับ logical SQL

`ReadonlyQueryService` อ้าง `products`, `product_variants`, `knowledge_base_documents`, `merchants` columnsที่มีใน Pครบ enum values `'active'`ตรง; compositeFKที่Pเพิ่มไม่ขัดreadquery Compilerไม่อ้างphysicalschemaโดยตรง จึง **COMPATIBLE ในระดับ column names/types สำหรับ SQL compiler+query core** โดยไม่ต้องแทนPschemaทั้งชุด แต่ **ไม่ใช่พร้อมทำงานโดยไม่เปลี่ยนระบบ**: ต้องมีparser/module/controller/contract, DBpermissions/transactioncapabilityและbackendversion/snapshot; revisionserviceต้องใช้relation/tableที่Pไม่มี ความหมายNULLreservedและaggregate/currencyยังต่าง (§12) ไม่ได้รัน SQLเพื่อรับรองผล [E02, E05–E09]

### 8.5 Complete model/field/constraint ledger

Ledgerต่อไปนี้สร้างจาก Git schema blobsในmemoryเท่านั้น โดยยุบwhitespaceเพื่อเทียบdeclarations ไม่ได้generatePrisma/migrations `P=`/`M=`เป็นschemalines; `same`หมายถึงdefinitionฝั่งMเหมือนPทุกtokenหลังยุบช่องว่าง `—`ไม่มีในsnapshotนั้น แสดงscalar,relation,enum,PK/FK/default/map/index/uniqueครบ รวมfieldsที่ไม่เปลี่ยนเพื่อให้รายงานself-contained Classificationระดับfieldไม่ได้รับรองruntime integrity

#### enum UserStatus — IDENTICAL

E02: P L11–16; M L10–15

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `ACTIVE` | `ACTIVE @map("active")` (L12) | same (L11) | IDENTICAL |
| `INACTIVE` | `INACTIVE @map("inactive")` (L13) | same (L12) | IDENTICAL |
| `SUSPENDED` | `SUSPENDED @map("suspended")` (L14) | same (L13) | IDENTICAL |
| `DELETED` | `DELETED @map("deleted")` (L15) | same (L14) | IDENTICAL |

#### enum MerchantStatus — IDENTICAL

E02: P L18–23; M L17–22

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `ACTIVE` | `ACTIVE @map("active")` (L19) | same (L18) | IDENTICAL |
| `INACTIVE` | `INACTIVE @map("inactive")` (L20) | same (L19) | IDENTICAL |
| `SUSPENDED` | `SUSPENDED @map("suspended")` (L21) | same (L20) | IDENTICAL |
| `TRIAL` | `TRIAL @map("trial")` (L22) | same (L21) | IDENTICAL |

#### enum ChannelStatus — PARTIALLY_COMPATIBLE

E02: P L25–34; M L24–29

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `CONFIGURED` | `CONFIGURED @map("configured")` (L26) | — | MISSING_IN_MCP |
| `CREDENTIALS_VERIFIED` | `CREDENTIALS_VERIFIED @map("credentials_verified")` (L27) | — | MISSING_IN_MCP |
| `WEBHOOK_PENDING` | `WEBHOOK_PENDING @map("webhook_pending")` (L28) | — | MISSING_IN_MCP |
| `ERROR` | `ERROR @map("error")` (L29) | — | MISSING_IN_MCP |
| `CONNECTED` | `CONNECTED @map("connected")` (L30) | same (L25) | IDENTICAL |
| `DISCONNECTED` | `DISCONNECTED @map("disconnected")` (L31) | same (L26) | IDENTICAL |
| `INVALID_TOKEN` | `INVALID_TOKEN @map("invalid_token")` (L32) | same (L27) | IDENTICAL |
| `DISABLED` | `DISABLED @map("disabled")` (L33) | same (L28) | IDENTICAL |

#### enum ProductStatus — IDENTICAL

E02: P L36–41; M L31–36

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `DRAFT` | `DRAFT @map("draft")` (L37) | same (L32) | IDENTICAL |
| `ACTIVE` | `ACTIVE @map("active")` (L38) | same (L33) | IDENTICAL |
| `INACTIVE` | `INACTIVE @map("inactive")` (L39) | same (L34) | IDENTICAL |
| `ARCHIVED` | `ARCHIVED @map("archived")` (L40) | same (L35) | IDENTICAL |

#### enum DocumentStatus — IDENTICAL

E02: P L43–48; M L38–43

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `ACTIVE` | `ACTIVE @map("active")` (L44) | same (L39) | IDENTICAL |
| `INACTIVE` | `INACTIVE @map("inactive")` (L45) | same (L40) | IDENTICAL |
| `ARCHIVED` | `ARCHIVED @map("archived")` (L46) | same (L41) | IDENTICAL |
| `OUTDATED` | `OUTDATED @map("outdated")` (L47) | same (L42) | IDENTICAL |

#### enum ConversationStatus — IDENTICAL

E02: P L50–56; M L45–51

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `AI_ACTIVE` | `AI_ACTIVE @map("ai_active")` (L51) | same (L46) | IDENTICAL |
| `HANDOVER_REQUESTED` | `HANDOVER_REQUESTED @map("handover_requested")` (L52) | same (L47) | IDENTICAL |
| `HUMAN_ACTIVE` | `HUMAN_ACTIVE @map("human_active")` (L53) | same (L48) | IDENTICAL |
| `RESOLVED` | `RESOLVED @map("resolved")` (L54) | same (L49) | IDENTICAL |
| `CLOSED` | `CLOSED @map("closed")` (L55) | same (L50) | IDENTICAL |

#### enum SenderType — IDENTICAL

E02: P L58–63; M L53–58

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `CUSTOMER` | `CUSTOMER @map("customer")` (L59) | same (L54) | IDENTICAL |
| `AI` | `AI @map("ai")` (L60) | same (L55) | IDENTICAL |
| `HUMAN_AGENT` | `HUMAN_AGENT @map("human_agent")` (L61) | same (L56) | IDENTICAL |
| `SYSTEM` | `SYSTEM @map("system")` (L62) | same (L57) | IDENTICAL |

#### enum MessageType — IDENTICAL

E02: P L65–73; M L60–68

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `TEXT` | `TEXT @map("text")` (L66) | same (L61) | IDENTICAL |
| `IMAGE` | `IMAGE @map("image")` (L67) | same (L62) | IDENTICAL |
| `STICKER` | `STICKER @map("sticker")` (L68) | same (L63) | IDENTICAL |
| `PRODUCT_CARD` | `PRODUCT_CARD @map("product_card")` (L69) | same (L64) | IDENTICAL |
| `ORDER_SUMMARY` | `ORDER_SUMMARY @map("order_summary")` (L70) | same (L65) | IDENTICAL |
| `PAYMENT_QR` | `PAYMENT_QR @map("payment_qr")` (L71) | same (L66) | IDENTICAL |
| `SYSTEM_EVENT` | `SYSTEM_EVENT @map("system_event")` (L72) | same (L67) | IDENTICAL |

#### enum TicketStatus — IDENTICAL

E02: P L75–81; M L70–76

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `OPEN` | `OPEN @map("open")` (L76) | same (L71) | IDENTICAL |
| `ASSIGNED` | `ASSIGNED @map("assigned")` (L77) | same (L72) | IDENTICAL |
| `IN_PROGRESS` | `IN_PROGRESS @map("in_progress")` (L78) | same (L73) | IDENTICAL |
| `RESOLVED` | `RESOLVED @map("resolved")` (L79) | same (L74) | IDENTICAL |
| `CLOSED` | `CLOSED @map("closed")` (L80) | same (L75) | IDENTICAL |

#### enum TicketPriority — IDENTICAL

E02: P L83–88; M L78–83

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `LOW` | `LOW @map("low")` (L84) | same (L79) | IDENTICAL |
| `MEDIUM` | `MEDIUM @map("medium")` (L85) | same (L80) | IDENTICAL |
| `HIGH` | `HIGH @map("high")` (L86) | same (L81) | IDENTICAL |
| `URGENT` | `URGENT @map("urgent")` (L87) | same (L82) | IDENTICAL |

#### enum AiActionStatus — IDENTICAL

E02: P L90–97; M L85–92

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `PROPOSED` | `PROPOSED @map("proposed")` (L91) | same (L86) | IDENTICAL |
| `VALIDATED` | `VALIDATED @map("validated")` (L92) | same (L87) | IDENTICAL |
| `REJECTED` | `REJECTED @map("rejected")` (L93) | same (L88) | IDENTICAL |
| `EXECUTED` | `EXECUTED @map("executed")` (L94) | same (L89) | IDENTICAL |
| `HUMAN_REVIEW_REQUIRED` | `HUMAN_REVIEW_REQUIRED @map("human_review_required")` (L95) | same (L90) | IDENTICAL |
| `FAILED` | `FAILED @map("failed")` (L96) | same (L91) | IDENTICAL |

#### enum GuardrailSeverity — IDENTICAL

E02: P L99–104; M L94–99

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `LOW` | `LOW @map("low")` (L100) | same (L95) | IDENTICAL |
| `MEDIUM` | `MEDIUM @map("medium")` (L101) | same (L96) | IDENTICAL |
| `HIGH` | `HIGH @map("high")` (L102) | same (L97) | IDENTICAL |
| `CRITICAL` | `CRITICAL @map("critical")` (L103) | same (L98) | IDENTICAL |

#### model User — PARTIALLY_COMPATIBLE

E02: P L106–126; M L101–117

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L107) | same (L102) | IDENTICAL |
| `name` | `name String @db.VarChar(255)` (L108) | same (L103) | IDENTICAL |
| `email` | `email String? @unique @db.VarChar(255)` (L109) | `email String @unique @db.VarChar(255)` (L104) | PARTIALLY_COMPATIBLE |
| `passwordHash` | `passwordHash String? @map("password_hash") @db.VarChar(255)` (L110) | `passwordHash String @map("password_hash") @db.VarChar(255)` (L105) | PARTIALLY_COMPATIBLE |
| `googleId` | `googleId String? @unique @map("google_id") @db.VarChar(255)` (L111) | — | MISSING_IN_MCP |
| `lineId` | `lineId String? @unique @map("line_id") @db.VarChar(255)` (L112) | — | MISSING_IN_MCP |
| `sessions` | `sessions AuthSession[]` (L113) | — | MISSING_IN_MCP |
| `activatedAiSettings` | `activatedAiSettings AiSetting[] @relation("AiActivationActor")` (L114) | — | MISSING_IN_MCP |
| `globalRole` | `globalRole String @map("global_role") @db.VarChar(50)` (L115) | same (L106) | IDENTICAL |
| `status` | `status UserStatus @default(ACTIVE)` (L116) | same (L107) | IDENTICAL |
| `merchantUsers` | `merchantUsers MerchantUser[]` (L117) | same (L108) | IDENTICAL |
| `handoverMessagesSent` | `handoverMessagesSent HandoverMessage[] @relation("HandoverMessageSenderUser")` (L118) | same (L109) | IDENTICAL |
| `assignedChattoAdminTickets` | `assignedChattoAdminTickets HandoverTicket[] @relation("HandoverTicketAssignedChattoAdmin")` (L119) | same (L110) | IDENTICAL |
| `assignedAgentHandoverHistory` | `assignedAgentHandoverHistory HandoverAssignment[] @relation("HandoverAssignmentAssignedAgent")` (L120) | same (L111) | IDENTICAL |
| `assignedByHandoverHistory` | `assignedByHandoverHistory HandoverAssignment[] @relation("HandoverAssignmentAssignedBy")` (L121) | same (L112) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L122) | same (L113) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L123) | same (L114) | IDENTICAL |
| `@@map("users")` | `@@map("users")` (L125) | same (L116) | IDENTICAL |

#### model AuthSession — MISSING_IN_MCP

E02: P L128–138; M L—

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L129) | — | MISSING_IN_MCP |
| `tokenHash` | `tokenHash String @unique @map("token_hash") @db.VarChar(64)` (L130) | — | MISSING_IN_MCP |
| `userId` | `userId String @map("user_id") @db.Uuid` (L131) | — | MISSING_IN_MCP |
| `expiresAt` | `expiresAt DateTime @map("expires_at")` (L132) | — | MISSING_IN_MCP |
| `user` | `user User @relation(fields: [userId], references: [id], onDelete: Cascade)` (L133) | — | MISSING_IN_MCP |
| `@@index([userId])` | `@@index([userId])` (L135) | — | MISSING_IN_MCP |
| `@@index([expiresAt])` | `@@index([expiresAt])` (L136) | — | MISSING_IN_MCP |
| `@@map("auth_sessions")` | `@@map("auth_sessions")` (L137) | — | MISSING_IN_MCP |

#### model GoogleOAuthAttempt — MISSING_IN_MCP

E02: P L140–149; M L—

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `stateHash` | `stateHash String @id @map("state_hash") @db.VarChar(64)` (L141) | — | MISSING_IN_MCP |
| `browserHash` | `browserHash String @map("browser_hash") @db.VarChar(64)` (L142) | — | MISSING_IN_MCP |
| `verifier` | `verifier String @db.VarChar(128)` (L143) | — | MISSING_IN_MCP |
| `nonce` | `nonce String @db.VarChar(128)` (L144) | — | MISSING_IN_MCP |
| `expiresAt` | `expiresAt DateTime @map("expires_at")` (L145) | — | MISSING_IN_MCP |
| `@@index([expiresAt])` | `@@index([expiresAt])` (L147) | — | MISSING_IN_MCP |
| `@@map("google_oauth_attempts")` | `@@map("google_oauth_attempts")` (L148) | — | MISSING_IN_MCP |

#### model LineOAuthAttempt — MISSING_IN_MCP

E02: P L151–160; M L—

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `stateHash` | `stateHash String @id @map("state_hash") @db.VarChar(64)` (L152) | — | MISSING_IN_MCP |
| `browserHash` | `browserHash String @map("browser_hash") @db.VarChar(64)` (L153) | — | MISSING_IN_MCP |
| `verifier` | `verifier String @db.VarChar(128)` (L154) | — | MISSING_IN_MCP |
| `nonce` | `nonce String @db.VarChar(128)` (L155) | — | MISSING_IN_MCP |
| `expiresAt` | `expiresAt DateTime @map("expires_at")` (L156) | — | MISSING_IN_MCP |
| `@@index([expiresAt])` | `@@index([expiresAt])` (L158) | — | MISSING_IN_MCP |
| `@@map("line_oauth_attempts")` | `@@map("line_oauth_attempts")` (L159) | — | MISSING_IN_MCP |

#### model Merchant — PARTIALLY_COMPATIBLE

E02: P L162–198; M L119–148

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L163) | same (L120) | IDENTICAL |
| `shopName` | `shopName String @map("shop_name") @db.VarChar(255)` (L164) | same (L121) | IDENTICAL |
| `slug` | `slug String @unique @db.VarChar(255)` (L165) | same (L122) | IDENTICAL |
| `businessCategory` | `businessCategory String? @map("business_category") @db.VarChar(255)` (L166) | same (L123) | IDENTICAL |
| `operatingHours` | `operatingHours String? @map("operating_hours") @db.VarChar(255)` (L167) | — | MISSING_IN_MCP |
| `description` | `description String? @db.Text` (L168) | — | MISSING_IN_MCP |
| `phone` | `phone String? @db.VarChar(50)` (L169) | — | MISSING_IN_MCP |
| `email` | `email String? @db.VarChar(255)` (L170) | — | MISSING_IN_MCP |
| `address` | `address String? @db.Text` (L171) | — | MISSING_IN_MCP |
| `informationRevision` | `informationRevision Int @default(0) @map("information_revision")` (L172) | — | MISSING_IN_MCP |
| `onboardingRequestId` | `onboardingRequestId String? @unique @map("onboarding_request_id") @db.Uuid` (L173) | — | MISSING_IN_MCP |
| `status` | `status MerchantStatus @default(TRIAL)` (L174) | same (L124) | IDENTICAL |
| `merchantUsers` | `merchantUsers MerchantUser[]` (L175) | same (L125) | IDENTICAL |
| `channels` | `channels Channel[]` (L176) | same (L126) | IDENTICAL |
| `lineWebhookEvents` | `lineWebhookEvents LineWebhookEvent[]` (L177) | same (L127) | IDENTICAL |
| `products` | `products Product[]` (L178) | same (L128) | IDENTICAL |
| `productVariants` | `productVariants ProductVariant[]` (L179) | same (L129) | IDENTICAL |
| `productImages` | `productImages ProductImage[]` (L180) | same (L130) | IDENTICAL |
| `catalogImports` | `catalogImports CatalogImport[]` (L181) | — | MISSING_IN_MCP |
| `knowledgeBaseDocuments` | `knowledgeBaseDocuments KnowledgeBaseDocument[]` (L182) | same (L131) | IDENTICAL |
| `vectorDocuments` | `vectorDocuments VectorDocument[]` (L183) | same (L133) | IDENTICAL |
| `customers` | `customers Customer[]` (L184) | same (L134) | IDENTICAL |
| `conversations` | `conversations Conversation[]` (L185) | same (L135) | IDENTICAL |
| `messages` | `messages Message[]` (L186) | same (L136) | IDENTICAL |
| `aiSettings` | `aiSettings AiSetting[]` (L187) | same (L137) | IDENTICAL |
| `aiActionLogs` | `aiActionLogs AiActionLog[]` (L188) | same (L138) | IDENTICAL |
| `guardrailEvents` | `guardrailEvents GuardrailEvent[]` (L189) | same (L139) | IDENTICAL |
| `customerMemories` | `customerMemories CustomerMemory[]` (L190) | same (L140) | IDENTICAL |
| `handoverTickets` | `handoverTickets HandoverTicket[]` (L191) | same (L141) | IDENTICAL |
| `handoverMessages` | `handoverMessages HandoverMessage[]` (L192) | same (L142) | IDENTICAL |
| `handoverAssignments` | `handoverAssignments HandoverAssignment[]` (L193) | same (L143) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L194) | same (L144) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L195) | same (L145) | IDENTICAL |
| `@@map("merchants")` | `@@map("merchants")` (L197) | same (L147) | IDENTICAL |
| `knowledgeRevision` | — | `knowledgeRevision MerchantKnowledgeRevision?` (L132) | MISSING_IN_MULTI_TENANT |

#### model CatalogImport — MISSING_IN_MCP

E02: P L200–227; M L—

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L201) | — | MISSING_IN_MCP |
| `merchantId` | `merchantId String @map("merchant_id") @db.Uuid` (L202) | — | MISSING_IN_MCP |
| `uploadedById` | `uploadedById String @map("uploaded_by_id") @db.Uuid` (L203) | — | MISSING_IN_MCP |
| `originalName` | `originalName String @map("original_name") @db.VarChar(255)` (L204) | — | MISSING_IN_MCP |
| `format` | `format String @db.VarChar(10)` (L205) | — | MISSING_IN_MCP |
| `mimeType` | `mimeType String @map("mime_type") @db.VarChar(100)` (L206) | — | MISSING_IN_MCP |
| `byteSize` | `byteSize Int @map("byte_size")` (L207) | — | MISSING_IN_MCP |
| `sha256` | `sha256 String @db.VarChar(64)` (L208) | — | MISSING_IN_MCP |
| `storageKey` | `storageKey String? @map("storage_key") @db.VarChar(100)` (L209) | — | MISSING_IN_MCP |
| `status` | `status String @db.VarChar(20)` (L210) | — | MISSING_IN_MCP |
| `preview` | `preview Json?` (L211) | — | MISSING_IN_MCP |
| `error` | `error String? @db.VarChar(500)` (L212) | — | MISSING_IN_MCP |
| `createdCount` | `createdCount Int @default(0) @map("created_count")` (L213) | — | MISSING_IN_MCP |
| `updatedCount` | `updatedCount Int @default(0) @map("updated_count")` (L214) | — | MISSING_IN_MCP |
| `rejectedCount` | `rejectedCount Int @default(0) @map("rejected_count")` (L215) | — | MISSING_IN_MCP |
| `confirmedById` | `confirmedById String? @map("confirmed_by_id") @db.Uuid` (L216) | — | MISSING_IN_MCP |
| `confirmedAt` | `confirmedAt DateTime? @map("confirmed_at")` (L217) | — | MISSING_IN_MCP |
| `expiresAt` | `expiresAt DateTime @map("expires_at")` (L218) | — | MISSING_IN_MCP |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L219) | — | MISSING_IN_MCP |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L220) | — | MISSING_IN_MCP |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L221) | — | MISSING_IN_MCP |
| `@@unique([merchantId, sha256])` | `@@unique([merchantId, sha256])` (L223) | — | MISSING_IN_MCP |
| `@@index([status, expiresAt])` | `@@index([status, expiresAt])` (L224) | — | MISSING_IN_MCP |
| `@@index([merchantId, createdAt])` | `@@index([merchantId, createdAt])` (L225) | — | MISSING_IN_MCP |
| `@@map("catalog_imports")` | `@@map("catalog_imports")` (L226) | — | MISSING_IN_MCP |

#### model Role — IDENTICAL

E02: P L229–240; M L159–170

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L230) | same (L160) | IDENTICAL |
| `name` | `name String @db.VarChar(100)` (L231) | same (L161) | IDENTICAL |
| `description` | `description String? @db.Text` (L232) | same (L162) | IDENTICAL |
| `status` | `status String @db.VarChar(50)` (L233) | same (L163) | IDENTICAL |
| `merchantUsers` | `merchantUsers MerchantUser[]` (L234) | same (L164) | IDENTICAL |
| `rolePermissions` | `rolePermissions RolePermission[]` (L235) | same (L165) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L236) | same (L166) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L237) | same (L167) | IDENTICAL |
| `@@map("roles")` | `@@map("roles")` (L239) | same (L169) | IDENTICAL |

#### model Permission — IDENTICAL

E02: P L242–251; M L172–181

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L243) | same (L173) | IDENTICAL |
| `key` | `key String @unique @db.VarChar(150)` (L244) | same (L174) | IDENTICAL |
| `description` | `description String? @db.Text` (L245) | same (L175) | IDENTICAL |
| `rolePermissions` | `rolePermissions RolePermission[]` (L246) | same (L176) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L247) | same (L177) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L248) | same (L178) | IDENTICAL |
| `@@map("permissions")` | `@@map("permissions")` (L250) | same (L180) | IDENTICAL |

#### model RolePermission — IDENTICAL

E02: P L253–264; M L183–194

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L254) | same (L184) | IDENTICAL |
| `roleId` | `roleId String @db.Uuid @map("role_id")` (L255) | same (L185) | IDENTICAL |
| `permissionId` | `permissionId String @db.Uuid @map("permission_id")` (L256) | same (L186) | IDENTICAL |
| `role` | `role Role @relation(fields: [roleId], references: [id], onDelete: Cascade)` (L257) | same (L187) | IDENTICAL |
| `permission` | `permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)` (L258) | same (L188) | IDENTICAL |
| `@@unique([roleId, permissionId])` | `@@unique([roleId, permissionId])` (L260) | same (L190) | IDENTICAL |
| `@@index([roleId])` | `@@index([roleId])` (L261) | same (L191) | IDENTICAL |
| `@@index([permissionId])` | `@@index([permissionId])` (L262) | same (L192) | IDENTICAL |
| `@@map("role_permissions")` | `@@map("role_permissions")` (L263) | same (L193) | IDENTICAL |

#### model MerchantUser — IDENTICAL

E02: P L266–285; M L196–215

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L267) | same (L197) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L268) | same (L198) | IDENTICAL |
| `userId` | `userId String @db.Uuid @map("user_id")` (L269) | same (L199) | IDENTICAL |
| `roleId` | `roleId String @db.Uuid @map("role_id")` (L270) | same (L200) | IDENTICAL |
| `customPermissions` | `customPermissions Json? @map("custom_permissions")` (L271) | same (L201) | IDENTICAL |
| `status` | `status UserStatus @default(ACTIVE)` (L272) | same (L202) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L273) | same (L203) | IDENTICAL |
| `user` | `user User @relation(fields: [userId], references: [id], onDelete: Cascade)` (L274) | same (L204) | IDENTICAL |
| `role` | `role Role @relation(fields: [roleId], references: [id], onDelete: Restrict)` (L275) | same (L205) | IDENTICAL |
| `assignedTickets` | `assignedTickets HandoverTicket[] @relation("HandoverTicketAssignedMerchantUser")` (L276) | same (L206) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L277) | same (L207) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L278) | same (L208) | IDENTICAL |
| `@@unique([merchantId, userId])` | `@@unique([merchantId, userId])` (L280) | same (L210) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L281) | same (L211) | IDENTICAL |
| `@@index([userId])` | `@@index([userId])` (L282) | same (L212) | IDENTICAL |
| `@@index([roleId])` | `@@index([roleId])` (L283) | same (L213) | IDENTICAL |
| `@@map("merchant_users")` | `@@map("merchant_users")` (L284) | same (L214) | IDENTICAL |

#### model Platform — IDENTICAL

E02: P L287–297; M L217–227

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L288) | same (L218) | IDENTICAL |
| `code` | `code String @unique @db.VarChar(50)` (L289) | same (L219) | IDENTICAL |
| `name` | `name String @db.VarChar(100)` (L290) | same (L220) | IDENTICAL |
| `status` | `status String @db.VarChar(50)` (L291) | same (L221) | IDENTICAL |
| `channels` | `channels Channel[]` (L292) | same (L222) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L293) | same (L223) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L294) | same (L224) | IDENTICAL |
| `@@map("platforms")` | `@@map("platforms")` (L296) | same (L226) | IDENTICAL |

#### model Channel — PARTIALLY_COMPATIBLE

E02: P L299–330; M L229–254

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L300) | same (L230) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L301) | same (L231) | IDENTICAL |
| `platformId` | `platformId String @db.Uuid @map("platform_id")` (L302) | same (L232) | IDENTICAL |
| `channelName` | `channelName String @map("channel_name") @db.VarChar(255)` (L303) | same (L233) | IDENTICAL |
| `externalChannelId` | `externalChannelId String? @map("external_channel_id") @db.VarChar(255)` (L304) | same (L234) | IDENTICAL |
| `accessTokenEncrypted` | `accessTokenEncrypted String? @map("access_token_encrypted") @db.Text` (L305) | same (L235) | IDENTICAL |
| `refreshTokenEncrypted` | `refreshTokenEncrypted String? @map("refresh_token_encrypted") @db.Text` (L306) | same (L236) | IDENTICAL |
| `channelSecretEncrypted` | `channelSecretEncrypted String? @map("channel_secret_encrypted") @db.Text` (L307) | same (L237) | IDENTICAL |
| `webhookUrl` | `webhookUrl String? @map("webhook_url") @db.Text` (L308) | same (L238) | IDENTICAL |
| `isConnected` | `isConnected Boolean @default(false) @map("is_connected")` (L309) | same (L239) | IDENTICAL |
| `credentialRevision` | `credentialRevision Int @default(0) @map("credential_revision")` (L310) | — | MISSING_IN_MCP |
| `credentialsVerifiedAt` | `credentialsVerifiedAt DateTime? @map("credentials_verified_at")` (L311) | — | MISSING_IN_MCP |
| `webhookVerifiedAt` | `webhookVerifiedAt DateTime? @map("webhook_verified_at")` (L312) | — | MISSING_IN_MCP |
| `lineBotUserId` | `lineBotUserId String? @map("line_bot_user_id") @db.VarChar(33)` (L313) | — | MISSING_IN_MCP |
| `lineClaimedAt` | `lineClaimedAt DateTime? @map("line_claimed_at")` (L314) | — | MISSING_IN_MCP |
| `status` | `status ChannelStatus @default(DISCONNECTED)` (L315) | same (L240) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L316) | same (L241) | IDENTICAL |
| `platform` | `platform Platform @relation(fields: [platformId], references: [id], onDelete: Restrict)` (L317) | same (L242) | IDENTICAL |
| `lineWebhookEvents` | `lineWebhookEvents LineWebhookEvent[]` (L318) | same (L243) | IDENTICAL |
| `customers` | `customers Customer[]` (L319) | same (L244) | IDENTICAL |
| `conversations` | `conversations Conversation[]` (L320) | same (L245) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L321) | same (L246) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L322) | same (L247) | IDENTICAL |
| `@@unique([merchantId, platformId, externalChannelId])` | `@@unique([merchantId, platformId, externalChannelId])` (L324) | same (L249) | IDENTICAL |
| `@@unique([merchantId, id])` | `@@unique([merchantId, id])` (L325) | — | MISSING_IN_MCP |
| `@@index([merchantId])` | `@@index([merchantId])` (L326) | same (L250) | IDENTICAL |
| `@@index([platformId])` | `@@index([platformId])` (L327) | same (L251) | IDENTICAL |
| `@@index([externalChannelId])` | `@@index([externalChannelId])` (L328) | same (L252) | IDENTICAL |
| `@@map("channels")` | `@@map("channels")` (L329) | same (L253) | IDENTICAL |

#### model LineWebhookEvent — PARTIALLY_COMPATIBLE

E02: P L332–348; M L256–272

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L333) | same (L257) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L334) | same (L258) | IDENTICAL |
| `channelId` | `channelId String @db.Uuid @map("channel_id")` (L335) | same (L259) | IDENTICAL |
| `webhookEventId` | `webhookEventId String @unique @map("webhook_event_id") @db.VarChar(255)` (L336) | same (L260) | IDENTICAL |
| `eventType` | `eventType String @map("event_type") @db.VarChar(100)` (L337) | same (L261) | IDENTICAL |
| `rawPayload` | `rawPayload Json @map("raw_payload")` (L338) | same (L262) | IDENTICAL |
| `isDuplicate` | `isDuplicate Boolean @default(false) @map("is_duplicate")` (L339) | same (L263) | IDENTICAL |
| `processedAt` | `processedAt DateTime? @map("processed_at")` (L340) | same (L264) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L341) | same (L265) | IDENTICAL |
| `channel` | `channel Channel @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "line_webhook_events_tenant_channel_fkey")` (L342) | `channel Channel @relation(fields: [channelId], references: [id], onDelete: Cascade)` (L266) | PARTIALLY_COMPATIBLE |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L343) | same (L267) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L345) | same (L269) | IDENTICAL |
| `@@index([channelId])` | `@@index([channelId])` (L346) | same (L270) | IDENTICAL |
| `@@map("line_webhook_events")` | `@@map("line_webhook_events")` (L347) | same (L271) | IDENTICAL |

#### model Product — PARTIALLY_COMPATIBLE

E02: P L350–367; M L274–290

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L351) | same (L275) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L352) | same (L276) | IDENTICAL |
| `name` | `name String @db.VarChar(255)` (L353) | same (L277) | IDENTICAL |
| `description` | `description String? @db.Text` (L354) | same (L278) | IDENTICAL |
| `category` | `category String? @db.VarChar(255)` (L355) | same (L279) | IDENTICAL |
| `brand` | `brand String? @db.VarChar(255)` (L356) | same (L280) | IDENTICAL |
| `status` | `status ProductStatus @default(DRAFT)` (L357) | same (L281) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L358) | same (L282) | IDENTICAL |
| `variants` | `variants ProductVariant[]` (L359) | same (L283) | IDENTICAL |
| `images` | `images ProductImage[]` (L360) | same (L284) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L361) | same (L285) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L362) | same (L286) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L364) | same (L288) | IDENTICAL |
| `@@unique([merchantId, id])` | `@@unique([merchantId, id])` (L365) | — | MISSING_IN_MCP |
| `@@map("products")` | `@@map("products")` (L366) | same (L289) | IDENTICAL |

#### model ProductVariant — PARTIALLY_COMPATIBLE

E02: P L369–391; M L292–314

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L370) | same (L293) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L371) | same (L294) | IDENTICAL |
| `productId` | `productId String @db.Uuid @map("product_id")` (L372) | same (L295) | IDENTICAL |
| `variantName` | `variantName String @map("variant_name") @db.VarChar(255)` (L373) | same (L296) | IDENTICAL |
| `sku` | `sku String? @db.VarChar(100)` (L374) | same (L297) | IDENTICAL |
| `color` | `color String? @db.VarChar(100)` (L375) | same (L298) | IDENTICAL |
| `size` | `size String? @db.VarChar(100)` (L376) | same (L299) | IDENTICAL |
| `price` | `price Decimal? @db.Decimal(12, 2)` (L377) | same (L300) | IDENTICAL |
| `currency` | `currency String? @db.VarChar(10)` (L378) | same (L301) | IDENTICAL |
| `stockOnHand` | `stockOnHand Int? @map("stock_on_hand")` (L379) | same (L302) | IDENTICAL |
| `stockReserved` | `stockReserved Int? @map("stock_reserved")` (L380) | same (L303) | IDENTICAL |
| `lowStockThreshold` | `lowStockThreshold Int? @map("low_stock_threshold")` (L381) | same (L304) | IDENTICAL |
| `status` | `status ProductStatus @default(DRAFT)` (L382) | same (L305) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L383) | same (L306) | IDENTICAL |
| `product` | `product Product @relation(fields: [merchantId, productId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "product_variants_tenant_product_fkey")` (L384) | `product Product @relation(fields: [productId], references: [id], onDelete: Cascade)` (L307) | PARTIALLY_COMPATIBLE |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L385) | same (L308) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L386) | same (L309) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L388) | same (L311) | IDENTICAL |
| `@@index([productId])` | `@@index([productId])` (L389) | same (L312) | IDENTICAL |
| `@@map("product_variants")` | `@@map("product_variants")` (L390) | same (L313) | IDENTICAL |

#### model ProductImage — PARTIALLY_COMPATIBLE

E02: P L393–407; M L316–330

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L394) | same (L317) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L395) | same (L318) | IDENTICAL |
| `productId` | `productId String @db.Uuid @map("product_id")` (L396) | same (L319) | IDENTICAL |
| `imageUrl` | `imageUrl String @map("image_url") @db.Text` (L397) | same (L320) | IDENTICAL |
| `altText` | `altText String? @map("alt_text") @db.VarChar(255)` (L398) | same (L321) | IDENTICAL |
| `sortOrder` | `sortOrder Int @default(0) @map("sort_order")` (L399) | same (L322) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L400) | same (L323) | IDENTICAL |
| `product` | `product Product @relation(fields: [merchantId, productId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "product_images_tenant_product_fkey")` (L401) | `product Product @relation(fields: [productId], references: [id], onDelete: Cascade)` (L324) | PARTIALLY_COMPATIBLE |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L402) | same (L325) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L404) | same (L327) | IDENTICAL |
| `@@index([productId])` | `@@index([productId])` (L405) | same (L328) | IDENTICAL |
| `@@map("product_images")` | `@@map("product_images")` (L406) | same (L329) | IDENTICAL |

#### model KnowledgeBaseDocument — IDENTICAL

E02: P L409–422; M L332–345

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L410) | same (L333) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L411) | same (L334) | IDENTICAL |
| `type` | `type String @db.VarChar(100)` (L412) | same (L335) | IDENTICAL |
| `title` | `title String @db.VarChar(255)` (L413) | same (L336) | IDENTICAL |
| `content` | `content String @db.Text` (L414) | same (L337) | IDENTICAL |
| `status` | `status DocumentStatus @default(ACTIVE)` (L415) | same (L338) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L416) | same (L339) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L417) | same (L340) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L418) | same (L341) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L420) | same (L343) | IDENTICAL |
| `@@map("knowledge_base_documents")` | `@@map("knowledge_base_documents")` (L421) | same (L344) | IDENTICAL |

#### model VectorDocument — IDENTICAL

E02: P L424–442; M L347–365

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L425) | same (L348) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L426) | same (L349) | IDENTICAL |
| `sourceType` | `sourceType String @map("source_type") @db.VarChar(100)` (L427) | same (L350) | IDENTICAL |
| `sourceId` | `sourceId String @map("source_id") @db.Uuid` (L428) | same (L351) | IDENTICAL |
| `chunkText` | `chunkText String @map("chunk_text") @db.Text` (L429) | same (L352) | IDENTICAL |
| `embedding` | `embedding Json?` (L431) | same (L354) | IDENTICAL |
| `metadata` | `metadata Json?` (L432) | same (L355) | IDENTICAL |
| `status` | `status DocumentStatus @default(ACTIVE)` (L433) | same (L356) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L434) | same (L357) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L435) | same (L358) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L436) | same (L359) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L438) | same (L361) | IDENTICAL |
| `@@index([sourceId])` | `@@index([sourceId])` (L439) | same (L362) | IDENTICAL |
| `@@index([sourceType])` | `@@index([sourceType])` (L440) | same (L363) | IDENTICAL |
| `@@map("vector_documents")` | `@@map("vector_documents")` (L441) | same (L364) | IDENTICAL |

#### model Customer — PARTIALLY_COMPATIBLE

E02: P L444–473; M L367–395

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L445) | same (L368) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L446) | same (L369) | IDENTICAL |
| `channelId` | `channelId String @db.Uuid @map("channel_id")` (L447) | same (L370) | IDENTICAL |
| `externalUserId` | `externalUserId String @map("external_user_id") @db.VarChar(255)` (L448) | same (L371) | IDENTICAL |
| `displayName` | `displayName String? @map("display_name") @db.VarChar(255)` (L449) | same (L372) | IDENTICAL |
| `phone` | `phone String? @db.VarChar(50)` (L450) | same (L373) | IDENTICAL |
| `email` | `email String? @db.VarChar(255)` (L451) | same (L374) | IDENTICAL |
| `profilePictureUrl` | `profilePictureUrl String? @map("profile_picture_url") @db.Text` (L452) | same (L375) | IDENTICAL |
| `isBlocked` | `isBlocked Boolean @default(false) @map("is_blocked")` (L453) | same (L376) | IDENTICAL |
| `blockedReason` | `blockedReason String? @map("blocked_reason") @db.Text` (L454) | same (L377) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L455) | same (L378) | IDENTICAL |
| `channel` | `channel Channel @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "customers_tenant_channel_fkey")` (L456) | `channel Channel @relation(fields: [channelId], references: [id], onDelete: Cascade)` (L379) | PARTIALLY_COMPATIBLE |
| `conversations` | `conversations Conversation[]` (L457) | same (L380) | IDENTICAL |
| `aiActionLogs` | `aiActionLogs AiActionLog[]` (L458) | same (L381) | IDENTICAL |
| `guardrailEvents` | `guardrailEvents GuardrailEvent[]` (L459) | same (L382) | IDENTICAL |
| `customerMemories` | `customerMemories CustomerMemory[]` (L460) | same (L383) | IDENTICAL |
| `handoverTickets` | `handoverTickets HandoverTicket[]` (L461) | same (L384) | IDENTICAL |
| `handoverMessagesSent` | `handoverMessagesSent HandoverMessage[] @relation("HandoverMessageSenderCustomer")` (L462) | same (L385) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L463) | same (L386) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L464) | same (L387) | IDENTICAL |
| `@@unique([channelId, externalUserId])` | `@@unique([channelId, externalUserId])` (L466) | same (L389) | IDENTICAL |
| `@@unique([merchantId, id])` | `@@unique([merchantId, id])` (L467) | — | MISSING_IN_MCP |
| `@@index([merchantId])` | `@@index([merchantId])` (L468) | same (L390) | IDENTICAL |
| `@@index([channelId])` | `@@index([channelId])` (L469) | same (L391) | IDENTICAL |
| `@@index([externalUserId])` | `@@index([externalUserId])` (L470) | same (L392) | IDENTICAL |
| `@@index([email])` | `@@index([email])` (L471) | same (L393) | IDENTICAL |
| `@@map("customers")` | `@@map("customers")` (L472) | same (L394) | IDENTICAL |

#### model Conversation — PARTIALLY_COMPATIBLE

E02: P L475–501; M L397–422

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L476) | same (L398) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L477) | same (L399) | IDENTICAL |
| `customerId` | `customerId String @db.Uuid @map("customer_id")` (L478) | same (L400) | IDENTICAL |
| `channelId` | `channelId String @db.Uuid @map("channel_id")` (L479) | same (L401) | IDENTICAL |
| `status` | `status ConversationStatus @default(AI_ACTIVE)` (L480) | same (L402) | IDENTICAL |
| `ownerType` | `ownerType String? @map("owner_type") @db.VarChar(50)` (L481) | same (L403) | IDENTICAL |
| `assignedStaffId` | `assignedStaffId String? @db.Uuid @map("assigned_staff_id")` (L482) | same (L404) | IDENTICAL |
| `lastMessageAt` | `lastMessageAt DateTime? @map("last_message_at")` (L483) | same (L405) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L484) | same (L406) | IDENTICAL |
| `customer` | `customer Customer @relation(fields: [merchantId, customerId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_customer_fkey")` (L485) | `customer Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)` (L407) | PARTIALLY_COMPATIBLE |
| `channel` | `channel Channel @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_channel_fkey")` (L486) | `channel Channel @relation(fields: [channelId], references: [id], onDelete: Cascade)` (L408) | PARTIALLY_COMPATIBLE |
| `messages` | `messages Message[]` (L487) | same (L409) | IDENTICAL |
| `aiActionLogs` | `aiActionLogs AiActionLog[]` (L488) | same (L410) | IDENTICAL |
| `guardrailEvents` | `guardrailEvents GuardrailEvent[]` (L489) | same (L411) | IDENTICAL |
| `sourceMemories` | `sourceMemories CustomerMemory[] @relation("CustomerMemorySourceConversation")` (L490) | same (L412) | IDENTICAL |
| `handoverTickets` | `handoverTickets HandoverTicket[]` (L491) | same (L413) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L492) | same (L414) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L493) | same (L415) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L495) | same (L417) | IDENTICAL |
| `@@index([customerId])` | `@@index([customerId])` (L496) | same (L418) | IDENTICAL |
| `@@index([channelId])` | `@@index([channelId])` (L497) | same (L419) | IDENTICAL |
| `@@index([assignedStaffId])` | `@@index([assignedStaffId])` (L498) | same (L420) | IDENTICAL |
| `@@map("conversations")` | `@@map("conversations")` (L499) | same (L421) | IDENTICAL |
| `@@unique([merchantId, id])` | `@@unique([merchantId, id])` (L500) | — | MISSING_IN_MCP |

#### model Message — PARTIALLY_COMPATIBLE

E02: P L503–522; M L424–443

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L504) | same (L425) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L505) | same (L426) | IDENTICAL |
| `conversationId` | `conversationId String @db.Uuid @map("conversation_id")` (L506) | same (L427) | IDENTICAL |
| `senderType` | `senderType SenderType @map("sender_type")` (L507) | same (L428) | IDENTICAL |
| `senderId` | `senderId String? @db.Uuid @map("sender_id")` (L508) | same (L429) | IDENTICAL |
| `messageType` | `messageType MessageType @map("message_type")` (L509) | same (L430) | IDENTICAL |
| `content` | `content String @db.Text` (L510) | same (L431) | IDENTICAL |
| `metadata` | `metadata Json?` (L511) | same (L432) | IDENTICAL |
| `externalMessageId` | `externalMessageId String? @map("external_message_id") @db.VarChar(255)` (L512) | same (L433) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L513) | same (L434) | IDENTICAL |
| `conversation` | `conversation Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "messages_tenant_conversation_fkey")` (L514) | `conversation Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)` (L435) | PARTIALLY_COMPATIBLE |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L515) | same (L436) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L517) | same (L438) | IDENTICAL |
| `@@index([conversationId])` | `@@index([conversationId])` (L518) | same (L439) | IDENTICAL |
| `@@index([externalMessageId])` | `@@index([externalMessageId])` (L519) | same (L440) | IDENTICAL |
| `@@index([senderId])` | `@@index([senderId])` (L520) | same (L441) | IDENTICAL |
| `@@map("messages")` | `@@map("messages")` (L521) | same (L442) | IDENTICAL |

#### enum AiResponseLength — MISSING_IN_MCP

E02: P L524–528; M L—

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `SHORT` | `SHORT @map("short")` (L525) | — | MISSING_IN_MCP |
| `MEDIUM` | `MEDIUM @map("medium")` (L526) | — | MISSING_IN_MCP |
| `DETAILED` | `DETAILED @map("detailed")` (L527) | — | MISSING_IN_MCP |

#### enum AiFallbackBehavior — MISSING_IN_MCP

E02: P L530–534; M L—

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `NOTIFY_AND_HANDOFF` | `NOTIFY_AND_HANDOFF @map("notify_and_handoff")` (L531) | — | MISSING_IN_MCP |
| `HANDOFF_IMMEDIATELY` | `HANDOFF_IMMEDIATELY @map("handoff_immediately")` (L532) | — | MISSING_IN_MCP |
| `GENERAL_KNOWLEDGE` | `GENERAL_KNOWLEDGE @map("general_knowledge")` (L533) | — | MISSING_IN_MCP |

#### model AiSetting — PARTIALLY_COMPATIBLE

E02: P L536–573; M L445–465

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L537) | same (L446) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L538) | same (L447) | IDENTICAL |
| `botName` | `botName String @map("bot_name") @db.VarChar(100)` (L539) | same (L448) | IDENTICAL |
| `language` | `language String @db.VarChar(20)` (L540) | same (L449) | IDENTICAL |
| `tone` | `tone String? @db.VarChar(100)` (L541) | same (L450) | IDENTICAL |
| `formality` | `formality String? @db.VarChar(100)` (L542) | same (L451) | IDENTICAL |
| `handoverThreshold` | `handoverThreshold Decimal? @map("handover_threshold") @db.Decimal(5, 4)` (L543) | same (L452) | IDENTICAL |
| `maxRecommendedProducts` | `maxRecommendedProducts Int? @map("max_recommended_products")` (L544) | same (L453) | IDENTICAL |
| `memoryEnabled` | `memoryEnabled Boolean? @map("memory_enabled")` (L545) | same (L454) | IDENTICAL |
| `allowedTopics` | `allowedTopics Json? @map("allowed_topics")` (L546) | same (L455) | IDENTICAL |
| `forbiddenActions` | `forbiddenActions Json? @map("forbidden_actions")` (L547) | same (L456) | IDENTICAL |
| `storeRules` | `storeRules Json? @map("store_rules")` (L548) | same (L457) | IDENTICAL |
| `pronoun` | `pronoun String? @db.VarChar(80)` (L549) | — | MISSING_IN_MCP |
| `useEmoji` | `useEmoji Boolean @default(true) @map("use_emoji")` (L550) | — | MISSING_IN_MCP |
| `responseLength` | `responseLength AiResponseLength @default(MEDIUM) @map("response_length")` (L551) | — | MISSING_IN_MCP |
| `recommendProducts` | `recommendProducts Boolean @default(true) @map("recommend_products")` (L552) | — | MISSING_IN_MCP |
| `checkStock` | `checkStock Boolean @default(true) @map("check_stock")` (L553) | — | MISSING_IN_MCP |
| `compareProducts` | `compareProducts Boolean @default(true) @map("compare_products")` (L554) | — | MISSING_IN_MCP |
| `answerFaq` | `answerFaq Boolean @default(true) @map("answer_faq")` (L555) | — | MISSING_IN_MCP |
| `showPrices` | `showPrices Boolean @default(true) @map("show_prices")` (L556) | — | MISSING_IN_MCP |
| `showPromotions` | `showPromotions Boolean @default(true) @map("show_promotions")` (L557) | — | MISSING_IN_MCP |
| `recommendRelatedProducts` | `recommendRelatedProducts Boolean @default(true) @map("recommend_related_products")` (L558) | — | MISSING_IN_MCP |
| `fallbackBehavior` | `fallbackBehavior AiFallbackBehavior @default(NOTIFY_AND_HANDOFF) @map("fallback_behavior")` (L559) | — | MISSING_IN_MCP |
| `rulesConfigured` | `rulesConfigured Boolean @default(false) @map("rules_configured")` (L560) | — | MISSING_IN_MCP |
| `aiEnabled` | `aiEnabled Boolean @default(false) @map("ai_enabled")` (L561) | — | MISSING_IN_MCP |
| `aiActivatedAt` | `aiActivatedAt DateTime? @map("ai_activated_at")` (L562) | — | MISSING_IN_MCP |
| `aiActivatedByUserId` | `aiActivatedByUserId String? @db.Uuid @map("ai_activated_by_user_id")` (L563) | — | MISSING_IN_MCP |
| `activationActor` | `activationActor User? @relation("AiActivationActor", fields: [aiActivatedByUserId], references: [id], onDelete: SetNull, map: "ai_settings_activation_actor_fkey")` (L564) | — | MISSING_IN_MCP |
| `rules` | `rules MerchantAiRule[]` (L565) | — | MISSING_IN_MCP |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L566) | same (L458) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L567) | same (L459) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L568) | same (L460) | IDENTICAL |
| `@@unique([merchantId])` | `@@unique([merchantId])` (L570) | same (L462) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L571) | same (L463) | IDENTICAL |
| `@@map("ai_settings")` | `@@map("ai_settings")` (L572) | same (L464) | IDENTICAL |

#### model MerchantAiRule — MISSING_IN_MCP

E02: P L575–587; M L—

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L576) | — | MISSING_IN_MCP |
| `aiSettingsId` | `aiSettingsId String @map("ai_settings_id") @db.Uuid` (L577) | — | MISSING_IN_MCP |
| `text` | `text String @db.VarChar(500)` (L578) | — | MISSING_IN_MCP |
| `sortOrder` | `sortOrder Int @map("sort_order")` (L579) | — | MISSING_IN_MCP |
| `isEnabled` | `isEnabled Boolean @default(true) @map("is_enabled")` (L580) | — | MISSING_IN_MCP |
| `aiSettings` | `aiSettings AiSetting @relation(fields: [aiSettingsId], references: [id], onDelete: Cascade)` (L581) | — | MISSING_IN_MCP |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L582) | — | MISSING_IN_MCP |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L583) | — | MISSING_IN_MCP |
| `@@index([aiSettingsId, sortOrder])` | `@@index([aiSettingsId, sortOrder])` (L585) | — | MISSING_IN_MCP |
| `@@map("merchant_ai_rules")` | `@@map("merchant_ai_rules")` (L586) | — | MISSING_IN_MCP |

#### model PromptVersion — IDENTICAL

E02: P L589–601; M L467–479

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L590) | same (L468) | IDENTICAL |
| `name` | `name String @db.VarChar(255)` (L591) | same (L469) | IDENTICAL |
| `version` | `version String @db.VarChar(50)` (L592) | same (L470) | IDENTICAL |
| `content` | `content String @db.Text` (L593) | same (L471) | IDENTICAL |
| `status` | `status String @db.VarChar(50)` (L594) | same (L472) | IDENTICAL |
| `aiActionLogs` | `aiActionLogs AiActionLog[]` (L595) | same (L473) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L596) | same (L474) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L597) | same (L475) | IDENTICAL |
| `@@unique([name, version])` | `@@unique([name, version])` (L599) | same (L477) | IDENTICAL |
| `@@map("prompt_versions")` | `@@map("prompt_versions")` (L600) | same (L478) | IDENTICAL |

#### model AiActionLog — IDENTICAL

E02: P L603–627; M L481–505

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L604) | same (L482) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L605) | same (L483) | IDENTICAL |
| `conversationId` | `conversationId String? @db.Uuid @map("conversation_id")` (L606) | same (L484) | IDENTICAL |
| `customerId` | `customerId String? @db.Uuid @map("customer_id")` (L607) | same (L485) | IDENTICAL |
| `actionType` | `actionType String @map("action_type") @db.VarChar(100)` (L608) | same (L486) | IDENTICAL |
| `status` | `status AiActionStatus @default(PROPOSED)` (L609) | same (L487) | IDENTICAL |
| `confidence` | `confidence Decimal? @db.Decimal(5, 4)` (L610) | same (L488) | IDENTICAL |
| `inputJson` | `inputJson Json? @map("input_json")` (L611) | same (L489) | IDENTICAL |
| `outputJson` | `outputJson Json? @map("output_json")` (L612) | same (L490) | IDENTICAL |
| `validationResult` | `validationResult Json? @map("validation_result")` (L613) | same (L491) | IDENTICAL |
| `reason` | `reason String? @db.Text` (L614) | same (L492) | IDENTICAL |
| `promptVersionId` | `promptVersionId String? @db.Uuid @map("prompt_version_id")` (L615) | same (L493) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L616) | same (L494) | IDENTICAL |
| `conversation` | `conversation Conversation? @relation(fields: [conversationId], references: [id], onDelete: SetNull)` (L617) | same (L495) | IDENTICAL |
| `customer` | `customer Customer? @relation(fields: [customerId], references: [id], onDelete: SetNull)` (L618) | same (L496) | IDENTICAL |
| `promptVersion` | `promptVersion PromptVersion? @relation(fields: [promptVersionId], references: [id], onDelete: SetNull)` (L619) | same (L497) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L620) | same (L498) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L622) | same (L500) | IDENTICAL |
| `@@index([conversationId])` | `@@index([conversationId])` (L623) | same (L501) | IDENTICAL |
| `@@index([customerId])` | `@@index([customerId])` (L624) | same (L502) | IDENTICAL |
| `@@index([promptVersionId])` | `@@index([promptVersionId])` (L625) | same (L503) | IDENTICAL |
| `@@map("ai_action_logs")` | `@@map("ai_action_logs")` (L626) | same (L504) | IDENTICAL |

#### model GuardrailEvent — IDENTICAL

E02: P L629–649; M L507–527

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L630) | same (L508) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L631) | same (L509) | IDENTICAL |
| `conversationId` | `conversationId String? @db.Uuid @map("conversation_id")` (L632) | same (L510) | IDENTICAL |
| `customerId` | `customerId String? @db.Uuid @map("customer_id")` (L633) | same (L511) | IDENTICAL |
| `eventType` | `eventType String @map("event_type") @db.VarChar(100)` (L634) | same (L512) | IDENTICAL |
| `severity` | `severity GuardrailSeverity @default(LOW)` (L635) | same (L513) | IDENTICAL |
| `customerMessage` | `customerMessage String? @map("customer_message") @db.Text` (L636) | same (L514) | IDENTICAL |
| `blockedAction` | `blockedAction String? @map("blocked_action") @db.VarChar(100)` (L637) | same (L515) | IDENTICAL |
| `aiReply` | `aiReply String? @map("ai_reply") @db.Text` (L638) | same (L516) | IDENTICAL |
| `description` | `description String? @db.Text` (L639) | same (L517) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L640) | same (L518) | IDENTICAL |
| `conversation` | `conversation Conversation? @relation(fields: [conversationId], references: [id], onDelete: SetNull)` (L641) | same (L519) | IDENTICAL |
| `customer` | `customer Customer? @relation(fields: [customerId], references: [id], onDelete: SetNull)` (L642) | same (L520) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L643) | same (L521) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L645) | same (L523) | IDENTICAL |
| `@@index([conversationId])` | `@@index([conversationId])` (L646) | same (L524) | IDENTICAL |
| `@@index([customerId])` | `@@index([customerId])` (L647) | same (L525) | IDENTICAL |
| `@@map("guardrail_events")` | `@@map("guardrail_events")` (L648) | same (L526) | IDENTICAL |

#### model CustomerMemory — IDENTICAL

E02: P L651–672; M L529–550

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L652) | same (L530) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L653) | same (L531) | IDENTICAL |
| `customerId` | `customerId String @db.Uuid @map("customer_id")` (L654) | same (L532) | IDENTICAL |
| `memoryType` | `memoryType String @map("memory_type") @db.VarChar(100)` (L655) | same (L533) | IDENTICAL |
| `key` | `key String @db.VarChar(150)` (L656) | same (L534) | IDENTICAL |
| `value` | `value String @db.Text` (L657) | same (L535) | IDENTICAL |
| `confidence` | `confidence Decimal? @db.Decimal(5, 4)` (L658) | same (L536) | IDENTICAL |
| `sourceConversationId` | `sourceConversationId String? @db.Uuid @map("source_conversation_id")` (L659) | same (L537) | IDENTICAL |
| `lastUsedAt` | `lastUsedAt DateTime? @map("last_used_at")` (L660) | same (L538) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L661) | same (L539) | IDENTICAL |
| `customer` | `customer Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)` (L662) | same (L540) | IDENTICAL |
| `sourceConversation` | `sourceConversation Conversation? @relation("CustomerMemorySourceConversation", fields: [sourceConversationId], references: [id], onDelete: SetNull)` (L663) | same (L541) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L664) | same (L542) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L665) | same (L543) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L667) | same (L545) | IDENTICAL |
| `@@index([customerId])` | `@@index([customerId])` (L668) | same (L546) | IDENTICAL |
| `@@index([sourceConversationId])` | `@@index([sourceConversationId])` (L669) | same (L547) | IDENTICAL |
| `@@index([customerId, key])` | `@@index([customerId, key])` (L670) | same (L548) | IDENTICAL |
| `@@map("customer_memories")` | `@@map("customer_memories")` (L671) | same (L549) | IDENTICAL |

#### model HandoverTicket — IDENTICAL

E02: P L674–701; M L552–579

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L675) | same (L553) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L676) | same (L554) | IDENTICAL |
| `conversationId` | `conversationId String @db.Uuid @map("conversation_id")` (L677) | same (L555) | IDENTICAL |
| `customerId` | `customerId String @db.Uuid @map("customer_id")` (L678) | same (L556) | IDENTICAL |
| `reason` | `reason String @db.VarChar(100)` (L679) | same (L557) | IDENTICAL |
| `priority` | `priority TicketPriority @default(MEDIUM)` (L680) | same (L558) | IDENTICAL |
| `status` | `status TicketStatus @default(OPEN)` (L681) | same (L559) | IDENTICAL |
| `aiSummary` | `aiSummary String? @map("ai_summary") @db.Text` (L682) | same (L560) | IDENTICAL |
| `assignedMerchantUserId` | `assignedMerchantUserId String? @db.Uuid @map("assigned_merchant_user_id")` (L683) | same (L561) | IDENTICAL |
| `assignedChattoAdminId` | `assignedChattoAdminId String? @db.Uuid @map("assigned_chatto_admin_id")` (L684) | same (L562) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L685) | same (L563) | IDENTICAL |
| `conversation` | `conversation Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)` (L686) | same (L564) | IDENTICAL |
| `customer` | `customer Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)` (L687) | same (L565) | IDENTICAL |
| `assignedMerchantUser` | `assignedMerchantUser MerchantUser? @relation("HandoverTicketAssignedMerchantUser", fields: [assignedMerchantUserId], references: [id], onDelete: SetNull)` (L688) | same (L566) | IDENTICAL |
| `assignedChattoAdmin` | `assignedChattoAdmin User? @relation("HandoverTicketAssignedChattoAdmin", fields: [assignedChattoAdminId], references: [id], onDelete: SetNull)` (L689) | same (L567) | IDENTICAL |
| `messages` | `messages HandoverMessage[]` (L690) | same (L568) | IDENTICAL |
| `assignments` | `assignments HandoverAssignment[]` (L691) | same (L569) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L692) | same (L570) | IDENTICAL |
| `updatedAt` | `updatedAt DateTime @updatedAt @map("updated_at")` (L693) | same (L571) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L695) | same (L573) | IDENTICAL |
| `@@index([conversationId])` | `@@index([conversationId])` (L696) | same (L574) | IDENTICAL |
| `@@index([customerId])` | `@@index([customerId])` (L697) | same (L575) | IDENTICAL |
| `@@index([assignedMerchantUserId])` | `@@index([assignedMerchantUserId])` (L698) | same (L576) | IDENTICAL |
| `@@index([assignedChattoAdminId])` | `@@index([assignedChattoAdminId])` (L699) | same (L577) | IDENTICAL |
| `@@map("handover_tickets")` | `@@map("handover_tickets")` (L700) | same (L578) | IDENTICAL |

#### model HandoverMessage — IDENTICAL

E02: P L703–722; M L581–600

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L704) | same (L582) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L705) | same (L583) | IDENTICAL |
| `ticketId` | `ticketId String @db.Uuid @map("ticket_id")` (L706) | same (L584) | IDENTICAL |
| `senderType` | `senderType SenderType @map("sender_type")` (L707) | same (L585) | IDENTICAL |
| `senderUserId` | `senderUserId String? @db.Uuid @map("sender_user_id")` (L708) | same (L586) | IDENTICAL |
| `senderCustomerId` | `senderCustomerId String? @db.Uuid @map("sender_customer_id")` (L709) | same (L587) | IDENTICAL |
| `message` | `message String @db.Text` (L710) | same (L588) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L711) | same (L589) | IDENTICAL |
| `ticket` | `ticket HandoverTicket @relation(fields: [ticketId], references: [id], onDelete: Cascade)` (L712) | same (L590) | IDENTICAL |
| `senderUser` | `senderUser User? @relation("HandoverMessageSenderUser", fields: [senderUserId], references: [id], onDelete: SetNull)` (L713) | same (L591) | IDENTICAL |
| `senderCustomer` | `senderCustomer Customer? @relation("HandoverMessageSenderCustomer", fields: [senderCustomerId], references: [id], onDelete: SetNull)` (L714) | same (L592) | IDENTICAL |
| `createdAt` | `createdAt DateTime @default(now()) @map("created_at")` (L715) | same (L593) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L717) | same (L595) | IDENTICAL |
| `@@index([ticketId])` | `@@index([ticketId])` (L718) | same (L596) | IDENTICAL |
| `@@index([senderUserId])` | `@@index([senderUserId])` (L719) | same (L597) | IDENTICAL |
| `@@index([senderCustomerId])` | `@@index([senderCustomerId])` (L720) | same (L598) | IDENTICAL |
| `@@map("handover_messages")` | `@@map("handover_messages")` (L721) | same (L599) | IDENTICAL |

#### model HandoverAssignment — IDENTICAL

E02: P L724–742; M L602–620

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `id` | `id String @id @default(uuid()) @db.Uuid` (L725) | same (L603) | IDENTICAL |
| `merchantId` | `merchantId String @db.Uuid @map("merchant_id")` (L726) | same (L604) | IDENTICAL |
| `ticketId` | `ticketId String @db.Uuid @map("ticket_id")` (L727) | same (L605) | IDENTICAL |
| `assignedAgentId` | `assignedAgentId String? @db.Uuid @map("assigned_agent_id")` (L728) | same (L606) | IDENTICAL |
| `assignedById` | `assignedById String? @db.Uuid @map("assigned_by_id")` (L729) | same (L607) | IDENTICAL |
| `assignedAt` | `assignedAt DateTime @default(now()) @map("assigned_at")` (L730) | same (L608) | IDENTICAL |
| `status` | `status String @db.VarChar(50)` (L731) | same (L609) | IDENTICAL |
| `merchant` | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L732) | same (L610) | IDENTICAL |
| `ticket` | `ticket HandoverTicket @relation(fields: [ticketId], references: [id], onDelete: Cascade)` (L733) | same (L611) | IDENTICAL |
| `assignedAgent` | `assignedAgent User? @relation("HandoverAssignmentAssignedAgent", fields: [assignedAgentId], references: [id], onDelete: SetNull)` (L734) | same (L612) | IDENTICAL |
| `assignedBy` | `assignedBy User? @relation("HandoverAssignmentAssignedBy", fields: [assignedById], references: [id], onDelete: SetNull)` (L735) | same (L613) | IDENTICAL |
| `@@index([merchantId])` | `@@index([merchantId])` (L737) | same (L615) | IDENTICAL |
| `@@index([ticketId])` | `@@index([ticketId])` (L738) | same (L616) | IDENTICAL |
| `@@index([assignedAgentId])` | `@@index([assignedAgentId])` (L739) | same (L617) | IDENTICAL |
| `@@index([assignedById])` | `@@index([assignedById])` (L740) | same (L618) | IDENTICAL |
| `@@map("handover_assignments")` | `@@map("handover_assignments")` (L741) | same (L619) | IDENTICAL |

#### model MerchantKnowledgeRevision — MISSING_IN_MULTI_TENANT

E02: P L—; M L150–157

| Field / directive | P definition (line) | M definition (line) | Compatibility |
|---|---|---|---|
| `merchantId` | — | `merchantId String @id @db.Uuid @map("merchant_id")` (L151) | MISSING_IN_MULTI_TENANT |
| `revision` | — | `revision BigInt @default(0)` (L152) | MISSING_IN_MULTI_TENANT |
| `updatedAt` | — | `updatedAt DateTime @default(now()) @updatedAt @map("updated_at")` (L153) | MISSING_IN_MULTI_TENANT |
| `merchant` | — | `merchant Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)` (L154) | MISSING_IN_MULTI_TENANT |
| `@@map("merchant_knowledge_revisions")` | — | `@@map("merchant_knowledge_revisions")` (L156) | MISSING_IN_MULTI_TENANT |


## 9. Multi-tenant Security Compatibility

แยกสี่เรื่อง: **service authentication** พิสูจน์ว่าถือ service token; **user authentication** พิสูจน์ session/user; **merchant authorization** พิสูจน์ membership/role/channel authority; **data filtering** จำกัด rows/corpus ตาม tenant ทั้งสี่เรื่องแทนกันไม่ได้ AI ไม่ได้ authorize browser user ด้วยการเห็น merchant UUID [E06, E15–E16, E39]

| Trust boundary | P | M | Compatibility / gap | Evidence |
|---|---|---|---|---|
| User identity | hashed opaque session, ACTIVE user, expiry | mock login/profile | INCOMPATIBLE หากแทน platform auth | E15 |
| Merchant identity | authorized browser selection; verified LINE channel | service caller supplies merchant ID; global LINE config matched DB | PARTIALLY_COMPATIBLE trusted backend call; ID consistency ไม่ใช่ authorization | E16,E19,E22,E14 |
| Membership / role | ACTIVE membership, Owner writes, Origin, transaction rechecks | ไม่มี equivalent browser authorization | MISSING_IN_MCP; permission tables ไม่ใช่ permission engine | E16–E18,E38 |
| LINE trust | AES-GCM AAD + raw HMAC + destination/proof/revision/claim | global secret/channel HMAC | INCOMPATIBLE multi-OA lifecycle | E19,E22,E39 |
| API→AI bearer | configured token, no fallback; production strength/distinctness | dev fallback; timing-safe exact bearer | PARTIALLY_COMPATIBLE explicit strong tokens; INCOMPATIBLE defaults | E04,E10,E39 |
| AI→API bearer | class guard, timing-safe hash, UUID/DTO after auth | manual handler token comparison / fallback | PARTIALLY_COMPATIBLE; ไม่มี per-tenant token grant ทั้งคู่ | E06,E39 |
| Header/body/context | P main IDs + limited AI nested validation | M header/body/nested merchant/variant-parent consistency | M เข้มกว่า แต่ไม่ได้พิสูจน์ caller มีสิทธิ์ใน merchant | E10,E14 |
| Scoped DB export | P UUID checks + nested tenant conditions | M version/snapshot/query UUID/lifecycle; legacy exports ไม่มี equivalent requireMerchantId | PARTIALLY_COMPATIBLE; service bearer เป็น broad trust | E05–E07 |
| Merchant lifecycle | activation epoch + ACTIVE/TRIAL + proof/enabled | QA version/snapshot/query ACTIVE/TRIAL; greetingไม่ต้องDB | PARTIALLY_COMPATIBLE; lifecycle ไม่แทน activation | E05,E07,E12,E21 |
| Retrieval | P requires valid tenant; scoped sources | M active/tenant filters ก่อน BM25 statistics/dense; asserts snapshot | COMPATIBLE trusted tenant; utility optional scope ไม่ใช่ auth | E29,E33 |
| Cache isolation | P embedding input/model/task cache | QA cache/pending keyed merchant; BM25 fingerprint มี merchant/order/text/title | PARTIALLY_COMPATIBLE; shared embedding cache numeric vectors ไม่ใช่ tenant authorization | E12,E27,E29 |
| SQL | ไม่มี model SQL | rebuilt AST + bound merchant + read-only tx | MISSING_IN_MULTI_TENANT; query scoping ไม่รับรอง answer correctness | E07–E08 |
| Vector writes | owned source, immutable owner/source, lock, scoped update/create | global-ID upsert updates merchantId/source fields | INCOMPATIBLE integrity หากแทน P | E05 |
| Conversation ownership | nested parents + event/message linkage + epoch | safety scopes merchant/conversation/customer; lock; historyไม่มีP nested relations | PARTIALLY_COMPATIBLE; safety ไม่ตรวจ channel/inbound/epoch ครบแบบP | E05,E19,E25 |
| Response identity | request/merchant/conversation equality | same + decision/guards validation | PARTIALLY_COMPATIBLE; ไม่มี customer/message echo validation | E04,E24 |
| DB tenant consistency | 7 composite FKs; optional log/memory/handover refs ยัง single-ID | original single-ID FKs | PARTIALLY_COMPATIBLE; ไม่มี RLS ทั้งคู่ | E02,E09 |
| Public surfaces | P placeholdersบางส่วน public แต่มี opt-in501 policy; feed auth | public placeholders + unscoped latest feed | INCOMPATIBLE หากใช้แทน P | E23,E38 |
| Privacy/prompt | P debugคืนcontext; guardrail mock; subordinate rules | M regex/binding/no P debug; originalLINE stores raw payload/replyToken | PARTIALLY_COMPATIBLE; regex/bindingไม่ใช่ complete security proof | E10–E12,E19,E22,E30,E34 |

**VERIFIED SOURCE FACT — vector ownership:** M sync ใช้ upsert โดย where=id และ update รวม merchantId/sourceType/sourceId โดยไม่มี P owned-source/global-ID conflict checks ดังนั้น service caller ที่รู้ ID สามารถเปลี่ยน ownership ของ row ตาม code ได้ ไม่ได้อ้างว่ามี exploitation เกิดขึ้น QA path ปกติไม่เรียก sync แต่ endpoint ยังอยู่ (E05M:255–286, E11M:80–82)

**INFERRED — policy boundary:** P withholding products/KB/vectors/history เป็นการตัด data ใน request ถ้าเปิด M backend_retrieval และให้ backend APIs อ่าน corpus เต็มโดยไม่รับ normalized P policy, M product_qa=true ยังอนุญาต SQL/price/stock แม้ P capability ปิดอยู่ ต้องศึกษาขอบเขต policy ของ callback ไม่ใช่ส่ง profile ไป plannerอย่างเดียว (E04P:80–108,E05P:371–376,E12M:122–144)

## 10. Merchant AI Settings Matrix

P control → PATCH DTO → normalization → AiSetting/MerchantAiRule → export เป็น chain จริง M Zod settings → QA planner แต่ **selector ไม่รับ settings และ renderer ไม่รับ profile** จึงส่ง preference ให้ planner ไม่เท่ากับ enforce ผลลัพธ์ (E18,E05,E12M:114,203,227)

| Setting | Multi-tenant Source | MCP Support | Runtime Enforcement | Compatibility Gap | Evidence |
|---|---|---|---|---|---|
| Assistant name | text / assistantName≤80 / botName; default Chatto Assistant | bot_name retained; planner/inline input | QA fixed greeting/renderer ไม่ใช้ชื่อ | PARTIALLY_COMPATIBLE; adoption ไม่ deterministic | E18,E05,E11–E12 |
| Pronoun | dropdown / pronoun≤80 / nullable→default ดิฉัน/ค่ะ / ai_profile | ไม่มี field; stripped | QA Thai templatesใช้ครับ | INCOMPATIBLE preference | E18,E14,E12,E34 |
| Tone | 4 radios / enum / normalized tone | ai_tone retained; planner/inline | selector/renderer ไม่ใช้ tone; ไม่มี tone validator | PARTIALLY_COMPATIBLE | E18,E12 |
| Language | th/en / DTO enum / normalized DB / ai_options override | options/default_language retained | QA Thai text OR option=th; preferred-language selector; proseไม่translate | PARTIALLY_COMPATIBLE; merchant en ไม่ override Thai เสมอ | E04P:100,E11M:54–55,E12M:93,203,E34 |
| Emoji | switch / useEmoji / default true | ai_profile stripped | P deterministic removal เมื่อfalse; Mไม่มี equivalent | MISSING_IN_MCP enforcement | E18,E14,E10,E34 |
| Response length | short/medium/detailed / enum / medium default | stripped | QA4500 hard limit ไม่ใช่ length setting | MISSING_IN_MCP | E18,E12M:231 |
| Recommend products | switch / recommendProducts=true; keyword/history gate | recommendation boolean retained | QA ไม่ใช้ flag นี้เป็น gate; inlineเป็น input | INCOMPATIBLE policy | E18,E05,E12 |
| Check stock | switch / checkStock=true; broad context withholding | ไม่มี individual cap | SQLอ่านavailable_qty เมื่อproduct_qa=true | INCOMPATIBLE | E18,E07,E12 |
| Compare products | switch / compareProducts=true; keyword/history gate | ไม่มี individual cap | plannerอาจเลือกcomparison SQL | INCOMPATIBLE | E18,E12 |
| Answer FAQ | switch / answerFaq=true; KB/vector/history gate | ไม่มี individual cap | product_qa=false ยังยอม policy RAG; ไม่มี FAQ-off gate | INCOMPATIBLE | E18,E12M:129–136 |
| Show prices | switch / showPrices=true; denial/context gate | ไม่มี individual cap | SQL/renderer ยังแสดงpriceได้ | INCOMPATIBLE | E18,E07,E34 |
| Remember interest | switch / rememberCustomerInterest→memoryEnabled null→true | memory flag; M legacy defaultfalse | MemoryService=[] ทั้งคู่; QA history ไม่ใช่ persistent memory | PARTIALLY_COMPATIBLE metadata; no real memory both | E18,E05,E32,E12 |
| Show promotions | switch / showPromotions=true; keyword/context gate | ไม่มี individual cap | ไม่มี Promotion modelทั้งคู่; QAอาจ quote prose | INCOMPATIBLE policy; ไม่ใช่promotionengine | E18,E02,E12 |
| Related products | switch / recommendRelatedProducts=true; keyword/history gate | ไม่มี individual cap | ไม่มี equivalent QA gate | INCOMPATIBLE | E18,E12 |
| Custom rules | rows max20×500; owned IDs/order/enabled; modern rulesConfigured | string[] retained; M own exportอ่าน storeRules | plannerเห็น แต่ selector/rendererไม่เห็น; regexอาจ reject instruction-like rules | PARTIALLY_COMPATIBLE หากคงPexport; Mexportไม่อ่านMerchantAiRule | E18,E05M:356–387,E12 |
| Fallback behavior | 3 controls / enum / notify_and_handoff default | ไม่มี field; stripped | QA clarify once/handover; no general_knowledge/immediate setting | INCOMPATIBLE | E18,E12M:94–100 |
| Enable/activate/pause | separate empty command / aiEnabled/At/By / readiness/epoch | ไม่มี merchant activation | isAiActive ตรวจ conversation status เท่านั้น | MISSING_IN_MCP | E21,E25M:10–16 |
| Legacy storeRules | normalizedจน modern save; JSONเดิมคงไว้ | legacy JSON→string[] | QA planner only; rule authorityต่าง | PARTIALLY_COMPATIBLE | E18,E05 |
| Formality | DB-only legacy; ไม่มี control/DTO/export | ไม่ export | ไม่มี enforcement ทั้งคู่ | COMPATIBLE stored-only limitation | E02,E05 |
| Handover threshold | DBDecimal?; ไม่มีmoderncontrol/DTO/export | Mexports optional threshold; inlineใช้ | QA fixed .65 metadata/score0–1 ไม่อ่าน merchant threshold | PARTIALLY_COMPATIBLE data; INCOMPATIBLE decision semantics | E05,E11M:39,95,E31 |
| Max recommended products | DB-only / no control/consumer | ไม่ export/use | top_k ไม่ใช่ fieldนี้ | COMPATIBLE stored-only | E02,E03,E05 |
| Allowed topics | DBJson? / no control/export | ไม่ export | ไม่มี field enforcement ทั้งคู่ | COMPATIBLE stored-only | E02,E05 |
| Forbidden actions | DBJson? / no control/export | ไม่ export | fixed no-commerce prompt/guards เป็นคนละกลไก | COMPATIBLE stored-only | E02,E05,E30 |
| human_handover compatibility flag | exportfalse | own exporttrue; acceptsfalse | QA/safetyhandoverยังทำเมื่อfalse | INCOMPATIBLE หากถือเป็น permission gate | E05,E12,E25 |
| product_qa compatibility flag | exporttrueเสมอ | false blocksSQL/hybrid/producthydration | เป็น broad technical flag ไม่แทน8caps | PARTIALLY_COMPATIBLE | E05P:372,E12M:122–144 |
| checkout compatibility flag | false | false | no executable checkout; emptyactions | COMPATIBLE disabled scope | E05,E08,E30 |

P เองมี prompt-guided preferences บางข้อ ไม่รับรอง model adherence และ UI immediate handoff ยังไม่เป็น operational routing ต้องแยก saved setting, prompt instruction, deterministic gate และ service operation อย่างชัดเจน

## 11. RAG and Knowledge Compatibility

| Layer | P | M | Compatibility / implication | Evidence |
|---|---|---|---|---|
| Product/variant export | active owned records, min variant price, stock_known | same basic shape/nullstock; QA SQL live facts | PARTIALLY_COMPATIBLE unknown semantics | E03,E05 |
| FAQ | KB typefaq/titlequestion/contentanswer; archiveเมื่อremove | same physical contract/chunk builder | COMPATIBLE representation; M ingestion flow missing | E02,E05,E17,E33 |
| Store facts | Merchant contact/hours saved; exportแค่store_name/profile | snapshot/SQLknowledgeอ่านKB ไม่ใช่Merchantfields | PARTIALLY_COMPATIBLE; ไม่มี automatic store_info mapping | E05,E07,E17 |
| Publication | new import DRAFT; AI exports ACTIVE; no real publish UI | exports/query ACTIVE; CRUD scaffold | COMPATIBLE filters; publication limitationคงอยู่ | E05,E17,E38 |
| Product text | price/availability/unknownstock ใน chunks | staticdescription/variant/color/size/SKU ไม่มีprice/stock | INCOMPATIBLE product content/hash meaning; QA hydratesSQL | E33,E12M:140–148 |
| KB text | title:content | same transformation | COMPATIBLE unchanged KB | E33 |
| Chunking/IDs | target1200/overlap160/stableUUID/hash | same blob | IDENTICAL algorithm; final overlapอาจเกินtarget | E32 |
| Chunk content hash | SHA256 chunktext metadata | same plus separate embedding_content_hash | PARTIALLY_COMPATIBLE purpose; sameIDไม่พิสูจน์samecontent/vector | E27,E32 |
| Embedding | Gemini default768 | BGE-M3 default1024; explicitGemini/none | INCOMPATIBLE default vector space | E27 |
| Reuse identity | model/dim/hash checks | provider/model/dim/title+text fingerprint/exactfinite length | INCOMPATIBLE legacy metadata reuse | E27M:76–82 |
| Storage/index | JSON vectors + reverse sync | same JSON shape; inline sync; QA RAM index/no sync | COMPATIBLE storage format; different index ownership | E02,E05,E11–E12 |
| Retrieval | weightedcosine/lexical/intent; lexicalfallback | BM25 ICU Thai+dense/RRF; optional deterministic rerank | PARTIALLY_COMPATIBLE rankings/score meanings | E29,E33 |
| Rerank | no M reranker | .55RRF+.25coverage+.2exactentity | MISSING_IN_MULTI_TENANT; ไม่ใช่ neural cross-encoder | E29M:98–106 |
| Freshness | per-chat live rebuild/reuse; source-group stale sync | version check / cached snapshot / full replace onrevision | PARTIALLY_COMPATIBLE; P lacks revision infrastructure | E05,E09,E12 |
| Delete/archive | excludedactiveexport; stale managed DB rowsอาจอยู่ | revision invalidates RAM; QA ไม่ cleanup DB vectors | PARTIALLY_COMPATIBLE | E05,E09,E12 |
| Failure | budgetskipembeddings→lexical/trustedfallback | failedrefresh clearsvectors; version/queryembeddingfailure→handover | PARTIALLY_COMPATIBLE | E12,E27–E28 |
| Cache/capacity | embedding cache256 | QA32merchants/pendingdedup/5000chunks; BM25cache16; embeddings256 | PARTIALLY_COMPATIBLE; no ANN | E12,E27,E29 |

P knowledge **ยังใช้ร่วมกับ M โดยไม่ปรับความหมายของข้อมูลทั้งหมดไม่ได้**: unknown stock flag ถูกตัด, inline size bounds ต่างกัน, modern profile ถูกตัด, store fields ไม่ได้เป็น KB, backend APIs/revision ขาด และ Gemini vectors ไม่ใช่ BGE vectors การมี JSON format หรือ chunk UUID เหมือนกันไม่เพียงพอสำหรับ reuse ต้องตรวจ provider, model, dimensions และ content identity

การถูกตัด stock_known เพียงอย่างเดียวไม่ได้พิสูจน์ว่า M จะตอบว่า stock เป็นศูนย์เสมอ เพราะ M static product builder ไม่ใส่ price/stock ลง chunk และ QA อ่านตัวเลขจาก SQL อีกทางหนึ่ง ข้อแตกต่างที่ยืนยันได้คือ wire contract สูญเสีย unknown flag และ SQL ถือ reserved NULL เป็น 0 ซึ่งต่างจาก P certainty rule จึงต้องแยกตรวจแต่ละ consumer (E03,E05,E07,E12,E33)

QA versionแล้วsnapshotเป็นคนละHTTPoperation; snapshot products/KB Promise.allไม่ใช่atomicrevision+corpusread จึงมี race windowให้cacheversion/dataมาจากคนละmoment (INFERRED E05M:74–98,E12M:61–76) Triggersไม่invalidateprice/stockโดยตั้งใจเพราะSQLอ่านสด และไม่triggerimages/settingsด้วย (E09) KnowledgeIndex utilityเป็นคนละcacheจากQaEngine และ Compose AI_RETRIEVAL_MODE ไม่ทำให้QA defaultcombinedใช้rerank เพราะ retrieveOnlyส่งhybridชัดเจน (E12M:83–87,E29,E35)

## 12. SQL Compatibility

### 12.1 Complete logical-to-physical mapping

| Logical field | M physical expression | P availability / semantics | Compatibility |
|---|---|---|---|
| catalog.product_id / variant_id | p.id::text / v.id::text | UUIDboth; variant nullableจากLEFTJOIN | COMPATIBLE shape |
| name/description/category/brand | products fields | samevarchar/text/nullability | COMPATIBLE |
| sku/variant_name/color/size | product_variants fields | same; nullเมื่อไม่มีactivevariant | COMPATIBLE |
| price | v.price Decimal(12,2)? | same; ไม่ใช่Product directprice/minexport | COMPATIBLE column; different product-level meaning |
| currency | COALESCE(v.currency,'THB') | nullablevarcharตรง; defaultไม่เท่ากับknowncurrency | PARTIALLY_COMPATIBLE certainty |
| available_qty | NULLifonhandNULL else max(onhand-COALESCE(reserved,0),0) | Punknownเมื่อonhandหรือreservedNULL | INCOMPATIBLE certainty semantics |
| status | p.status::text | enumactiveตรง | COMPATIBLE |
| knowledge.id/type/title/content | KB columns | UUID/string/textตรง | COMPATIBLE |
| merchant_id hidden | trusted$1UUIDfilter ไม่exposeให้model | samephysicalUUID | COMPATIBLE scoping primitive |
| active filters | product/knowledgeactive; activevariantjoin sameproduct+merchant | valuesตรง; PstrongerFK | COMPATIBLE |

ครบ14catalogและ4knowledgecolumnsตาม E07M:14–29/E08M:4–8/E02 ไม่ expose users/channels/messages/settings หรือ raw stock columns ให้ model เลือกตรง ๆ

### 12.2 Compiler/execution/correctness

| Aspect | M behavior | Compatibility / limitation |
|---|---|---|
| Parser | pgsql-ast-parser12.0.1; single SELECT catalog/knowledge; rebuild SQL | Pไม่มีdependency/service; physicalcompatibilityไม่ใช่readyruntime |
| Scoping | $1 trustedmerchant; literals bound$2+; allowedidentifiers/columns | ไม่มีRLS; service callerยังเป็นbroadtrust |
| Forbidden AST | private/schema tables,joins,WITH/subqueries/setops,locks,casts/arithmetic/scalarfunctions/unknownnodes | safe dialectไม่พิสูจน์queryตรงquestion |
| Expressions | comparisons/AND/OR/LIKE/ILIKE/IN/NOT/BETWEEN/NULLchecks; COUNT/SUM/MIN/MAX/AVG + DISTINCT | expression≤200/depth15/list≤50/string≤2000/finiteabsnumeric≤1e12 |
| Projections | 1..30; aliasห้ามrelabelpriceเป็นstock; aggregatecanonicalnames | ลดlabelswap แต่ไม่ตรวจ WHERE entityถูก |
| Clauses/limits | ordinaryDISTINCT; group/order≤14; limitdefault51 cap51; offset≤10000; return50/truncated>50 | planner LIMIT20 อาจไม่ครบแต่truncated=false |
| Transaction | READ ONLY; statement2s/lock500ms/Prismatimeout3s/maxWait2s | PPrisma/Postgresstructurallycompatible; actualgrants/poolingUNVERIFIED |
| Lifecycle | UUID+merchantACTIVE/TRIAL | ไม่ตรวจPmerchantAIenabled/channel/caps/member |
| Errors | invalidSQL400; invalidmerchant400; unavailablemerchant404; transaction503sanitized | QArepairเฉพาะ400หนึ่งครั้ง; noauth/transportretry |
| Results | Decimal→number; safeBigInt→numberelse string; Date→ISO; columns/rows/truncated | consumersต้องแยกaggregate/null/stringอย่างถูกต้อง |

[E07–E08,E12] Parserอาจdiscardcommentsก่อนrebuild จึงรับรองว่าoriginalcommentsไม่ถูกส่งต่อ ไม่อ้างว่าทุกSQLที่มีcommentถูกreject

**SQL syntax safety, tenant safety และ factual answer correctness เป็นคนละชั้น** Queryที่executeได้ยังอาจตอบผิดเพราะ COUNT(*)นับvariantrowsไม่ใช่distinctproducts, mixed-currency SUM/AVG ไม่มีbusinessmeaning, reservedNULLกลาย0, minproductpriceกับvariantpriceต่างกัน, leftjoinnullvariant, Englishcolor fixture assumptionsไม่ตรงfreevarcharทุกmerchant และ LIMIT20/sourcecut10×2400/selector≤6claimsไม่ครอบคลุมcompoundquestion นี่เป็น INFERRED correctness risks ไม่ใช่failedlivecases (E02,E05,E07–E08,E12,E34)

## 13. Local AI Pipeline Compatibility

| Stage | P | M inline | M Backend QA | Compatibility |
|---|---|---|---|---|
| Selection | one flow; mock default | absencebackendflag→inline | trueflag+rawexactollama | INCOMPATIBLE expected selection |
| Validation | manual/basic + merchantpolicy | Zod/scope/input/contextguards | sameHTTP + history/settings/evidenceguards | PARTIALLY_COMPATIBLE |
| Planning | heuristic classifier | sameclassifier/toolregistry | Ollama JSON route rag/sql/hybrid/clarify | MISSING_IN_MULTI_TENANT QA planner |
| Context | policy-filtered exports | supplied corpus | callbacks + settings/history request | PARTIALLY_COMPATIBLE |
| Facts | numericchunks/trustedcatalog | staticproductchunks/noSQLhydrate | liveSQL/hydrate + proseRAG | PARTIALLY_COMPATIBLE; inline≠QA |
| Generation | one Gemini/mock attempt | oneOllama/Gemini orfixedfallback | planner+selector normal2; boundedrepairs max4 | INCOMPATIBLE budget/behavior |
| Confidence | classifierfixedscore | .2intent+.8evidence + hardgates/merchantthreshold | acceptedanswer1 else0 / fixed.65metadata | INCOMPATIBLE meaning |
| Outputguard | mockallowed + merchantpolicy/emoji | numericunion/secret/action/promptleak checks | binding/canonicalrows/renderer/length/unknownphrase; no sharedoutputvalidatorcall | PARTIALLY_COMPATIBLE safety coverage |
| Binding | trustedfallbackบางpath; noexactspanselector | numericunionไม่ผูกทุกfactกับentity | proseexactspan/NFKC; structuredclaimscanonicalrow | MISSING_IN_MULTI_TENANT QA binding |
| Clarification | no explicitdecision | answer/handover | clarifyonceจากlatestAIphrase; repeated→handover | MISSING_IN_MULTI_TENANT |
| Fallback | merchant3policies + templates/catalog | groundedmock/safehandover | fixedclarify/handover; nofreegeneralanswer | INCOMPATIBLE merchantfallback |
| Humanoperation | responseflagonly | requiresbackend safety | requiresbackend safety | INCOMPATIBLE with Punchangedbackend |
| Evaluation | placeholderpassedtrue | simpledeterministicreplyevaluation | evidencegates + separateofflineexperiments | PARTIALLY_COMPATIBLE; ไม่ใช่livequalityscore |
| Memory | loader=[] | loader=[] | recenthistory8 notCustomerMemory | COMPATIBLE limitation |
| MCP | customRPC-like8tools | SDKstreamableHTTP10tools/internalregistry | directQAcalls; noMCPtraceinQAresponse | PARTIALLY_COMPATIBLE protocol |

[E10–E14,E26–E34] Provideredgecase: QA compares raw env exactollama แต่ façade trim/lowercase ทำให้ envที่มีspaces/uppercaseเข้าinlineแม้façadeเลือกOllama (E11M:24,E26M:63–70)

NormalQAanswer planner1+selector1; SQLrepairเพิ่ม1เมื่อbackend400; spanrepairเพิ่ม1เมื่อUNSUPPORTED_CLAIM รวมสูงสุด4generationcalls; greeting/inputblock0; ambiguousplanningปกติ1 Ollama clientJSON.parse+TSassertionไม่ใช่fullZodvalidationของmodelobject ค่อยตรวจsemanticตามstage (E12,E26)

BackendQAในfuturelocalpathย่อมมีdependenciesที่ต้องศึกษาคือauthoritativebackendreads/revision/indexlifecycle/canonicalrenderer/decisionpersistence/policy/deadlines ยังไม่เลือกpathหรือtargetarchitecture

### Cloud dependencies ทั้งสอง branch

| Dependency | P | M | Evidence / status |
|---|---|---|---|
| Gemini generation | GoogleInteractionsclient/config/key/model | ยังimport/instantiate; explicitgemini inlineเลือกได้ | VERIFIED SOURCE FACT E26 |
| Gemini embeddings | keyแยกจากgenerationselector; GoogleembedContent | provider=gemini explicit; codeยังอยู่ | VERIFIED SOURCE FACT E27 |
| OpenAI | stubclass/provider/env/types; noOpenAIHTTP | reservedprovider/env/types; keyอาจทำconfiguredtrueแต่generatefallback | VERIFIED SOURCE FACT E26,E40; nofunctionalOpenAIinferencefound |
| Config/docs/tests | cloudnames/providerfixtures | cloudnames/façade/testfixtures | PARTIALLY_COMPATIBLE coupling E35–E36,E40,E42 |
| Full local | noOllama | defaultOllama/BGEแต่cloudpathsremaining | PARTIALLY VERIFIED localimplementation; offline-onlyexclusivearchitectureUNVERIFIED |

ไม่มีการremoveprovider/dependencyในงานนี้

## 14. LINE and Conversation Compatibility

| Step | P | M | Compatibility / consequence | Evidence |
|---|---|---|---|---|
| Configure | merchantOwner/AES-GCMAAD/keyring/proofrevision | globalLINEenv | INCOMPATIBLE multiOA | E19,E22,E39 |
| Route/signature | UUIDchannelroute/rawHMACbeforeJSON; global503 | globalroute/globalHMAC | INCOMPATIBLE channeltrust | E19,E22 |
| Merchant | verifiedchannelDBmerchant/destinationproof | configuredexternalID→DBchannel/merchant | PARTIALLY_COMPATIBLE DBscope; lacksproofs | E19,E22M:151–249 |
| Customer/conversation | scopedrelations/locks | channelcustomer/findactiveconversation | PARTIALLY_COMPATIBLE; FKstrengthต่าง | E19,E22M:544–630 |
| Inbound | persistbeforeblocked/human/disabledchecks | persistbeforeasyncAI/safety | COMPATIBLE high-level; metadataต่าง | E19,E22 |
| Eventstorage | safephase/revision; no persistedreplyToken | rawpayload/metadataincludesreplyToken | INCOMPATIBLE privacy/storage | E19P:97–123,E22M:700–760 |
| Dedup | scopedSHAeventID + externalmessagecheck + lock | globalprovider/fallbackIDunique+duplicateflag | PARTIALLY_COMPATIBLE; globalIDไม่แทนchannelscope | E19P:21–25,87–119,E22 |
| Activation | merchantepoch/proof/revisionrechecks | conversationAI_ACTIVEonly | INCOMPATIBLE pause/readiness | E19,E21,E25 |
| Request | DBIDs/policyprofile/deadline | line_eventID/displayname/backendflag | PARTIALLY_COMPATIBLE envelope | E03–E05,E19,E22 |
| Backendcontext | inlineexport+optionalsync | settings/history then QAcallbacks | MISSING_IN_MULTI_TENANT callbacks | E05–E13 |
| Validation | IDs/text/nonblank | coherentdecision/guards/actions+audit | PARTIALLY_COMPATIBLE | E04,E24 |
| History | latest12exclude current/nestedtenant | latest12; QA8×1500 | PARTIALLY_COMPATIBLE; failed-deliveryAItextmayenterhistoryboth | E05,E19,E22 |
| Reservation | outbound+phasebeforeprovider/epochrecheck | safetyauditbeforeprovider; Messageafterprovider | INCOMPATIBLE crash/deliverysemantics | E19P:218–258,E22M:388–418,E25 |
| Provider | tenanttoken/liveopt-in/fixed5s/401invalidateproof | globaltoken/configurable5s/noPopt-in | INCOMPATIBLE defaults | E19,E22M:432–508 |
| Async | awaitAI/sequentialbatch≤100 | fire-and-forgetrespondWithAi | INCOMPATIBLE completion/cancel | E19P:58–65,E22M:360–365 |
| Failure | reserved→delivered/rejected/unknown/suppressed; noautoretry; failed_or_stale | persistAItextafterproviderincludingfailed; auditsbefore | PARTIALLY_COMPATIBLE visibility; differentorder/state | E19,E22,E25 |
| Clarification | textonly | nextturnlatestphraseheuristic; nodurablecounter | PARTIALLY_COMPATIBLE text; no shareddecisionstate | E11,E25 |
| Handover | flagignored/remainsAI_ACTIVE | audit/ticket/HANDOVER_REQUESTED/ownerhuman | INCOMPATIBLE operationalmeaning | E19,E25 |
| Humanintervention | respectsHUMAN_ACTIVE; UIscaffold | suppressesfurtherAI; nofullagentconsole/assignment | PARTIALLY_COMPATIBLE limitation | E19,E23,E25,E38 |

**INFERRED verified control-flow conflict:** M safety.record changes HANDOVER_REQUESTEDก่อนreturnresponse แต่ P ownedJob requires AI_ACTIVEก่อนreserve/send การเสียบserviceตรง ๆจึงขวางhandovernotification requestนั้น ต้องศึกษาการจัดจังหวะdecision/reservation/notification ไม่ใช่เพิ่มtickettableอย่างเดียว (E19P:139–148,218–244/E25M:60–72)

Providerreplytokenlifetime/productiondelivery/crashreconciliation/humanresume = UNVERIFIED ไม่ใช้150sAPItimeoutเป็นproofว่าLINEส่งสำเร็จ

## 15. Runtime and Infrastructure Compatibility

| Layer | P | M | Compatibility | Evidence |
|---|---|---|---|---|
| DockerNode |22-alpine |20-alpine | PARTIALLY_COMPATIBLE; actualpatch/runtimeUNVERIFIED | E35 |
| pnpm/TS |9.12.0 / locked5.9.3 / strictES2022 |same | COMPATIBLE tools; basetsconfigblobIDENTICAL | E36 |
| Web |Next15.5.19/React19.2.7/Query5.101/Tailwind3.4.19 |samecore | COMPATIBLE versions; clients/routesdifferent | E36,E20 |
| API |Nest10.4.22/Prisma5.22/class-validator0.14.4 |same + parser | COMPATIBLE core; generatedclientdifferent | E36 |
| AI deps |Express4.22.2/cors |same + SDK1.30.0/Zod4.5.4/parser12.0.1 | PARTIALLY_COMPATIBLE requiredpackagesabsentP | E36 |
| Platformdeps |OAuth/CSV/Excel/PDF/upload/ZIP |notinMmanifest | MISSING_IN_MCP; Mlockwholesale losesPdeps | E36 |
| Types |PAPIexpress4typesexplicit/Node22types |differenttype/transitive declarations | UNVERIFIED combinedtypecheck | E36 |
| Rootscripts |shared/config/API/AI/Webbuild; paralleldev |samerootpackage; AIexperimentadded | IDENTICAL rootblob; appscriptsdifferent | E36 |
| Postgres |16-alpine/loopback/restrictedAPI-adminsplit |16-alpine/allinterfaces/adminpostgresURL | PARTIALLY_COMPATIBLE; privilegepolicyINCOMPATIBLE | E35,E39 |
| Startupmigration |db-initmaintenanceprofile/manual/noseednormal |normaldb-init+migrate+conditionalseed | INCOMPATIBLE operationaldefaults | E35 |
| Ports |API4000/AI5000loopback |4000/5000allinterfaces | PARTIALLY_COMPATIBLE exposure | E35 |
| Webnetwork |sameorigin/api rewrites/cookies/internalAPIURL |directNEXT_PUBLIC_API_BASE_URL | INCOMPATIBLE session/clientassumption | E20,E23,E35 |
| Ordering |AIwaitDB; APIwaitDB/AI; WebwaitAPI |AIwaitdb-init; APIwaitdb-init/AI; WebwaitAPI | PARTIALLY_COMPATIBLE; callbackneedsAPIafterstart | E35 |
| Ollama |none |externalhost.docker.internal:11434/qwen3.5:9b/bge-m3/noOllamaservice | MISSING_IN_MULTI_TENANT | E26–E27,E35 |
| Hostsetup |Pchannelgatewayloopback |setup-local-models.ps1hiddenstart/pull | UNVERIFIED connectivity; noLinuxextra_hosts | E35 |
| Tokens |strongdistinctproduction/no fallback |devfallbackbothdirections | INCOMPATIBLE defaults; explicittokenswirecompatible | E39 |
| Health |staticprocesshealth + persistedactivationreadiness |statichealthdoesnotprobeOllama/backend | PARTIALLY_COMPATIBLE liveness; modelreadinessUNVERIFIED | E10,E21,E35 |

ไม่พบdirectversionconflictในsharedcorelockresolutions แต่ไม่มีcombinedinstall/buildvalidation โดยเฉพาะPplatformpackagesและMparser/SDK/Zodต้องคงrequireddependencygraph ไม่ใช้การcopydirectoryเป็นproofว่าติดตั้งครบ

M Composeไม่ได้ส่งAI_EMBEDDING_TIMEOUT_MSแต่ส่งGEMINI_EMBEDDING_TIMEOUT_MS=10000 ทำให้fallbackchainใช้10sในcontainerแทนstandalone30s แม้rootexampleมีAI_EMBEDDING_TIMEOUT_MS=30000 (E27M:37–38,E35M:49–70)

## 16. Timeout and Performance Compatibility

| Operation | P | M | Compatibility / risk |
|---|---|---|---|
| API total |20sdefaultรวมexport/timer/promiserace |150sเริ่มหลังcontext; safetywritesนอกtimer | INCOMPATIBLE budget |
| AI overall |≤19sabsolutedeadline |none; strips execution | INCOMPATIBLE |
| Preparation |≤3s shared; doc750ms/query1500ms/sync500ms; reserve15s |backend10seach; manyembeddingwaves | INCOMPATIBLE boundedprep |
| Generation |main≤15s/oneGeminiattempt |60sperOllamacall; QA0..4calls | INCOMPATIBLE potentialbudget; ไม่ใช่benchmark4×60 |
| Embedding |10sstandalone; maincaps; batch4 |30sstandalone/Compose10s; batch3 | PARTIALLY_COMPATIBLE primitives |
| BackendHTTP |directexportinprocess; syncbounded |version/snapshot/query10seach | missingcallbacksP/noaggregatebudget |
| SQL |none |2sstatement/500mslock/3stx/2smaxWait | compatibleDBprimitivesเมื่อมีservice; nooverallQAdeadline |
| Repair/retry |noautomaticproviderretry |oneSQLrepair400+onespanrepair; onceemptynamefallback | PARTIALLY_COMPATIBLE; boundedrepairs≠unboundedretry |
| Queryattempts |none |planned+repair+hydrationสูงสุด3 | sourcecallcount ไม่ใช่latencymeasurement |
| Cancellation |disconnect→budget/providerstages; rejectlateoutput |noExpressdisconnectpropagation; independentdownstreamtimeouts | INCOMPATIBLE; Pabortไม่หยุดMcompute |
| DBexportcancel |promiseraceไม่cancelPrismaที่เริ่มแล้ว |contextoutsidefetchtimer | PARTIALLY_COMPATIBLE limitation |
| Refresh/cache |livebuild/cache256 |QA32/pendingdedup/versioncheck/retryAfter30s | PARTIALLY_COMPATIBLE warm; coldไม่boundedby20s |
| Complexity |inmemoryscan/chunks |dense/BM25fullscan; doc.findต่อdocอาจO(N²);max5000 | INFERRED scalingrisk; noANN |
| Concurrency |nofullglobalquota; importcap2unrelated |batch3/request; noapp-wideOllamaadmissioncap | UNVERIFIED productionconcurrency |
| LINE |await/sequentialbatch/provider5s |background/provider5sdefault/auditbeforesend | INCOMPATIBLE lifecycle |

[E04,E11–E13,E19,E22,E26–E29,E35] **VERIFIED SOURCE FACT:** per-model60sเกินPtotal20sและMไม่รับdeadline **INFERRED:** coldindex/queue/repairsอาจเกินbudgetและทำต่อหลังPtimeout ไม่ได้อ้างว่าทุกrequestล้ม

HISTORICAL EVIDENCE: M savedruns dirtybase7d7fe3960734134b800922204038addd0569b05e ไม่ใช่exactM finalmanifestnoncompiled22/26match; guardrails/mcpcontext/internalservice/schemaต่าง (E41) tinyfixture/warmmachineผลเก่าไม่พิสูจน์currenthardware/productioncorpus/20scompatibility งานนี้ไม่มีnewbenchmark/hardwarerequirement

## 17. Testing Compatibility

**Executed tests = 0.** Static declarations/fixtures/assertions/scriptsเท่านั้น ไม่มีpass/failclaimใหม่

| Inventory | P | M | Relevance / compatibility |
|---|---|---|---|
| PlatformAPI |19testfiles+helperใต้tests |nonequivalents | MISSING_IN_MCP; preserveauth/onboarding/store/parser/settings/activation/LINE/tenant/deadline/diagnostics |
| Web |12cjsfilesรวมUIharness/wrappers/client/puretests |none | MISSING_IN_MCP; Mtestsไม่แทนsession/merchant/readinessUI |
| AI |5suites behavior/deadline/fallbackdiagnostics/merchantpolicy/serviceauth |8suites behavior/renderer/qa-engine/experiment/grounding/load/retrieval/safety | PARTIALLY_COMPATIBLE; samefilenamecontentsต่าง |
| MAPI |noequivalent |ai-safety13 + readonly-query12 declarations | MISSING_IN_MULTI_TENANT intentcoverage |
| Auth |session/providerassertionsในsecurity/onboarding; test:auth targetmissing |mockauth | completeauthregressionยังไม่พิสูจน์ |
| Tenant |nestedFK/vectorimmutability/HTTP/DBsignedtests |schema/cache/retrieval/SQLscope | complementary; ไม่แทนPconstraintsproof |
| LINE |proof/config/epoch/reservation/DBharness |optinAPIintegration/safetysuppression | branch-specificglobalvschannel-specificfixtures |
| SQL |none |compilerallow/reject/labels/scoping/readonly/timeouts/revision | preserveMintent; Pexactgrantsintegrationmissing |
| Binding |trustedcatalog/unknownzero |canonicalrows/prose/currency/identity/repairs | complementary; Mexpectsnullsemantics |
| Confidence/guards |Pguardmock/policycaps |inlineconfidence+QAabstention/input/outputguards | Mthresholdtestsไม่พิสูจน์Psettings |
| Providers |Geminierrors/shapes/cancel/budgetfixtures |Geminiartifactextract/Ollamamockedplans+embeddings | PARTIALLY_COMPATIBLE |
| Historicaleval |noMbenchmark |6dev+36heldout multilingual/factchange/ambiguity/injection | HISTORICAL EVIDENCE notcurrentquality |
| Integration/load |disposableDB/browser/buildfixtures |qa-api-integration/qa-ai-http/qa-seed/experiment/load | scriptsmutateDB/files/models; inspectedonly |

[E01,E36,E42] M127AI+25API=152staticdeclarations ไม่ใช่passcount/coveragepercentage P19APItestsรวมDBsuites; onboarding-dbใช้DATABASE_URLและไม่มีtop-levelopt-ingateในตัวtest ชื่อtestไม่ใช่proofว่าปลอดภัยที่จะrun

Missingcross-systemtests:
- Psession/Owner/Origin→savedprofile→MZod→QAselector/renderer ครบsettingsและtwo-merchants
- unknownstock/nullablefacts/variants/mixedcurrency/LIMIT20 completeness
- activationpause/credentialrevisionระหว่างplanner/snapshot/repairsกับreservation
- handovertransactionกับPownedJob/onenotification/duplicate/crash/resume
- strongtokens/guard+callbacks/revisiontriggersภายใต้exactrestrictedgrants
- 20s/disconnect→หยุดmodel/embedding/backend/SQLและไม่มีlatewrite/send
- SDKprotocoltestไม่ใช่RESTchatsemanticcompatibilitytest

P AIpolicytests requireAPIcompileddefaults; MAPIfixturesใช้revision/schema/globalLINEแบบM; PactivationDBrunnergrantALLtablesไม่พิสูจน์exactproductionwhitelist (E39,E42)

## 18. Consolidated Compatibility Matrix

Potential Consequence เป็น INFERRED; implementation differencesเป็น VERIFIED SOURCE FACT ยังไม่ใช่finalintegrationplan

| ID | Domain | Multi-tenant Implementation | MCP Implementation | Compatibility | Mismatch | Potential Consequence | Source Evidence |
|---|---|---|---|---|---|---|---|
| C01 | Auth |OAuth/session |mock |INCOMPATIBLE |identityauthority |losesplatformauth |E15 |
| C02 | Merchant |membership/onboarding/import |scaffold |MISSING_IN_MCP |realmodulesabsent |platformregression |E16–E18 |
| C03 | Chat |inline/policy/deadline |flagQAorinline |PARTIALLY_COMPATIBLE |sameURLdifferentflow |AIcopyไม่เลือกQA |E03–E04,E11 |
| C04 | Deadline |20sabsolute |stripped/nooverall |INCOMPATIBLE |executionunsupported |latecompute |E14,E28 |
| C05 | Policy |profile/flags/8caps |product_qaonly |INCOMPATIBLE |policyunsupported |disabledfactsread/display |E12,E18 |
| C06 | Revision |absent |table/triggers/version |MISSING_IN_MULTI_TENANT |cachedependency |QAnotavailable |E05,E09,E12 |
| C07 | Snapshot |separateexports |gatedendpoint |PARTIALLY_COMPATIBLE |endpointmissing |fetchfails |E05–E06 |
| C08 | SQL |absent |compiler/query/DTO/DI |MISSING_IN_MULTI_TENANT |parser/backendcontract |SQLnotmovedalone |E07–E08 |
| C09 | Catalog |commonscalarcolumns |logicalCTE |COMPATIBLE |prerequisitesseparate |SQLcorestructurallyusableonly |E02,E07 |
| C10 | Schema |30models |26models |PARTIALLY_COMPATIBLE |11shareddefinitionsdiffer |wholesalereplacementlosesPdata |E02,E09 |
| C11 | TenantFK |7composite |singleID |PARTIALLY_COMPATIBLE |integritystrength |weakerrelationsifreplaced |E02,E09 |
| C12 | Vectors |ownedsourceimmutable |globalIDupsert |INCOMPATIBLE |ownercanchange |integrityregression |E05 |
| C13 | Embeddings |Gemini768 |BGE1024identity |INCOMPATIBLE |vectorspace |invalidreuse |E27 |
| C14 | Chunker |stablechunk/hash |sameblob |IDENTICAL |productbuilderdifferent |samealgorithm≠samecorpus |E32–E33 |
| C15 | Stock |flag+legacyzero |nullable/reservedNULL0 |INCOMPATIBLE |certainty |falsefactualcertainty |E03,E05,E07 |
| C16 | Publication |DRAFTimport |ACTIVEreads |PARTIALLY_COMPATIBLE |availabilitygap |import≠answerability |E17,E05 |
| C17 | Storefacts |Merchantfields |KBonly |PARTIALLY_COMPATIBLE |norepresentation |savedfactsunreachable |E05,E07,E17 |
| C18 | Retrieval |weighted |BM25/RRF/revisioncache |PARTIALLY_COMPATIBLE |score/freshness |differentanswers |E29,E33 |
| C19 | Confidence |intentheuristic |inlineheuristic/QAbinary |INCOMPATIBLE |scoremeaning |thresholdinterpretationwrong |E11,E31 |
| C20 | Validation |IDs/text |decision/guards/actions |MISSING_IN_MULTI_TENANT |safetyconsumption |malformedobjectsnotrejected |E04,E24 |
| C21 | Handover |flag |ticket/state |INCOMPATIBLE |PownedJobAI_ACTIVE |notificationblocked |E19,E25 |
| C22 | LINE |perchannelverified |globalenv |INCOMPATIBLE |routing/proofs |multiOAregression |E19,E22,E39 |
| C23 | Delivery |reservebefore |Messageafterprovider |INCOMPATIBLE |crash/dedup |uncertainty/replaydrift |E19,E22 |
| C24 | History |nestedlast12 |last12/QA8 |PARTIALLY_COMPATIBLE |scope/clarify |reference/statechanges |E05,E11–E12 |
| C25 | Diagnostics |allowlistnoOllama |providerollama |INCOMPATIBLE |droppedmetadata |incompletetrace |E19,E11 |
| C26 | Tokens |strong/no fallback |devfallback |PARTIALLY_COMPATIBLE |defaults |unsafeconfigassumption |E39 |
| C27 | Grants |restricted/incompletefile |revision/safetyneeds |UNVERIFIED runtime |coverageabsent |DBoperationsmayfail |E39,E25,E09 |
| C28 | Runtime |Node22/platformdeps |Node20/SDK/Zod/parser |PARTIALLY_COMPATIBLE |lock/runtimeunion |buildnotproven |E35–E36 |
| C29 | Cloud |Gemini/stub |localdefault+cloudpaths |PARTIALLY_COMPATIBLE |notlocalexclusive |futureofflinerequirementunmet |E26–E27,E40 |
| C30 | Tests |platform/policy/deadline |QA/SQL/binding |PARTIALLY_COMPATIBLE |cross-systemmissing |noregressionproof |E42 |
| C31 | Health |configreadiness/static |static |PARTIALLY_COMPATIBLE |noE2Eprobe |healthy≠answerready |E10,E21,E35 |
| C32 | MCP |customRPC-like |SDKstreamableHTTP |PARTIALLY_COMPATIBLE |tools/auth/transport |customclientcompatunproven |E10,E11,E14,E36 |

## 19. Compatibility Blockers

| Priority / blocker | Verified mismatch | Further investigation | Evidence |
|---|---|---|---|
| CRITICAL B01 Policyboundary |profile/flagsstripped; callbacksไม่รู้8caps |authority/policypropagationครอบคลุมSQL/snapshot/selector/renderer |C05,E12,E18 |
| CRITICAL B02 QAprerequisites |query/version/snapshot/revisionmissing |API/module/Prismaclient/trigger/grants/failurecontract |C06–C10 |
| CRITICAL B03 Safety/delivery |transitionก่อนPreservation |decision/onenotification/pause/duplicate/crashsemantics |C20–C23 |
| CRITICAL B04 Integrity |globalLINE/vectorreassignment/weakFKs |preservechannel/credential/sourceownershipguarantees |C11–C12,C22 |
| HIGH B05 Deadlines |20svs60s/nooverallcancel |refresh/repair/SQL/audit/LINEbudgetcontract |C04,§16 |
| HIGH B06 Facts |unknown/zero/nullcurrency/aggregates |canonicalfact/entity/completenesssemantics |C15,§12 |
| HIGH B07 Settings |mostpreferencesignored |planner/selector/renderer/gates/fallback/thresholdmeaning |§10,C19 |
| HIGH B08 Index |vectorspace/identity/freshnessdifferent |indexlifecycle; ไม่reuseincompatibleembeddings |C13–C18 |
| MEDIUM B09 Runtime |deps/startup/grantsdifferent |combinedresolution/leastprivilege/connectivity |C26–C28 |
| MEDIUM B10 Observability |Ollamadropped/QAtracesdifferent |decision/source/deliverymetadata contract |C19,C24–C25 |
| MEDIUM B11 Verification |runtimeunexecuted |controlledcross-systemvalidationหลังได้รับscopeที่อนุญาต |C30–C31 |

Blockersเป็นข้อจำกัดdirectintegration ไม่ได้ขวางการทำPart3 จุดadaptationที่ระบุได้คือ request/runtime-schema boundary, policy-aware backend reads, revision/index loader, fact normalization, responsevalidator/safetytransaction, LINEreservation, deadlinepropagation, diagnosticsmapper และ dependency/config composition ยังไม่เลือกadapter/rewrite/copystrategyหรือimplement

## 20. Open Questions for Part 4

| Priority | Question | Why / affected components | Evidence | Information still required |
|---|---|---|---|---|
| CRITICAL | ใครเป็นauthorityของtenant+capabilitypolicyทุกcallback? |ป้องกันcaller-selectedtenant/disabledfacts; API/AI/SQL/cache |E04–E06,E12,E18 |authorization/policyversion/revocationcontract |
| CRITICAL | epoch/revision/handovernotificationสัมพันธ์กันอย่างไร? |PsendblockedหลังMtransition; LINE/safety/DB |E19,E21,E25 |stateinvariants/notify/resume/reconciliationrequirements |
| CRITICAL | revision/API/grantsใดจำเป็นบนPdatabase? |QAขาดdependency |E02,E05–E09,E39 |approvedDBownership/appliedstate/exactgrantsในisolatedenv |
| CRITICAL | vectorwrites/optionalrelationsต้องรักษาintegrityระดับใด? |Mupsertเปลี่ยนowner; log/handoverFKไม่tenantcomposite |E02,E05,E09 |permittedserviceauthority/legacydataquality |
| HIGH | NULLstock/reserved/currencyมีdomainmeaningอะไร? |SQLอาจassertfalsecertainty; exporter/query/renderer |E03,E05,E07,E34 |explicitfactsemantics/หลายvariant/currency |
| HIGH | ทุกPsettingต้องมีobservableeffectใดในQA? |plannerinputไม่เท่ากับenforcement |§10,E12,E18 |acceptancecriteriaรวมgeneral_knowledge/emoji/pronoun |
| HIGH | totaldeadlineควรรวมอะไรและcancelอย่างไร? |per-callเกินPbudget |§16,E04,E12,E28 |latency/failurecontract/actualhardware/corpusconstraints |
| HIGH | revision/snapshotต้องconsistentระดับใด? |version/dataคนละoperation |E05M:74–98,E12M:58–81 |freshness/concurrentwrite/deletionrequirements |
| HIGH | correctnessเกินbindingจะวัดอย่างไร? |wrongentity/incompletecompound/aggregateเป็นไปได้ |E07–E08,E12,E34,E41 |representativetenantgoldfacts/questions |
| HIGH | full-localfutureตัดcloudsurfaceถึงไหน? |bothยังcloudcapable |E26–E27,E35–E36,E40 |supportedruntime/provider/offlineboundary |
| MEDIUM | publication/storefactrepresentationอยู่scopeใด? |DRAFT/readiness≠answerability |E05,E17,E38 |Phase2requirementswithoutcommerceexpansion |
| MEDIUM | confidence/clarify/guards/diagnosticsควรหมายถึงอะไร? |binaryvsheuristic/dropmetadata |E03,E11,E19,E24,E31 |consumers/retention/privacy/tracecontract |
| MEDIUM | runtime/dependency/modelconnectivityvalidateอย่างไร? |combinedbuild/grantsunverified |E35–E36,E39 |controlledenvironmentconstraints |
| MEDIUM | cross-systemtestsใดเป็นacceptancegate? |branchtestsไม่coverintegration |E42,§17 |regressioninvariants/isolatedfixtures/authorizedexecution |
| LOW | stale sharedconfig/docs/typesจะจัดเมื่อใด? |ไม่ใช่runtimeauthority |E40–E41,§3 |documentationownership/consumerinventory |

รายการนี้เตรียมคำถามเท่านั้น ไม่มีfullImpactAnalysis/finalTargetArchitecture/integrationstrategyที่ตัดสินแล้ว

## 21. Source Evidence Register

ทุก entry P/M ผูก branch และ **exact full commit hashes ใน §3** เท่านั้น Line numbersนับจากoriginalGitblobs ไม่ใช้devfiles/archivedimplementationแทน source ช่วงfullfileใช้กับmodule/schema/configและsymbolsที่ระบุ; inlinefindingให้subrangeเพิ่มเติม

| ID | Path | P range | M range | Symbols / scope |
|---|---|---|---|---|
| E01 | Git original trees / module & route inventories | commit P | commit M | path/blob comparison; merge-base/ref verification (§3–4) |
| E02 | `apps/api/prisma/schema.prisma` | L1–742 | L1–620 | models/enums/fields/relations/constraints |
| E03 | `apps/api/src/modules/ai-integration/ai-contract.types.ts` | L1–218 | L1–221 | AiChatRequest, AiChatResponse, ProductVariantForAi, MerchantSettingsForAi, AiContextForRequest |
| E03 | `apps/ai-service/src/types/ai-contract.types.ts` | L1–317 | L1–306 | AiChatRequest, AiChatResponse, ProductVariantForAi, MerchantSettingsForAi, AiContextForRequest |
| E04 | `apps/api/src/modules/ai-integration/ai-integration.service.ts` | L1–131 | L1–127 | AiIntegrationService.chat/withMerchantContext; AiIntegrationModule |
| E04 | `apps/api/src/modules/ai-integration/ai-integration.module.ts` | L1–10 | L1–11 | AiIntegrationService.chat/withMerchantContext; AiIntegrationModule |
| E05 | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | L1–380 | L1–390 | InternalAiService.exportProducts/exportKnowledgeBase/exportVectorDocuments/syncVectorDocuments/exportConversationHistory/exportMerchantSettings/exportKnowledgeVersion/exportKnowledgeSnapshot; InternalAiModule |
| E05 | `apps/api/src/modules/internal-ai/internal-ai.module.ts` | L1–14 | L1–13 | InternalAiService.exportProducts/exportKnowledgeBase/exportVectorDocuments/syncVectorDocuments/exportConversationHistory/exportMerchantSettings/exportKnowledgeVersion/exportKnowledgeSnapshot; InternalAiModule |
| E06 | `apps/api/src/modules/internal-ai/internal-ai.controller.ts` | L1–63 | L1–111 | InternalAiController routes; VectorDocumentSyncDto; ReadonlyQueryDto |
| E06 | `apps/api/src/modules/internal-ai/vector-sync.dto.ts` | L1–19 | — | InternalAiController routes; VectorDocumentSyncDto; ReadonlyQueryDto |
| E06 | `apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts` | — | L1–11 | InternalAiController routes; VectorDocumentSyncDto; ReadonlyQueryDto |
| E07 | `apps/api/src/modules/internal-ai/readonly-query.service.ts` | — | L1–81 | ReadonlyQueryService.query/scopedRelations/assertMerchantId/jsonValue |
| E08 | `apps/api/src/modules/internal-ai/readonly-query.compiler.ts` | — | L1–177 | compileReadonlyQuery/aggregateOutputName/boundedInteger/catalogColumns |
| E09 | `apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql` | L1–756 | L1–756 | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20260923000000_google_oauth/migration.sql` | L1–25 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20260929000000_line_login/migration.sql` | L1–13 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261002000000_store_information_catalog_import/migration.sql` | L1–40 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261003010000_line_credential_states/migration.sql` | L1–5 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261003020000_line_credential_columns/migration.sql` | L1–7 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql` | L1–32 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql` | L1–69 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261006000000_merchant_ai_context_settings/migration.sql` | L1–39 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql` | L1–13 | — | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/migration_lock.toml` | L1–3 | L1–3 | DDL / constraints / revision function+triggers |
| E09 | `apps/api/prisma/migrations/20261003133000_static_knowledge_revision/migration.sql` | — | L1–80 | DDL / constraints / revision function+triggers |
| E10 | `apps/ai-service/src/index.ts` | L1–947 | L1–51 | P buildAiChatResponse/validateChatRequest/routes; M createApp/authorized/loadEnvFile |
| E10 | `apps/ai-service/src/app.ts` | — | L1–84 | P buildAiChatResponse/validateChatRequest/routes; M createApp/authorized/loadEnvFile |
| E11 | `apps/ai-service/src/modules/chat-pipeline.ts` | — | L1–154 | ChatPipeline.chat |
| E12 | `apps/ai-service/src/modules/qa/engine.ts` | — | L1–237 | QaEngine.prepare/retrieveOnly/answer; planner/selector instructions |
| E13 | `apps/ai-service/src/modules/qa/backend.ts` | — | L1–27 | KnowledgeBackend/HttpKnowledgeBackend.request/version/snapshot/query |
| E14 | `apps/ai-service/src/modules/mcp/schemas.ts` | — | L1–103 | chatSchema/contextSchema/settingsSchema/assertMerchantContext; createMcpServer/handleMcpRequest/McpToolRegistry/readResource |
| E14 | `apps/ai-service/src/modules/mcp/server.ts` | — | L1–49 | chatSchema/contextSchema/settingsSchema/assertMerchantContext; createMcpServer/handleMcpRequest/McpToolRegistry/readResource |
| E14 | `apps/ai-service/src/modules/mcp/tools.ts` | — | L1–92 | chatSchema/contextSchema/settingsSchema/assertMerchantContext; createMcpServer/handleMcpRequest/McpToolRegistry/readResource |
| E14 | `apps/ai-service/src/modules/mcp/resources.ts` | — | L1–45 | chatSchema/contextSchema/settingsSchema/assertMerchantContext; createMcpServer/handleMcpRequest/McpToolRegistry/readResource |
| E15 | `apps/api/src/auth/auth-session.service.ts` | L1–51 | — | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E15 | `apps/api/src/auth/auth.controller.ts` | L1–102 | L1–32 | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E15 | `apps/api/src/auth/auth.service.ts` | — | L1–53 | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E15 | `apps/api/src/auth/google-auth.service.ts` | L1–99 | — | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E15 | `apps/api/src/auth/line-auth.service.ts` | L1–117 | — | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E15 | `apps/api/src/auth/auth-http.ts` | L1–31 | — | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E16 | `apps/api/src/modules/merchants.module.ts` | L1–128 | L1–7 | MerchantsService/Controller/CreateMerchantDto; StoreInformationService.authorize/saveFaqs |
| E16 | `apps/api/src/modules/store-information/store-information.service.ts` | L1–83 | — | MerchantsService/Controller/CreateMerchantDto; StoreInformationService.authorize/saveFaqs |
| E17 | `apps/api/src/modules/onboarding/onboarding.service.ts` | L1–42 | — | OnboardingService; StoreInformationController/DTO; CatalogImportsService/parser |
| E17 | `apps/api/src/modules/onboarding/onboarding.controller.ts` | L1–42 | — | OnboardingService; StoreInformationController/DTO; CatalogImportsService/parser |
| E17 | `apps/api/src/modules/catalog-imports/catalog-imports.service.ts` | L1–205 | — | OnboardingService; StoreInformationController/DTO; CatalogImportsService/parser |
| E17 | `apps/api/src/modules/catalog-imports/catalog-parser.ts` | L1–155 | — | OnboardingService; StoreInformationController/DTO; CatalogImportsService/parser |
| E17 | `apps/api/src/modules/store-information/store-information.controller.ts` | L1–21 | — | OnboardingService; StoreInformationController/DTO; CatalogImportsService/parser |
| E17 | `apps/api/src/modules/store-information/store-information.dto.ts` | L1–30 | — | OnboardingService; StoreInformationController/DTO; CatalogImportsService/parser |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts` | L1–34 | — | MerchantAiSettings/defaults/DTO/service/guard; AiPolicyResolver.resolve; AI context controls; merchant behavior/fallback/output policy |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts` | L1–31 | — | MerchantAiSettings/defaults/DTO/service/guard; AiPolicyResolver.resolve; AI context controls; merchant behavior/fallback/output policy |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts` | L1–96 | — | MerchantAiSettings/defaults/DTO/service/guard; AiPolicyResolver.resolve; AI context controls; merchant behavior/fallback/output policy |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts` | L1–30 | — | MerchantAiSettings/defaults/DTO/service/guard; AiPolicyResolver.resolve; AI context controls; merchant behavior/fallback/output policy |
| E18 | `apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts` | L1–24 | — | MerchantAiSettings/defaults/DTO/service/guard; AiPolicyResolver.resolve; AI context controls; merchant behavior/fallback/output policy |
| E18 | `apps/web/components/onboarding/ai-context-sections.tsx` | L1–170 | — | MerchantAiSettings/defaults/DTO/service/guard; AiPolicyResolver.resolve; AI context controls; merchant behavior/fallback/output policy |
| E18 | `apps/ai-service/src/modules/merchant-policy/index.ts` | L1–40 | — | MerchantAiSettings/defaults/DTO/service/guard; AiPolicyResolver.resolve; AI context controls; merchant behavior/fallback/output policy |
| E19 | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | L1–268 | L1–783 | LineWebhooksService.receive/ingest/ownedJob/respond/generationMetadata; LineChannelRuntimeService; MerchantLineService; LineProviderAdapter |
| E19 | `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts` | L1–81 | — | LineWebhooksService.receive/ingest/ownedJob/respond/generationMetadata; LineChannelRuntimeService; MerchantLineService; LineProviderAdapter |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.service.ts` | L1–200 | — | LineWebhooksService.receive/ingest/ownedJob/respond/generationMetadata; LineChannelRuntimeService; MerchantLineService; LineProviderAdapter |
| E19 | `apps/api/src/modules/merchant-line/line-provider.adapter.ts` | L1–80 | — | LineWebhooksService.receive/ingest/ownedJob/respond/generationMetadata; LineChannelRuntimeService; MerchantLineService; LineProviderAdapter |
| E20 | `apps/web/app/dashboard/layout.tsx` | L1–25 | L1–26 | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/app/dashboard/page.tsx` | L1–5 | L1–110 | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/app/dashboard/settings/page.tsx` | L1–28 | L1–32 | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/next.config.mjs` | L1–19 | L1–6 | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | L1–56 | — | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/lib/ai-context-settings.ts` | L1–43 | — | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | L1–67 | — | MerchantActivationService; activeAiEpoch/evaluateReadiness/activation guards |
| E21 | `apps/api/src/modules/merchant-activation/activation-readiness.ts` | L1–52 | — | MerchantActivationService; activeAiEpoch/evaluateReadiness/activation guards |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | L1–23 | — | MerchantActivationService; activeAiEpoch/evaluateReadiness/activation guards |
| E22 | `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts` | L1–50 | L1–40 | LineWebhooksController; LineSignatureService; M LineWebhooksService.resolveLineChannelContext/processEvent/respondWithAi/replyToLine/persistAiMessage/buildRawPayload/buildMessageMetadata |
| E22 | `apps/api/src/modules/line-webhooks/line-signature.service.ts` | L1–22 | L1–41 | LineWebhooksController; LineSignatureService; M LineWebhooksService.resolveLineChannelContext/processEvent/respondWithAi/replyToLine/persistAiMessage/buildRawPayload/buildMessageMetadata |
| E22 | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | L1–268 | L1–783 | LineWebhooksController; LineSignatureService; M LineWebhooksService.resolveLineChannelContext/processEvent/respondWithAi/replyToLine/persistAiMessage/buildRawPayload/buildMessageMetadata |
| E23 | `apps/api/src/modules/conversations/conversations.service.ts` | L1–76 | L1–68 | ConversationsService.getLatestMessages/controller; fetchJson/getLatestMessages/useLatestMessages |
| E23 | `apps/api/src/modules/conversations/conversations.controller.ts` | L1–38 | L1–22 | ConversationsService.getLatestMessages/controller; fetchJson/getLatestMessages/useLatestMessages |
| E23 | `apps/web/lib/api.ts` | L1–35 | L1–30 | ConversationsService.getLatestMessages/controller; fetchJson/getLatestMessages/useLatestMessages |
| E23 | `apps/web/hooks/useLatestMessages.ts` | L1–42 | L1–23 | ConversationsService.getLatestMessages/controller; fetchJson/getLatestMessages/useLatestMessages |
| E24 | `apps/api/src/modules/ai-integration/ai-response.validator.ts` | — | L1–39 | assertAiChatResponse |
| E25 | `apps/api/src/modules/ai-integration/ai-safety.service.ts` | — | L1–81 | AiSafetyService.isAiActive/record |
| E26 | `apps/ai-service/src/modules/llm/index.ts` | L1–65 | L1–72 | LlmReplyService.resolveProvider/generateReply; GeminiClient; OllamaClient.generateJson; OpenAiClientStub; PromptManager |
| E26 | `apps/ai-service/src/modules/llm/gemini-client.ts` | L1–164 | L1–184 | LlmReplyService.resolveProvider/generateReply; GeminiClient; OllamaClient.generateJson; OpenAiClientStub; PromptManager |
| E26 | `apps/ai-service/src/modules/llm/ollama-client.ts` | — | L1–22 | LlmReplyService.resolveProvider/generateReply; GeminiClient; OllamaClient.generateJson; OpenAiClientStub; PromptManager |
| E26 | `apps/ai-service/src/modules/llm/llm.types.ts` | L1–35 | L1–28 | LlmReplyService.resolveProvider/generateReply; GeminiClient; OllamaClient.generateJson; OpenAiClientStub; PromptManager |
| E26 | `apps/ai-service/src/modules/openai-client/index.ts` | L1–9 | — | LlmReplyService.resolveProvider/generateReply; GeminiClient; OllamaClient.generateJson; OpenAiClientStub; PromptManager |
| E26 | `apps/ai-service/src/modules/prompt-manager/index.ts` | L1–30 | L1–28 | LlmReplyService.resolveProvider/generateReply; GeminiClient; OllamaClient.generateJson; OpenAiClientStub; PromptManager |
| E27 | `apps/ai-service/src/modules/embeddings/index.ts` | L1–323 | L1–128 | EmbeddingsService.enrichDocuments/hasCurrentEmbedding/requestEmbedding/getIdentity/normalizeVector |
| E28 | `apps/ai-service/src/request-budget.ts` | L1–56 | — | RequestBudget/operationControl |
| E29 | `apps/ai-service/src/modules/retrieval/index.ts` | — | L1–114 | retrieveDocuments/reciprocalRankFusion/corpusIndex; Bm25Index/tokenize; KnowledgeIndex |
| E29 | `apps/ai-service/src/modules/retrieval/bm25.ts` | — | L1–56 | retrieveDocuments/reciprocalRankFusion/corpusIndex; Bm25Index/tokenize; KnowledgeIndex |
| E29 | `apps/ai-service/src/modules/retrieval/knowledge-index.ts` | — | L1–42 | retrieveDocuments/reciprocalRankFusion/corpusIndex; Bm25Index/tokenize; KnowledgeIndex |
| E30 | `apps/ai-service/src/modules/guardrails/index.ts` | L1–9 | L1–131 | GuardrailService.evaluate/evaluateContext/evaluateOutput/safeHandoverReply |
| E31 | `apps/ai-service/src/modules/confidence/index.ts` | — | L1–69 | ConfidenceService.evaluate/resolveHandoverThreshold |
| E32 | `apps/ai-service/src/modules/rag/document-chunker.ts` | L1–211 | L1–211 | chunkKnowledgeDocuments/deterministicUuid/sha256; IntentClassifier; MemoryService; ContextBuilder; EvaluationService |
| E32 | `apps/ai-service/src/modules/intent-classifier/index.ts` | L1–90 | L1–90 | chunkKnowledgeDocuments/deterministicUuid/sha256; IntentClassifier; MemoryService; ContextBuilder; EvaluationService |
| E32 | `apps/ai-service/src/modules/memory/index.ts` | L1–5 | L1–5 | chunkKnowledgeDocuments/deterministicUuid/sha256; IntentClassifier; MemoryService; ContextBuilder; EvaluationService |
| E32 | `apps/ai-service/src/modules/context-builder/index.ts` | L1–19 | L1–19 | chunkKnowledgeDocuments/deterministicUuid/sha256; IntentClassifier; MemoryService; ContextBuilder; EvaluationService |
| E32 | `apps/ai-service/src/modules/evaluation/index.ts` | L1–11 | L1–12 | chunkKnowledgeDocuments/deterministicUuid/sha256; IntentClassifier; MemoryService; ContextBuilder; EvaluationService |
| E33 | `apps/ai-service/src/modules/rag/index.ts` | L1–255 | L1–29 | RagService; buildProductKnowledgeDocument/buildKnowledgeBaseDocuments; buildVectorDocumentsFromContext; VectorStoreClient.syncDocuments |
| E33 | `apps/ai-service/src/modules/rag/vector-document.builder.ts` | L1–103 | L1–94 | RagService; buildProductKnowledgeDocument/buildKnowledgeBaseDocuments; buildVectorDocumentsFromContext; VectorStoreClient.syncDocuments |
| E33 | `apps/ai-service/src/modules/mcp/context.ts` | — | L1–69 | RagService; buildProductKnowledgeDocument/buildKnowledgeBaseDocuments; buildVectorDocumentsFromContext; VectorStoreClient.syncDocuments |
| E33 | `apps/ai-service/src/modules/vector-store/index.ts` | L1–76 | L1–70 | RagService; buildProductKnowledgeDocument/buildKnowledgeBaseDocuments; buildVectorDocumentsFromContext; VectorStoreClient.syncDocuments |
| E34 | `apps/ai-service/src/modules/qa/grounding.ts` | — | L1–21 | bindClaims/renderCatalogRow/renderCustomerRow/renderCustomerAnswer/permitsNameSearchFallback; MockAiReplyService/trusted catalog |
| E34 | `apps/ai-service/src/modules/qa/customer-renderer.ts` | — | L1–90 | bindClaims/renderCatalogRow/renderCustomerRow/renderCustomerAnswer/permitsNameSearchFallback; MockAiReplyService/trusted catalog |
| E34 | `apps/ai-service/src/modules/qa/fallback.ts` | — | L1–22 | bindClaims/renderCatalogRow/renderCustomerRow/renderCustomerAnswer/permitsNameSearchFallback; MockAiReplyService/trusted catalog |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/index.ts` | L1–170 | L1–164 | bindClaims/renderCatalogRow/renderCustomerRow/renderCustomerAnswer/permitsNameSearchFallback; MockAiReplyService/trusted catalog |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts` | L1–77 | — | bindClaims/renderCatalogRow/renderCustomerRow/renderCustomerAnswer/permitsNameSearchFallback; MockAiReplyService/trusted catalog |
| E35 | `Dockerfile` | L1–52 | L1–50 | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E35 | `docker-compose.yml` | L1–170 | L1–173 | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E35 | `.env.example` | L1–46 | L1–38 | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E35 | `docs/deployment/runtime.env.example` | L1–44 | — | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E35 | `scripts/setup-local-models.ps1` | — | L1–24 | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E35 | `scripts/line-webhook-gateway.cjs` | L1–34 | — | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E36 | `package.json` | L1–23 | L1–23 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E36 | `apps/web/package.json` | L1–39 | L1–31 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E36 | `apps/api/package.json` | L1–64 | L1–39 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E36 | `apps/ai-service/package.json` | L1–22 | L1–26 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E36 | `pnpm-lock.yaml` | L1–4208 | L1–3770 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E36 | `tsconfig.base.json` | L1–11 | L1–11 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E36 | `pnpm-workspace.yaml` | L1–3 | L1–3 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E37 | `apps/api/src/main.ts` | L1–39 | L1–38 | bootstrap/ValidationPipe/AppModule registrations |
| E37 | `apps/api/src/app.module.ts` | L1–90 | L1–75 | bootstrap/ValidationPipe/AppModule registrations |
| E38 | `apps/api/src/common/placeholders/placeholder-resource.factory.ts` | L1–132 | L1–126 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/common/placeholders/scaffold-policy.ts` | L1–15 | — | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/modules/ai-settings.module.ts` | L1–9 | L1–7 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/modules/products.module.ts` | L1–7 | L1–7 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/products/page.tsx` | L1–28 | L1–28 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/faq/page.tsx` | L1–28 | L1–28 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/handover/page.tsx` | L1–23 | L1–23 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/conversations/page.tsx` | L1–27 | L1–27 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E39 | `apps/api/src/auth/internal-service.guard.ts` | L1–11 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/src/auth/service-token.ts` | L1–18 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/src/auth/service-token-policy.ts` | L1–18 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/ai-service/src/service-auth.ts` | L1–31 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/ai-service/src/service-token-policy.ts` | L1–18 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/src/security/credential-cipher.service.ts` | L1–68 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/src/prisma/prisma.service.ts` | L1–21 | L1–9 | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/src/prisma/runtime-role.ts` | L1–5 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/prisma/provisioning/api-runtime-grants.sql` | L1–18 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/scripts/test-activation-db.cjs` | L1–49 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E40 | `packages/shared/src/index.ts` | L1–193 | L1–189 | shared domain enums/interfaces/envKeys/envExample |
| E40 | `packages/config/src/index.ts` | L1–87 | L1–66 | shared domain enums/interfaces/envKeys/envExample |
| E41 | `outputs/qa-validation-final-20261005/metadata.json` | — | L1–102 | historical metadata/code manifest/validation report (HISTORICAL EVIDENCE) |
| E41 | `outputs/qa-validation-final-20261005/code-manifest.json` | — | L1–350 | historical metadata/code manifest/validation report (HISTORICAL EVIDENCE) |
| E41 | `docs/experiments/qa-validation-final-20261005.md` | — | L1–282 | historical metadata/code manifest/validation report (HISTORICAL EVIDENCE) |
| E42 | `apps/api/scripts/readonly-query.test.cjs` | — | L1–220 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/api/scripts/ai-safety.test.cjs` | — | L1–141 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/api/scripts/qa-api-integration.cjs` | — | L1–346 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/scripts/qa-engine.test.cjs` | — | L1–565 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/scripts/safety.test.cjs` | — | L1–257 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/scripts/retrieval.test.cjs` | — | L1–113 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/scripts/customer-renderer.test.cjs` | — | L1–120 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/src/experiments/qa/dataset.ts` | — | L1–86 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/src/experiments/qa/run.ts` | — | L1–269 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/src/experiments/qa/load.ts` | — | L1–197 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/scripts/merchant-policy.test.cjs` | L1–48 | — | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/api/tests/merchant-activation-db.test.cjs` | L1–116 | — | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/api/tests/tenant-security.test.cjs` | L1–123 | — | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/api/tests/deadline-pipeline.test.cjs` | L1–98 | — | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |

E01 ใช้ path→blobID จาก git ls-tree และ endpoint diff; absenceยืนยันtree/registration E09 ครบmigrationinventory§8.3 E42 test inventoryจากoriginaltreesและdeclarations ไม่ใช่execution Historicalmanifestไม่ใช่implementationauthority

## 22. Final Read-only Verification

ตรวจหลังสร้างเนื้อหาและ Source Evidence Register แล้ว ผลดังนี้:

| Check | Result |
|---|---|
| Current branch | `dev` ตรง baseline |
| HEAD | `8e7a82eae0c9605663dcd97252e715fb7b19459b` ตรง baseline |
| Local heads / remote-tracking refs | ทุกแถวใน §3 คงเดิม; สอง feature refs ยังตรง pinned hashes; ไม่มี fetch |
| Tracked working-tree diff | ว่าง (`git diff --name-status`) |
| Git index / staged diff | ว่าง (`git diff --cached --name-status`) |
| Pre-existing Part 1 | ยังเป็น untracked; SHA-256 `DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE` ไม่เปลี่ยน |
| Pre-existing Part 2 | ยังเป็น untracked; SHA-256 `B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160` ไม่เปลี่ยน |
| New file from this task | `docs/rebuild-study/03_COMPATIBILITY_ANALYSIS.md` เพียงไฟล์เดียว |
| Documentation structure | ครบ 22 หัวข้อ; Mermaid code fence ปิดครบ; Markdown table column counts สอดคล้องกัน |
| Application/build/test/model/DB execution | ไม่มี; executed tests = 0 |
| Remaining runtime uncertainty | ติดตั้ง/compile/deploy/model quality/performance/applied migrations/grants/provider delivery ยัง UNVERIFIED ตามเนื้อหา |

Final status ที่สังเกตได้:

```text
?? docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md
?? docs/rebuild-study/02_MCP_SOURCE_ANALYSIS.md
?? docs/rebuild-study/03_COMPATIBILITY_ANALYSIS.md
```

สองบรรทัดแรกมีอยู่ก่อนงาน ไม่ได้สร้างใหม่ใน Part 3 ไม่มี application source, schema, migration, AGENTS.md หรือรายงานเดิมถูกแก้ ไม่มี commit/push/branch switch/ref/index mutation และไม่มี helper/temp/generated artifacts จบงานที่ Part 3; ยังไม่เริ่ม Part 4 หรือเลือก final integration strategy

