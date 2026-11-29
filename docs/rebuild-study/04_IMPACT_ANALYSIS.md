# Chatto Rebuild — Part 04: Deep Impact Analysis & Minimum-change Assessment

## 1. Executive Summary

**ข้อเสนอให้พิจารณาใน Part 5 คือคง Web Platform และฐานข้อมูลของ Multi-tenant แล้วนำ dependency closure ของ MCP Backend QA มาใช้ โดยปรับเฉพาะรอยต่อที่จำเป็น** ได้แก่ chat contract, request authorization, merchant policy, knowledge callbacks, factual semantics, deadline/cancellation และ decision/delivery transaction ไม่เสนอ blind merge หรือแทน backend ทั้งชุด [RECOMMENDATION; C01–C32, B01–B11; E02–E14,E18–E25]

Minimum impact ในรายงานนี้หมายถึงรักษาพฤติกรรมที่มีคุณค่าและลดขอบเขต regression โดยไม่แลก tenant isolation หรือความถูกต้องของคำตอบกับจำนวนบรรทัดที่แก้น้อยลง การจัด KEEP/REUSE/ADAPT/REPLACE/REMOVE/ADD/DEFER/UNDECIDED เป็นคำแนะนำสำหรับงานในอนาคต ไม่มีการดำเนินการตามคำแนะนำใดในครั้งนี้

| ผลวิเคราะห์หลัก | Candidate ที่ควรพิจารณา | เงื่อนไข / ความไม่แน่นอน |
|---|---|---|
| UI, OAuth, session, membership, onboarding, import, LINE setup และ latest feed ไม่ต้องย้ายตาม AI | KEEP P platform; ไม่พบความจำเป็นต้องแก้ frontend สำหรับการเปลี่ยน engine เพียงอย่างเดียว | ถ้าเปลี่ยนความหมาย fallback หรือเพิ่ม model readiness ใน UI ต้องขอการตัดสินใจแยก ไม่แอบลด settings |
| Local QA มี algorithm core ที่ใช้ซ้ำได้ | REUSE BM25/Thai tokenization/RRF/chunker/compiler/grounding; ADAPT runtime envelope ของ QaEngine | ไม่เปลี่ยน ranking weights, planner หรือ selector โดยไม่มี compatibility requirement และ evidence |
| การย้าย AI app อย่างเดียวไม่พอ | เพิ่ม version/snapshot/query APIs ใน P และ reuse M SQL/revision behavior | ต้องคุม callback authority, policy และ runtime grants ก่อนให้บริการ tenant |
| Strict factual output ไม่ควรถูกแปลงเป็น free-form generation เพื่อให้ทำตาม style | แยก presentation preferences จาก bound factual claims; ห้าม styling แก้เลข/entity/quote | general_knowledge และ prose language/length มี tension ที่เจ้าของโครงการต้องตัดสินใจ |
| M handover transition ขัดกับ P ownedJob | Candidate: decision/ticket/reservation/transition ใน transaction ที่ร่วมกัน พร้อมสิทธิ์ส่ง notification เฉพาะ reservation นั้น | ไม่เปิด HANDOVER_REQUESTED ให้ AI ส่งได้ทั่วไป; ไม่รับรอง exactly-once provider delivery |
| P deadline20s ไม่รองรับ M60s ต่อ call โดยอัตโนมัติ | propagate absolute budget และ cancellation ตลอด call chain; ประเมิน cold preparation แยก | ต้องวัดใน isolated environment ภายหลัง ไม่มี benchmark ใหม่ในรายงาน |
| P/M cloud clients ยังอยู่จริง | เปรียบเทียบ removal ต้นงานกับ controlled stages; candidate คือ staged source replacement โดยปิด cloud inference และไม่ใช้ cloud fallback | สุดท้ายต้องไม่มี cloud AI runtime/config/import; Google OAuth และ LINE Login ต้องคงอยู่ |
| P schema รองรับ physical SQL columns อยู่แล้ว | additive knowledge revision + targeted integrity/grant work; ไม่แทน schema | SQL semantics ของ reserved NULL, count, currency และ completeness ต้องกำหนดก่อน |

ประเด็น CRITICAL ที่ยังไม่ตัดสินคือ policy/callback authorization, handover ordering, in-flight revocation และ database integrity ส่วน HIGH คือ settings parity, unknown facts, embeddings และ execution budget รายงานนี้เสนอ alternatives และ regression gates แต่ยังไม่เลือก final Target Architecture และไม่เริ่ม Part 5

## 2. Inspection Metadata

| รายการ | Baseline / วิธีตรวจ |
|---|---|
| วันที่ / timezone | 28 พฤศจิกายน 2026 / Asia/Bangkok |
| Workspace | `C:\Users\User\Chatto-AI-Commerce-Assistant-1` |
| Branch / HEAD | `dev` / `8e7a82eae0c9605663dcd97252e715fb7b19459b` |
| Tracked working-tree / staged changes | ไม่มี / ไม่มี |
| Existing untracked work | รายงาน 01, 02, 03 ใน `docs/rebuild-study/` เท่านั้น |
| Output conflict check | `04_IMPACT_ANALYSIS.md` ยังไม่มี ก่อนสร้าง |
| Part 1 SHA-256 | `DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE` |
| Part 2 SHA-256 | `B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160` |
| Part 3 SHA-256 | `57760072FD052CB8947AF7641FB3077833A6B07128813FEEA7F9A5D610F49DBE` |
| Index baseline | 389 tracked entries; normalized `ls-files --stage` SHA-256 `5408A8F00CA5F1334EDDCBAF3C9879FCE6D4AD2E3598F13E79C032819A7D9F98`; เก็บ entries เพื่อเทียบซ้ำใน memory |
| References | อ่าน Part 1–3 ครบในบริบทการศึกษาต่อเนื่องนี้ รวม appendices/evidence registers; hashes ยืนยันว่าไม่มีเนื้อหาเปลี่ยนจากที่อ่าน |
| Primary evidence | pinned Git blobs, direct imports/call sites/guards/SQL/schema และ static test definitions; ไม่ใช้ integration branch/archived overlay |
| Execution | ไม่มี install/build/tests/inference/migrations/Docker/external API/production DB หรือ private credential reads |

Git ใช้ per-command safe.directory เพื่ออ่าน workspace ไม่แก้ global config เก็บ baseline refs/index/report hashes ใน memory ไม่มี helper/temp files การสร้างไฟล์ที่อนุญาตมีรายงานนี้ไฟล์เดียว

## 3. Source Baseline Verification

**P** หมายถึง branch `feature/multi-tenant`, exact commit **`d936580c06f7af8ef27fc14da7c57a2edf5a28e7`**; **M** หมายถึง branch `feature/mcp-confidence-guardrail`, exact commit **`604ffb6035f84efd9e74d935d5fab5b7f639c054`** ทุก E-ID และ P/M references ผูก hashes เต็มนี้ตลอดรายงาน

ทั้งสอง commit มีในเครื่องและผ่าน rev-parse commit verification; remote-tracking refs ตรง pinned commits ไม่มี local feature heads ชื่อสอง branch นี้ใน workspace; ไม่ fetch จึงไม่รับรอง server-side remote head ปัจจุบัน Common merge-base คือ `8759b6f543aaf9432385364cbd5787a47c857f5e` แต่ไม่ใช้แทน endpoints

| Local / remote-tracking ref | Object ID |
|---|---|
| refs/heads/dev | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/HEAD | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/dev | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/feature/ai-integration | 8759b6f543aaf9432385364cbd5787a47c857f5e |
| refs/remotes/origin/feature/line-integration | 429aa8095561e68067b793da151fc280f216a64e |
| refs/remotes/origin/feature/mcp-confidence-guardrail | 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| refs/remotes/origin/feature/multi-tenant | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 |
| refs/remotes/origin/feture/Authen-google | ef80db2574b531ec2bc7aacb425b94f651ac36af |
| refs/remotes/origin/main | 386eeed2dcaccffddd07973b9a53fba5ddf69dfc |

Baseline รวม refs/codex อีก 3 refs ที่ client มีอยู่ บันทึก full names/object IDs ใน §24 และเทียบหลังงานด้วย ไม่แก้ ref ใดด้วยคำสั่ง Git

### Verification และ clarification ของรายงานก่อนหน้า

| Finding | ตรวจซ้ำ / ข้อควรแยก | Impact |
|---|---|---|
| P30/M26/shared25/identical14/different11 | ยืนยันจาก normalized declarations ของ schema blobs; 14 เป็น model declarations ไม่ใช่ทั้ง schema เหมือน | คง P schema; เพิ่ม M revision ตามความจำเป็น (E02) |
| 32 findings / 11 blockers | ยืนยัน C01–C32 และ B01–B11; CRITICAL4/HIGH4/MEDIUM3 | มี mapping ครบใน §19 |
| Handover conflict | M record เปลี่ยน HANDOVER_REQUESTED ก่อน return; P ownedJob requires AI_ACTIVE ทั้ง reserve/send | verified conflict; ต้องปรับ transaction boundary (E19P:139–148,218–244/E25M:60–72) |
| Deadline | P20s รวม context; M150s เริ่มหลัง export; Mmodel60s ไม่มี propagated absolute deadline | ไม่ใช่แค่เปลี่ยน env ค่าเดียว (E04,E12–E13,E26,E28) |
| stock_known | flag ถูกตัดไม่ได้พิสูจน์ว่าทุก Manswer ตอบ zero; builder ไม่ใส่ stock; SQL มี reservedNULL→0จริง | ปรับ fact semantics ทั้ง exporter/SQL/renderer ไม่ใช่เพิ่ม field อย่างเดียว (E03,E05,E07,E33) |
| M safety “dedup request/message” | implementation dedup AiActionLog ตาม request_id ใต้ conversation lock; message_id เก็บ audit แต่ไม่มี separate message-ID uniqueness check | ความหมาย exactly-once logical decision ต้องกำหนด key และ writer ร่วม ไม่ถือ DBunique มีแล้ว (E25M:23–48) |
| “No frontend changes” | เป็น candidate จาก direct dependencies ไม่ใช่รับรอง AI output parity | settings/fallback ที่ต่างต้องเปิดเผยเป็น decision; ไม่ลด controls เงียบ ๆ (E18,E20) |
| Historical eval | dirty base และ final noncompiledmanifest22/26ตรง; ไม่ใช่ exact M runtime proof | ไม่ยืม latency/quality ผ่านมาใช้รับรอง integration (E41) |
| Part2 provenance | เคยอ่านใน workspace อีกชื่อและหา Part1ไม่พบ; ปัจจุบันมีครบ | เก็บข้อความเดิม ไม่แก้ย้อนหลัง |

## 4. Impact Analysis Methodology

Evidence labels: **VERIFIED SOURCE FACT** คือ declaration/control flow ที่ตรวจ source; **INFERRED** คือผลต่อระบบเมื่อประกอบส่วนเหล่านั้น; **RECOMMENDATION** คือทางเลือกในอนาคต; **HISTORICAL EVIDENCE** คือผลเก่าที่มี provenance; **UNVERIFIED** คือยังไม่มี runtime evidence คำแนะนำไม่ถือว่า execute แล้ว

Treatment: **KEEP** คง implementation ของฐาน P; **REUSE** นำ M implementation ที่เหมาะสมมาใช้; **ADAPT** ปรับเฉพาะ interface/behavior ที่จำเป็น; **REPLACE** เปลี่ยน implementation ที่ขัด requirement; **REMOVE** candidate ลบจาก future source/runtime เมื่อ dependencies ถูกแทน; **ADD** capability ที่ไม่มี; **DEFER** ไม่จำเป็นกับขอบเขตนี้; **UNDECIDED** ต้องมีหลักฐาน/owner decision

วิธีพิจารณาแต่ละ change: trigger→direct caller/import→data/permission dependency→downstream consumer→failure mode→regression gate ใช้ KEEP/REUSE เป็นฐานก่อนทุกครั้ง แต่ไม่ยอมให้ผ่านหาก policy, ownership, unknown facts หรือ cancellation สูญหาย

Relative ratings LOW/MEDIUM/HIGH/VERY HIGH เป็นลำดับเปรียบเทียบภายใน boundary เดียวกัน ไม่ใช่เวลาทำงานหรือ probability ที่วัดแล้ว Likelihood ของ runtime risks แสดง CONDITIONAL/UNVERIFIED ตามหลักฐาน ไม่ประดิษฐ์เปอร์เซ็นต์ จำนวนไฟล์ใน §19 เป็นจำนวน candidate entries ไม่ใช่ commit diff ที่ยืนยันแล้ว

Preservation invariants: P เป็น authority ของ user/merchant/channel/activation; model ไม่มี DBcredentials/commercewrite tools; disabled facts ไม่ถูกดึงผ่าน callback; bound claims ไม่เปลี่ยนเป็น facts ใหม่หลัง style; one logical decision ไม่เท่ากับ exactly-once networkdelivery; rollback ต้องไม่คืน cloud fallback ในระบบ Full Local

## 5. Platform Preservation Analysis

| Area | Files / responsibilities ที่ควรคง | Minimum impact / dependency | Register / evidence |
|---|---|---|---|
| Routes/layout/UI/UX | P login/merchants/onboarding/dashboard routes, page/layout/css/assets | KEEP; AI HTTP ไม่ถูกเรียกจาก form CRUD เหล่านี้ ไม่ต้องย้าย MmockUI | PT01–PT06,E20 |
| Google Login / LINE Login | auth.controller, google-auth, line-auth, session/http helpers | KEEP; เป็น platform identity ไม่ใช่ cloud LLM | PT07–PT11,E15 |
| Membership/selection | merchants module, store authorization, dashboard selection/cache keys | KEEP; ไม่ให้ AI เลือก tenant แทน session/channel | PT12–PT14,E16,E20 |
| Onboarding/store/FAQ | status/controller/service/storeinformation/DTO | KEEP; savedstorefields ยังไม่ autoKB ไม่เพิ่ม feature ในงาน integration โดยปริยาย | PT15–PT19,E17 |
| Catalog/import | import service/controller/parser/worker; templates | KEEP parsing/resource limits/idempotency; newDRAFT ยัง DRAFT | PT20–PT23,E17 |
| AI settings CRUD | guards/DTO/normalized profile/rulepersistence/UI | KEEP publicbehavior; ADAPT runtime export/policyconsumption | PT24–PT26,BE03–BE05,E18 |
| LINE setup | merchant-line guard/service/controller/provider, credentialcipher | KEEP UUID/proofs/encryption/revision/opt-in; ไม่ใช้ M global LINE | PT27–PT31,E19,E22,E39 |
| Activation/pause | commands/readiness/actor/audit/monotonicactivationepoch | KEEP contract; callback/send ต้อง respect เดิม | PT32–PT34,E21 |
| Inbound/conversation/feed | channel resolution, scoped event hash, inbound persistence, feed auth/tenant filters | KEEP inbound/read APIs; ADAPT decision/reservation ส่วนจำเป็นเท่านั้น | PT35–PT36,BE06,E19,E23 |

ไม่พบ frontend change ที่เป็น prerequisite ของ LocalQA เพียงอย่างเดียว Browser ไม่ควรรู้ backend_retrieval, provider, callback token หรือ SQL schema การเพิ่ม technicalconfiguration ใน productUI จึงไม่จำเป็น การเปลี่ยนความหมาย readiness ให้ probeOllama, การ renamefallbackcontrols หรือเพิ่ม confidencewidget เป็น UNDECIDED แยกจาก engine replacement

Existing mock/scaffold ที่ต้องไม่แอบขยาย: management products/FAQ/conversations/handover pages บางส่วน, businessmetrics/orders widgets, genericCRUD, productpublish UI, persistentCustomerMemory, fullhumanconsole และ resume API ไม่มี commercetransactionimplementation ครบ การรักษาหน้าเดิมไม่เท่ากับรับรองฟังก์ชัน mock กลายเป็น live (C01–C02,C16,C30–C31; E17,E20,E23,E38)

## 6. Gemini and Legacy AI Removal Impact

### 6.1 File-level removal dependency ledger

ทุกแถวเป็น RECOMMENDATION ไม่ได้ลบจริง Required validation ใช้ V01–V15ใน§18 “ก่อน Local”หมายถึงก่อน replacement พร้อม ไม่ใช่การเปิด cloud fallback ระหว่าง migration

| Candidate / branch / source file & symbol | Direct dependency → downstream impact | Break if removed / replacement | Remove before Local? | Tests / risk / register / evidence |
|---|---|---|---|---|
| P+M apps/ai-service/src/modules/llm/gemini-client.ts / GeminiClient,extractGeminiText | façade imports; behavior tests importextractor → generation/tests | compile/test import พัง; replacecaller ด้วย local-onlypath ก่อน | เฉพาะทำ coordinatededit ใน isolatedimplementation; ไม่ลบไฟล์เดี่ยว | V01,V05,V10; HIGH ifuncoordinated; RM01,E26 |
| P+M modules/llm/index.ts / LlmReplyService | index/P or ChatPipeline/M instantiate → response/fallback | ลบ class ทำ entry พัง; replacefactory/dispatch ที่ไม่อ้าง Gemini/OpenAI | ไม่ก่อน caller พร้อม | V01,V05; RM02,E10–E11,E26 |
| P modules/openai-client/index.ts / OpenAiClientStub | Pindeximport/instantiate/healthdebug → compile/metadata | stub ไม่มี actualOpenAIinference; ต้องตัด imports และ debugclaims คู่กัน | coordinated ได้ก่อน model ready ถ้า entry ยังมี deterministicunavailablepath | V01,V05; LOW inference/HIGHcompile; RM03,E10,E26 |
| P modules/embeddings/index.ts / Gemini EmbeddingsService | index enrichment/query → RAG/sync/tests | semantic retrieval/reuse ขาด; REPLACE localEmbeddingsService ก่อน serveQA | ไม่ก่อน replacement หากต้องรักษา semanticAI | V05,V10,V11; RM04/AI03,E27 |
| M modules/embeddings/index.ts / gemini branch+key+timeoutfallback | QaEngine/tools shared service → vectors/cache | ลบทั้ง service ทำ BGE พัง; ADAPT เฉพาะ cloudbranch/vars โดยรักษา BGEidentity/cache | ทำ local-only cleanup ก่อน serve ได้; ต้องคง localbranch | V05,V10,V11; AI03,E27 |
| P src/index.ts / customMCP,buildAiChatResponse | entryimports/prompt/budget/sync → allchat/routes | REMOVE/REPLACEmonolith หลัง local HTTP entry พร้อม; extractreusebudget/auth/policy ไม่สูญหาย | ไม่ลบก่อน runnablelocalentry หรือ explicitunavailableboundary | V01,V05,V12; RM05,E10,E28,E39 |
| P modules/rag/index.ts / weightedretrieval | index/mockfallback/tests → ranking | Mretrieval แทนแต่ behavior ไม่เหมือน; retainregressiongoldforqualitycomparison | หลัง Mpath/parityvalidation; ไม่ keepdualprimary rankers โดยไม่มี usecase | V05,V10; RM06,E33 |
| P modules/rag/vector-document.builder.ts / numericproductchunks | livechunks/contenthash → embeddings/fallback | Mstaticbuilder+liveSQL ต้องพร้อม; otherwiseprice/stockanswerability ขาด | ไม่ก่อน SQL/hydration | V09,V10; RM07/AI07,E33 |
| P modules/vector-store/index.ts / syncDocuments | indexcallback → APIvectorswrites | QA ไม่ syncDB; remove client only หลัง inline/legacycallback ไม่มี caller | conditional หลัง storage/inlinedecision; DBrows ไม่ต้อง drop | V06,V10; RM08,E33 |
| M modules/vector-store/index.ts / syncDocuments | inline ChatPipeline only → syncendpoint | QAcore ไม่ต้องใช้; หาก inline อยู่ต้อง retain หรือ adaptno-writebehavior | UNDECIDED ตาม inline/storage; ไม่ลบเพราะชื่อ legacy อย่างเดียว | V05,V06; RM09,E11,E33 |
| M modules/chat-pipeline.ts / inline block,façade/tools fields | createApp→pipeline.tools→MCP tools; constructor eagerly creates registry/façade | แม้ QAselected ยัง importcloudfaçade; ตัด inline ต้องปรับ app/DI/tools ด้วย | ไม่ removeblock เดี่ยวก่อน entry/SDK decision | V01,V05,V14; AI01,AI02,RM10,E10–E14 |
| P modules/mock-ai-reply/index.ts + trusted-catalog.ts | Pindex/LLMfallback → deterministiccatalogresponses | ห้ามลบทิ้งแล้ว silentlosefallback; Mfixedhandover และ QAcanonical facts เป็นคนละ behavior | conditional หลัง fallbackdecision/tests | V05,V07,V09; RM11–RM12,E18,E34 |
| M modules/mock-ai-reply/index.ts / MockAiReplyService | registry/inline → fallbacktool | ไม่ใช่ dependency ของ QaEngineanswer; REMOVE candidate ถ้าไม่มี inline/MCPtoolcontract ต้องคง | UNDECIDED/DEFERcleanup | V05,V14; RM13,E14,E34 |
| P+M modules/llm/llm.types.ts / provider/input/resulttypes | façade/contracts/tests → build/diagnostics | ADAPT removalliterals/cloudinput โดย retainlocaldiagnostics; อย่า renamepublicfields โดยไร้ versionplan | coordinatedwithcallers | V01,V05,V13; RM14,E26 |
| P+M Dockerfile/docker-compose.yml/.env.example; P runtime.env.example | cloudvars/defaults → selectedprovider/timeouts/startup | ADAPT removeAIcloudvars; ADDOllama/internalconfig; keepOAuth/LINEenv | หลัง replacementconfigurationmapped; nevercloudrollback | V01,V13; IN01–IN04,E35 |
| P+M packages/config/src/index.ts / envKeys/envExample | catalognotglobalruntimeauthority → docs/buildconsumers | ADAPTremovecloudkeys หลัง actualconsumers; preserveGoogle/LINEidentityconfig | conditional; cannotdisablecloudbychangingcatalogalone | V01,V13; IN09,E40 |
| P webhook generationMetadata / providerallowlist | responses→JSONdiagnostics | ADAPT local provider+safe codes; REMOVEcloudspecificpatternlater | beforelocaldeliveryrequired; ไม่ dropdiagnostics ทั้งหมด | V04,V13; BE06,E19 |
| P/M tests & docs exactfiles ใน TS/DCregister | importcloudshapes/prompts/config → suite/build/runbooks | ADAPTportableinvariants, REMOVE CANDIDATEcloud-onlyassertions; keephistoricalreports | หลัง testreplacement ไม่ลบ tenant/groundingtests ตาม provider | V01,V05–V15; TS01–TS14,DC01–DC08,E41–E42 |

Gemini/OpenAI generation ใช้ nativefetch/stub ไม่พบ Gemini/OpenAI SDK เป็น directpackage ที่ต้องถอน; อย่าถอน google-auth-library เพราะชื่อ Google มันใช้ GoogleOAuth ไม่ใช่ AI Keep LINE Login, LINEMessaging และ OAuthHTTP ตาม platformfunctionality Full Local LLM หมายถึง inference/embedding/fallbacklocal ไม่ได้แปลว่า platform ห้าม externalidentity/LINE (E15,E26–E27,E36)

### 6.2 Removal sequence alternatives

| Alternative | Preservation / regressions | Complexity / rollback | Relative assessment |
|---|---|---|---|
| A Remove cloud/obsoleteAI ต้น implementation | ลดช่วงที่ cloudcode อยู่ แต่ต้องแก้ entry/imports/settings/fallback/embedding/diagnostics/tests พร้อมกัน; localcallbacks ยังไม่พร้อมอาจขาด AI ทั้ง flow | HIGH change coupling; rollback source ต้องไม่ deploycloudversion; explicitunavailablemode จำเป็นหากตัดก่อน replacement พร้อม | Regression HIGH เพราะ P monolith มีหลาย responsibility; effort HIGH แม้ลบ lines มาก |
| B Controlled stages + local replacement | ระบุ closure/disablecloud runtime ตั้งแต่ต้นใน candidateenvironment, เตรียม localbackend+entry+contracts แล้วตัด imports/code/config เป็นชุด ก่อนยอมรับ Full Localrelease | MEDIUM sequencing/temporarysource branches; rollback ปิด AI หรือกลับ lastvalidatedlocalimage ไม่ใช้ cloud fallback; finalgate ตรวจไม่มี cloud runtime | Regression MEDIUM เพราะแยก failureboundary ได้; effort MEDIUM–HIGH เพราะ tests ต้องรักษา |

Candidate B สำหรับ Part5 ไม่ใช่อนุญาตให้ cloud fallback คงใน final architecture หรือ cloudtraffic ระหว่าง validation ต้องมี gate “local only”ที่ตรวจ actual call graph/config/tests ไม่ใช่แค่ AI_LLM_PROVIDER=ollama แล้วคิดว่าจบ (C29,B08–B09; RECOMMENDATION E10–E14,E26–E27,E35–E36)

## 7. Local AI Engine Preservation

### 7.1 Dependency closure และ quality-sensitive seams

```mermaid
flowchart TD
  HTTP[HTTP schema and authenticated request] --> QA[QaEngine.answer]
  QA --> Plan[Ollama planner]
  QA --> Cache[prepare: version and snapshot]
  Cache --> Back[HttpKnowledgeBackend]
  Cache --> Chunk[Static product and KB builder / chunker]
  Chunk --> Emb[Local BGE embeddings]
  Emb --> Rank[Dense / BM25 / Thai tokenize / RRF]
  QA --> Query[Scoped SQL and live hydration]
  Query --> Comp[compileReadonlyQuery and parser]
  Comp --> DB[ReadonlyQueryService / P physical tables]
  Rank --> Evidence[Bound evidence collection]
  Query --> Evidence
  Evidence --> Select[Ollama selector and bounded span repair]
  Select --> Bind[bindClaims / canonical rows]
  Bind --> Render[Deterministic renderer]
  Render --> Validate[API response and policy validation]
  Validate --> Decide[Scoped audit and delivery decision]
```

นี่คือ closure จาก source พร้อม seams ที่ต้องประเมิน ไม่ใช่ finaldeploymentdiagram (E07–E14,E27,E29,E32–E34)

| Component / class | Dependency kind | Treatment candidate | AI quality effect / validation |
|---|---|---|---|
| QaEngine answer/planner/selector/repair | orchestration + backend + localruntime | REUSEalgorithm; ADAPT authorizedrequest/deadline/policy/formatinputs | เปลี่ยน prompt หรือ branch อาจเปลี่ยน route/coverage; keepfixtures/rawattempts และ gold (AI01,V05,V07,V09) |
| OllamaClient / qwen3.5:9b | runtime HTTP / modelalias | ADAPT signal/timebudget/responsechecks; keeprequestoptions/modelcandidate | modeltag ไม่ใช่ immutableweights; เปลี่ยน contextlimit/tokens/timeout อาจ truncate หรือลด quality (AI04,V05,V12,V15) |
| EmbeddingsService / bge-m3 | runtime/cache/vectoridentity | ADAPTlocal-only+requestcontrol; keepnormalization/identity/exactdimensions | ห้ามสลับ space หรือ retainstalevectors เมื่อ fail; coldcancel ต้องไม่ cancelotherwaiters (AI03,V10–V12) |
| BM25/tokenize/RRF/dense/rerank | independentalgorithms NodeICU | REUSE unchanged weights/k1.2/b.75/RRF60/rerankformula | changingrank เป็น qualitychange ไม่ใช่ integrationfix; testThai/SKU/tenantstats (AI08–AI09,V10) |
| document-chunker | deterministicalgorithm crypto/text | REUSE unchanged | stableIDs/hash ช่วย reuse; อย่าเปลี่ยน boundaries เพื่อ fitbudget โดยไม่มี eval (AI06,V10) |
| staticbuilder/contextmerge | contract/content | REUSEstaticfactsseparation; ADAPTauthorizedexport/reuseprovenanceonly | numericfacts ยัง SQL สด; addingstore facts เปลี่ยน representation ต้อง decision (AI07,AI10,V09–V10) |
| version/cache | merchant + DBrevision/runtimeMap | REUSErevisionconcept; ADAPTpolicy-awarecacheuse/snapshot consistency/cancel | stale/deleted/forbiddenevidence ต้องไม่กลับจาก warm cache (AI01,BE03,DB01,V06,V11) |
| SQLcompiler | independentASTallowlist + Nestexception | REUSE dialect/rebuiltSQL/canonical aliases | ไม่ลด allowlist เพื่อ acceptmoreplans; correctnesssemanticgate อยู่อีกชั้น (BE08,V08–V09) |
| SQLservice | DB/lifecycle/privileges | ADAPTauthorization/unknown facts/deadline | reservedNULL/mixed currency/completeness เปลี่ยน factual answer ต้อง gold ใหม่ตาม domaindecision (BE07,V09) |
| bindClaims/grounding/fallbackclassifier | deterministicalgorithm/parser | REUSE unchanged core | source/substringbinding ยังไม่พิสูจน์ answercomplete; validatecanonicalentityselection (AI11–AI13,V09–V10) |
| renderer | deterministicfacts/presentation | ADAPTpreferences เฉพาะจำเป็นหลัง owner decisions | ห้าม renamevalues/translateexactprose/trimexceptions จน claim ผิด (AI12,V07,V09) |
| GuardrailService | regex input/context/output + configuredsecretshapes | REUSE protection; ADAPTcloudkeycatalog/request policy/output coverage | QA ไม่เรียก sharedoutputguard ตรง ๆ; เพิ่ม gate ต้องวัด false positives ไม่ doublegeneration (AI05,V05,V07) |
| confidence/clarification | QAbinarydecision; latestAIphraseheuristic | KEEPsemanticsinitial; ADAPTexplicit decisiontransport/statebinding | ไม่ convert1เป็น100%correct; stylingclarification ต้องไม่ทำ phrasecounter หลุด (AI01,BE09,V05,V14) |
| MCP SDK/tools/resources | protocol façade ข้าง QA | UNDECIDED usage; ไม่ใช่ mathdependency ของ QaEngine | app/constructor ยัง importregistry+LLM; SDK ถอนไม่ได้โดยลบ dependency อย่างเดียว (AI14–AI16,V14) |
| evaluation/dataset/grading/load/tests | offlinequality/runtimeutilities | REUSE dataset/grading; ADAPTrunners/auth/cancellation/manifestpaths | historicalgold ไว้เทียบ, เพิ่ม casesP ไม่เปลี่ยน held-out ย้อนหลังเพื่อให้ผ่าน (AI17–AI20,V15) |
| KnowledgeIndex utility / memory / classifier / oldevaluation | inline/tools utilities; ไม่ใช่ QAprimarycache/memory | DEFERremoval/UNDECIDEDMCPuses | ไม่ claimrealmemory หายจาก QA เพราะเดิมไม่มี; ไม่ลบ publictools โดยไม่ consumerdecision (AI21–AI24) |

## 8. Backend Integration Impact

Minimum required responsibilities: trusted request context, Mselection flag หรือ equivalentdispatch, policy-preservingsettings/history, version/snapshot/queryAPIs, SQL/compiler/Prisma registration, responsevalidation, safetyaudit/notificationordering และ localdiagnostics PInternalAiService ต้องคง normalizedsettings/nestedtenant/immutablevectors ไม่แทนด้วย Mclass ทั้งหมด (C03–C12,C20–C27; BE01–BE12,DB01–DB03,N01–N04)

| Approach | Affected files/modules | Security/integrity | Regression / reuse / maintenance / effort |
|---|---|---|---|
| A Reuse M modules with targeted adaptation | query/compiler/validator/safety เป็นสี่ไฟล์หลักจาก M; ยังมี DTO/controller/DI และ P integration/LINE/settings ที่เกี่ยวข้อง | ต้องปรับให้ใช้ P authorization และ locks; ห้ามแทน InternalAiService หรือ LINE ทั้งชุด เพราะจะเสีย P controls | Regression MEDIUM เมื่อปรับครบ; test reuse HIGH; effort MEDIUM–HIGH เพราะยังมี security และ lifecycle gaps |
| B Preserve P modules + adapters | P integration service, internal service/controller/module และ LINE consumer; N01–N04 เป็น conceptual responsibilities; ใช้ M cores ร่วม | authority ชัด แต่การแปลงชื่อ field อย่างเดียวไม่พอ ต้องคุม policy, cancellation และ transaction ด้วย | Platform regression LOW–MEDIUM; complexity MEDIUM–HIGH หากสร้าง DTO/cache/policy ซ้ำ; effort MEDIUM–HIGH |
| C Selectively port behavior into P | เพิ่ม logic ใน P services/LINE และ port compiler/validator โดยไม่ใช้ M classes ทั้งชุด | รักษา P boundary ได้ แต่เสี่ยงนำมาเฉพาะ ticket creation แล้วลืม dedup, recheck และ validation | Regression/maintenance MEDIUM–HIGH; test reuse MEDIUM เพราะต้องเปลี่ยน fixtures; effort HIGH |

Candidate คือ B ร่วมกับ A เฉพาะ algorithm/service ที่ P ไม่มี โดยมี policy authority ชุดเดียว ReadonlyQueryService ยังต้องปรับ authorization และ fact semantics จึงไม่ใช่การ reuse class ทั้งไฟล์โดยไม่เปลี่ยน ส่วน M safety transaction ไม่ควรเป็น transaction อิสระที่ commit ไปก่อน แล้วคาดว่าจะ atomic กับ P outbound reservation (E04–E09,E19,E24–E25)

Dependency propagation มีสามสายหลัก: revision → Prisma client generation ใน future build → version API → AI cache; query API → parser/lockfile → DTO/guard → statement budget → QA repair/error codes; decision validation → unavailable response → audit/ticket → conversation state → reservation/send/dedup/history ไม่มี frontend dependency โดยตรง แต่เนื้อหาข้อความและความหมาย readiness อาจกระทบ UX ทางอ้อม

## 9. Chat Contract Impact

| Field / responsibility | Minimum justified treatment | Consumers / failure if KEEP alone | Tests / impacts |
|---|---|---|---|
| backend_retrieval | ADAPT การเลือก QA ให้ชัดเจน ไม่พึ่ง provider default | P ไม่ส่ง flag จึงเข้า inline; M เปรียบเทียบ raw env ต่างจาก façade ที่ trim/lowercase | V05; BE01,AI02 |
| execution.deadline_at_ms | ADAPT runtime validation และ propagation ทุก stage | M ตัด field นี้; provider work อาจทำต่อหลัง P timeout | V12; BE01,AI01–AI04 |
| policy_denied/vector_sync_allowed | รักษาความหมายผ่าน trusted policy หรือ equivalent; ห้ามตัดทิ้งเงียบ ๆ | callbacks/inline อาจข้าม denial และ write gate | V06–V07; BE04,N01–N02 |
| ai_profile/settings | ADAPT schema/export และทุก consumer ที่มีผลต่อพฤติกรรม | planner-only ไม่รักษา 8 capabilities, style และ fallback | V07; BE03–BE05,AI01,AI12 |
| merchant/customer/conversation/message IDs | KEEP trusted DB/channel identity; ผูก callbacks/responses กับ job | caller ID ไม่ใช่ authorization; เดิม response ไม่ echo customer/message IDs | V04,V06; BE01,BE06,N01 |
| message validation | ตัดสินข้อจำกัด 10000/5000, blank, ISO และ rejection อย่างชัดเจน | M อาจ reject text ที่ P รับ; ห้าม truncate เงียบ ๆ จนคำถามเปลี่ยน | V04–V05; BE01,AI02 |
| history | KEEP nested tenant checks/exclude current; ADAPT การใช้ failed/suppressed messages และ clarification references | style เปลี่ยน phrase อาจทำ counter ผิด; history อาจมี facts ที่ปิดไว้ | V04,V07,V14; BE03,AI01 |
| product/KB/vector context | ADAPT backend mode โดยไม่ต้องส่ง corpus ทั้งหมดใน chat | inline export อย่างเดียวไม่ให้ QA capability; ต้องแก้ stock flag/freshness | V09–V11; BE03,AI07 |
| confidence/guards/clarify/handover | ADD coherent decision validation และ persistence semantics | P IDs/text validator ไม่พอ; QA binary score ไม่ใช่ calibrated probability | V05,V14; BE09–BE10 |
| evidence/sources | KEEP bound source identity; ADAPT scope/provenance validation ก่อน audit | source IDs ของ aggregate/RAG ไม่ใช่ UUID เสมอ ต้องไม่ map ผิด entity | V06,V09; BE09,AI11–AI12 |
| generation/diagnostics | ADAPT local provider/code allowlist/stage attempt metadata | P ทิ้ง Ollama metadata; process-local HTTP call ไม่ได้หมายถึง cloud inference | V13; BE06,IN09 |
| errors/unavailability | ADAPT fail-closed decision ที่มีขอบเขตชัดเจน; ไม่ส่งซ้ำเมื่อ persistence ล้ม | M context load อยู่ก่อน catch; SQL repair จาก HTTP400 ต้องไม่ครอบ authorization/policy denial | V05,V06,V12,V14; BE01,BE07,BE10 |

### Strategy alternatives

| Contract strategy | Frontend / LINE | Backend / AI / persistence | Tests / maintainability / recommendation |
|---|---|---|---|
| A Preserve P wire via adapter | frontendKEEP; LINEpublicintakeKEEP | adapter ต้องแปลง fields และ ADDmissingmeaning ภายใน ถ้าไม่ extendwire เลยยังต้อง separateauthorizedcontext สำหรับ callbacks/decisions | MEDIUM compatibilitysurface; HIGHrisk ซ่อน required semantics เป็น optional; use เฉพาะ boundarytransition ที่ explicit |
| B Extend existing contract | frontendKEEP; LINEconsumerADAPTdecision/reservation | addvalidatedexecution/profile/decision/authcontext; optionalinput ต้องมี explicit default หรือ reject ไม่ downgradepolicy | MEDIUMscope; HIGHtest reuse; candidate เมื่อ all callersinternal/known และ dualcontract ไม่จำเป็น |
| C New versioned contract | frontendKEEP ได้; Pgateway/LINEinternalclientADAPT | versiondispatch/schema/adapter+doubletestsurface ระหว่าง transition; persistenceversionmetadataoptional | HIGHscope/rollbacksupport; candidate ถ้ามี external/unknownconsumers ไม่ได้พิสูจน์ว่ามีใน pinnedsource |

ยังไม่ finalizefieldnames/schema/endpoints/versionstrategy B เป็น candidate ที่ลด surface แต่ต้องมี runtimecapabilitynegotiation หรือ startupfailure ที่ชัดเจนสำหรับ required fields ไม่อาศัย TypeScript หรือชื่อ/mcp/chat ว่าปลอดภัย (C03–C05,C19–C25; E03–E14,E24)

## 10. Database and Migration Impact

ยืนยัน P30/M26/shared25/identical14/different11จาก source (E02) Physicalproducts/variants/KB/merchantscolumns และ activeenumvalues รองรับ MlogicalSQL อยู่แล้ว ไม่ต้องเพิ่ม Product.price, vector extension หรือแทน schema เพื่อให้ querycompile

| Proposed change | Category | Minimum impact / dependencies / risks | Validation / rollback requirement |
|---|---|---|---|
| MerchantKnowledgeRevision + Merchant relation | Required additive change สำหรับ reuseMrevisiondesign | merchant_idPK/FKCascade,BigInt0,updatedAt; P ไม่มี; Prismagenerate ต้องตาม schema ใน futurebuild | DB01,V11; rollbackapplication หยุดเรียกก่อน ไม่ drop ทันที |
| staticrevisiontriggers/backfill | Required additive change สำหรับ durableinvalidations | productsname/desc/category/brand/status; variantidentity/status; KBtype/title/content/status; notprice/stock; migrationnames/functions ไม่ชน existing | DB02,V11; concurrentwrites/merchantcascade/backfilllocks และ permission ต้องตรวจ |
| consistentversion+snapshotread | Required integrity change ใน readprotocol ถ้าต้องการ version-correlatedcache | Mseparatecalls ไม่ atomic; reusePtransactionreadpattern หรือ verifyversionbefore/after เป็น alternatives; ไม่จำเป็นต้อง new table | BE03,AI01,V11; rollbackinvalidatecache/failclosed |
| policy revision | UNDECIDED required mechanism; newcolumn ไม่ auto-required | activationepoch ไม่เปลี่ยนทุก settingsave; AiSetting.updatedAt อย่างเดียวไม่ครอบ childrulechanges/identicaltimestamps | N02,V07; optionscanonical profile hash หรือ monotonicpolicy revision ต้อง decide |
| PtenantFK/channel/activationconstraints | KEEP; removing คือ Destructive change to avoid | sevenFK/partialunique/immutableidentity/proof/enabledCHECK; Mfoundationalschema ห้ามแทน P | DB03,V02–V04,V06; noFKdroprollback |
| vectorschema | Unnecessary change สำหรับ RAMQA | JSONvector รองรับ numbers ทั้ง768/1024แต่ spaces ไม่ compatible; preserveownership/datauntilstoragechoice | DB03,V10; อย่าทำ destructiveembeddingrewrite โดย default |
| fact-null/currencysemantics | Required integrity change atread/normalizationboundary | nullablephysicalcolumns พอ; ไม่ต้อง UPDATEunknown เป็น0หรือ backfillreserved0 | BE07,V09; revertreadlogic แต่ไม่แปลงข้อมูลหาย |
| audit/guards/tickets | existingtablesREUSE; scopedwritechecksrequired | single-IDFKs ยังไม่ proveparenttenant; validateparent+consistentlock order | BE10,V06,V14; retainaudithistory |
| optionaltenantFKhardeningforlogs/handover | Optional improvement unless chosenwritecannotenforceownershipreliably | dataaudit/SetNull/cascadecompatibility ก่อน migration; ไม่อ้าง requirednewFK ทุกเส้นโดยไม่มี dataevidence | DB03,V06; separateapprovedmigration |
| logical decisionuniqueness | Required invariant; additiveindex/columnUNDECIDED | MdedupJSONrequest_id underconversationlock only; everywriter ต้อง serialize same key; optionalDBunique ไม่สร้างโดยอัตโนมัติ | BE10,V14; auditduplicatesolddata ก่อน unique |
| runtime grants | Required integrity/config change | PscriptAiSettingSELECTonly/noAiRule/AiActionLog/userslockUPDATE; localaddsrevisionwritesfromtrigger และ guard/tickets | IN05,V02,V11,V14; revokeexcesswithoutlockingappout |
| new vector DB/newcommerce tables/wholeMschemareplacement | Unnecessary / Destructive change to avoid | เพิ่ม complexity หรือทำ OAuthnullable/LINEproof หาย; noapprovedneed | noimplementationcandidate |

### Permissions / migration lifecycle

M revisiontrigger เป็น invoker function โดยไม่มี SECURITY DEFINER ต้องตรวจว่า role ที่เขียน products/variants/KB มี INSERT/UPDATE/SELECT ที่ function ต้องใช้บน revisiontable มิฉะนั้น FAQ/importwrites เดิมอาจล้มหลังเพิ่ม trigger แม้ AIservice ไม่ได้อ่านอยู่ Trigger ใช้ merchantread/check และ ONCONFLICTrevision+1 ต้อง testexact grants ไม่ grantALLTABLES เพื่อให้ผ่าน (E09M:16–80,E39)

Existing migration histories: commonfoundation20260620085648เหมือน blob; P เพิ่ม OAuth,LINElogin,store/import,LINEstates/columns/tenantFK/activeconstraints,AIcontext,activation รวม10SQLmigrations; M มี foundation+20261003133000_static_knowledge_revision รวม2 ห้าม replacePmigrationhistory/deployMhistory ทั้งหมด Plannedadditivechange ต้อง reviewdependency จาก Pschema ปัจจุบัน ไม่สมมติ appliedDB ตรง Git

RECOMMENDATION ก่อน futuremigration: inventoryappliedhistory/constraints/NOTVALID/grants; backup+testrestore พร้อม pinnedimage/schema; baselinecounts/tenantrelations/revisionbaseline; reviewDDLlocks/timeouts/concurrentwritebackfill; validatePrismageneration จาก combinedschema ใน isolatedbuild; deployadditiveAPI ก่อน enabledependentAI; rollback ปิด newpath/stopcallbacks และ invalidateRAM ก่อนพิจารณา droptrigger/table ภายหลัง ไม่ลบ decision/ticket/history หรือย้อน constraint เพื่อให้ oldMboot ไม่มีการทำขั้นตอนเหล่านี้ในงานนี้

## 11. Merchant AI Settings Impact

Chain ที่ต้องรักษา: **frontend control → DTO/guard → database → normalized profile → runtime contract → callback authorization/filtering → SQL/RAG evidence → planner → selector → deterministic renderer → response validation** ปัจจุบัน P ทำถึง profile/export/policy บางส่วน; M รับ settings เข้า planner แต่ selector/renderer ไม่รับ profile จึงต้องปรับหลายชั้น ไม่ใช่เพิ่ม prompt หนึ่งบรรทัด (E18,E05,E12M:110–144,199–231; C05,B01,B07)

คำแนะนำด้านล่างแยก deterministic enforcement (D), prompt preference (P) และ missing/decision (U) โดยไม่อ้างว่า P เดิม enforce ทุกข้อสมบูรณ์แล้ว

| Setting / current control→DTO→DB/profile | Current MCP | Required compatibility treatment across chain | Enforcement / risk / required tests | Impact IDs |
|---|---|---|---|---|
| Assistant name / text assistantName≤80→botName/default | bot_name ถึง planner; fixed QA greeting ไม่ใช้ | คง CRUD; ส่ง profile ที่ validated; presentation ใช้ชื่อที่อนุญาต โดยไม่ให้ชื่อเป็น instruction | D safe literal prefix / P conversational use; ห้ามชื่อเพิ่ม factual claim; V07 | PT24–PT26,BE03,AI01,AI12,N03 |
| Language / th,en→language normalized | Thai input OR optionth; English prose ไม่ถูก translate | ตัดสิน priority merchant/customer; renderer labels ทำตาม profile แต่ quote ต้องคง source language หรือ explicitlocaltranslation ที่ผ่าน validation | U language vs exact-span; silent auto-translate ทำ binding เสีย; V07,V09 | BE01,AI01,AI12 |
| Tone / four values→tone normalized | planner sees ai_tone; renderer ignores | presentation templates รับ tone; ไม่เปลี่ยน selected facts เพื่อทำให้ดู friendly | D finite templates/P planner; risk style changes alter clarity; V07,V09 | BE05,AI12,N03 |
| Pronoun / dropdown→pronoun≤80/null default | stripped; Thai templates ครับ | validated presentation override สำหรับ authoredlabels/greeting/clarification; source quote ไม่ rewrite | D templates; การเปลี่ยน clarificationphrase ต้องรักษา nextturncounter; V07,V14 | AI01,AI12,N03 |
| Emoji / switch→useEmoji | stripped | output policy หลัง render สำหรับ authored presentation; ถ้า emoji เป็นส่วน sourcefact/identifier ต้องไม่ลบโดยไร้ rule | D suppression; ไม่ strip จน SKU/source text เปลี่ยน; V07,V09 | BE05,AI12,N03 |
| Length / enum→responseLength | fixed4500cap | จำกัด presentation/retrieved irrelevant detail โดยไม่ตัด necessaryconditions; หาก short ขัดกับ completeanswer ให้ abstain/ask ตาม decision | D bounds/P relevance; ไม่เปลี่ยน700token model limit เป็น setting แทน; V07,V09 | AI01,AI12,N03 |
| Recommend / switch→recommendProducts | recommendation flag ไม่ถูก QA gate | deny intent/plan operation และ related evidence use; callback/read filtering ยังป้องกัน facts ร่วม | D deny + P instruction; keywordonly ไม่ครบทุก paraphrase; V07,V06 | BE04,BE07,AI01,N02 |
| Stock / switch→checkStock | product_qa ไม่แทน cap; SQL ยังอ่าน available_qty | enforce plan/query/projection/predicate/aggregate and rendered claim restrictions; textKB/history อาจมี stock จึงต้อง gate ด้วย | D backend evidence policy + finalcheck; merelyhideSELECTcolumn ยัง leak ผ่าน WHERE/COUNT; V07,V09 | BE04,BE07,AI01,AI12,N02 |
| Compare / switch→compareProducts | noindividualgate | semanticoperationgate ก่อน planning/execution; compare หลาย rows/aggregate ไม่ผ่านด้วยการซ่อน label อย่างเดียว | D permitted operation + P behavior; stock/price visibility ยังแยก; V07 | BE04,BE07,AI01,N02 |
| FAQ / switch→answerFaq | policy RAG ยังใช้เมื่อ product_qa=false | enforce callback source types/knowledgeSQL/prose/history; warm cache ต้องไม่คืน FAQ ที่ไม่อนุญาต | D allowed sources; caching full corpus ต้อง filter ทุก use หรือ cachepolicy-scoped; V06,V07,V11 | BE03–BE04,AI01,N02 |
| Price / switch→showPrices | SQL/renderer แสดงได้ | gate price projections, predicates, order, MIN/MAX/SUM/AVG, indirect counts; prose/custom rules/history may contain prices | D backend + response; hiding price จาก renderer เพียงชั้นเดียวไม่พอ; V07,V09 | BE04,BE07,AI01,AI12,N02 |
| Promotions / switch→showPromotions | noPromotionmodel; can quote prose | keep P broad withholding จนมี safe typed evidence option ที่พิสูจน์ได้; no newPromotionengine | D coarse source gate/P preference; narrowerfilter ต้อง evalfalse negatives; V07 | BE04,AI01,N02 |
| Related / switch→recommendRelatedProducts | ignored | deny related/similar recommendations despiteRAG proximity; preserve normal factualQA if allowed | D operation gate/P output behavior; retrieval similarity ไม่ใช่ permission | BE04,AI01,N02; V07 |
| Memory / switch→memoryEnabled null normalizedtrue | flag; loader[]; QAstillhistory | preserve actual P behavior: no persistent memory feature; decide whether “remember interest” covershistory separately, not inventDBmemory | U history vs persistent memory; don't suddenlywriteCustomerMemory; V07,V14 | PT26,BE03,AI23 |
| Custom rules / rows max20×500→MerchantAiRule/sort/enabled/rulesConfigured | M own exportreadslegacyJSON; planneronly; regex may reject imperative rules | keep P normalization/ruleIDs; rules subordinate to security; presentation may honorboundedpreferences; callback permissionsneverderivedfromrule text | D ownership/precedence; P behavioralpreferences; handle legitimate rules without bypassingguard; V02,V07,V05 | BE03–BE05,AI01,AI05,N03 |
| Fallback / 3 radios→fallbackBehavior | noprofile; generic clarify/handover | preserve distinctions notify/immediate/general; safe fixed notices vs no substantiveanswer; explicit actualhandover semantics | U owner decision; source-backed QA cannot silently replace general_knowledgewithhandover; V07,V14 | BE05,BE10,AI01,N03 |
| Human handover / compatibilityflagfalse; fallbackUI | Msafetyoperationalhandoverregardlessflag | separate policy preference, factual inability, safety-required handover and operator notification; do not treat false compatibilityflag as permission to ignore safety | D decision/state; no promise of assigned agent if none; V14 | BE09–BE10,BE06 |
| Activation / separatecommand→aiEnabled/At/By | conversationstatusonly | preserve P merchant readiness+epoch; enforce oncallbacks and finaldecision/delivery | D authoritativeDBstate; no newUIcheckboxrequired; V04,V06,V14 | PT32–PT34,BE06,N01 |
| Pause / command→aiEnabled=false; activation timestamp retained | ไม่มี equivalent merchant pause | ปฏิเสธ old job แม้ pause→reactivate; ยกเลิก inference เมื่อทราบการ pause; ไม่คืนสิทธิ์ให้ old reservation | D ตรวจ epoch/revision; network send ที่เริ่มแล้วเรียกคืนไม่ได้; V04,V12,V14 | PT32,BE06,N01 |
| Legacy threshold/formality/max products/topics/actions | DB-only; ไม่มี modern control/DTO; M inline รองรับ threshold แต่ QA ใช้ fixed .65 ส่วนอื่นไม่ได้ใช้ | KEEP ข้อมูลเดิม; ไม่เปิดใช้ topic/threshold policy ใหม่โดยเงียบ ๆ; กำหนด confidence semantics แยก | U ต้องตัดสินใจเรื่อง threshold; ไม่เพิ่ม frontend control; V07,V13 | BE03,BE09,AI01,AI24 |

Evidence: E18 controls/DTO/DB normalization/policy, E05 exports, E14 stripping, E07 SQL, E12 planner/selector/renderer call sites, E19/E21/E25 delivery/activation/safety. Missing settings enforcement is an integration requirement; not permission to relax original P controls.

Two concrete leakage examples (INFERRED): showPrices=false but a query COUNT(*) WHERE price<500 or ORDER BY price leaks derived price information; answerFaq=false but a policy chunk remains in a merchant-only RAM cache can still reach selector. Therefore a policy gate must include query semantics, allowed sources, unstructured facts, history and cached results. P currently uses broad withholding when price/stock/promotions are disabled; keeping that conservative behavior is a lower-risk candidate than inventing a new semantic redactor. More granular permissions are a separate decision requiring evidence.

General_knowledge is a real existing option with a narrow nonmerchant-question gate in P; MCP source-bound QA deliberately abstains without evidence. Viable candidates are an explicitly separate local general-answer class with no merchant facts/commerce claims, or owner-approved changed product semantics. Neither is approved here; calling generic handover “equivalent support” would be inaccurate (E18 P merchant-policy:18–34).

## 12. Tenant Security Impact

### 12.1 Controls to preserve and bind to the request

KEEP P OAuth/session/member/Owner/Origin, trusted channel resolution/raw HMAC/AAD, nested tenant queries, encrypted credentials/rotation/revision, seven tenant FKs, immutable vector ownership and activation epoch. Add scope to local calls rather than trusting a new merchant UUID supplied by the model. Shared service bearer proves service identity only (C01,C05,C11–C12,C22,C26–C27; E06,E15–E19,E21,E39).

A valid execution context must be authorized by Backend and bound to the relevant merchant/customer/conversation/message/channel/request, execution expiry, activation epoch, credential revision and permitted operations. Policy revision/hash is a separate concept: knowledge revision changes on static content; activation epoch changes on activation; neither covers every AI setting/rule edit. Existing P has no explicit runtime policy revision. A canonical normalized profile hash checked against current DB is an option; monotonic revision needs an additive design and tests. A request-supplied hash alone is not authority (BE01–BE05,N01–N02; E18,E21).

### 12.2 Communication alternatives

| Alternative | Trust / permission scope | Revocation / replay | Complexity / cross-tenant risk / validation |
|---|---|---|---|
| S-A Service token + live Backend job lookup on every callback | bearer authenticates AI; Backend resolves stored inbound/event linkage, current merchant/channel/policy/epoch; requested merchant must equal authorized job | immediate check at callback; repeated reads allowed only while jobvalid; decision/send dedup separately | MEDIUM code/DBread cost; LOW–MEDIUM residual risk if every endpoint uses guard; request_id alone is notsecretproof; V06,V12,V14 |
| S-B Service token + short-lived signed execution capability + live revocation checks | Backendissuesclaims; audience/expiry/allowedoperation/jobidentity; model never chooses/signsclaims | signature protects tampering, expiry boundsreplay; real-timepause/settings/rotation still needs current DB or revocationstate; readcapabilitynotunlimitedSQL | MEDIUM–HIGH complexity/keyrotation/clockchecks; LOW–MEDIUM residualifcomplete; tokenTTLalonecannotinstantrevoke; V06,V07,V12 |
| S-C Opaque per-execution capability with authoritative server registry | randomcapability→storedjob/policy/allowedoperations; multiinstance registry/lifetime needed | revoke inregistry; readreplaybounded; logical decisionconsumption separate | HIGH state/lifecycle burden; cannot rely singleprocessMap fordistributedauthorization; V06,V11,V14 |
| S-D mTLS/per-service network identity only | stronger caller identity but not merchant/job/policy scope | connection revocation not per request authorization; replay/misboundmerchantremain | HIGHdeploymentcost without solvingcoregap; optional defense, notstandalonecandidate |

Candidate S-A or S-B with live checks for Part5; no final token format or new registry service chosen. Avoid giving AI a per-merchant general DB credential or permanent token that can query any conversation. Backend query method takes a resolved trusted context after authorization; validation of UUID syntax happens in addition to scope, not instead of it.

Every callback must verify allowed operation and current state before reading; cache hit cannot skip current authorization. Snapshot preload/warmup is not a user message execution: if retained, define a separate Backend-authorized maintenance scope with tenant lifecycle limits rather than fabricating a customer message or bypassing policies. API response acceptance and final send recheck epochs/policy/channel to suppress revoked work. Cancellation reduces resource use; it cannot recall data already disclosed to AI RAM or undo a LINE request already in flight (INFERRED; E12,E19,E21).

Locks: P channel path locks merchant-line→merchant→channel; activation adds merchant advisory/member locks; M safety locks conversation. Combining them must use one documented order across all writers and avoid holding DB locks across slow model/callback calls. The existing final provider call occurs inside a bounded P transaction, so pause/rotation wait for that in-progress send; “immediate revocation” cannot mean retroactive cancellation of a network request (E19 line-channel-runtime:51–62,E21).

## 13. Knowledge, RAG and Embedding Impact

| Concern | Fact / required treatment | Quality / integrity implication | IDs / evidence |
|---|---|---|---|
| 768 Gemini→1024 BGE | REPLACE vectors by local generation, not padding/truncating/relabeling; don't reinterpret same JSONas same space | falsecosines despite syntacticallyvalidvectors | AI03,DB03; E27 |
| Provider/model/content identity | retain provider/model/dimensions/title-text fingerprint and normalization; modeltags can changeweights | same bge-m3 alias notimmutablemodelrevision; actual modeldigestUNVERIFIED | AI03,IN06; E27,E35 |
| Old PostgreSQL JSON vectors | KEEP existingdata/ownershipuntilstoragedecision; exclude incompatiblevectors fromnewpath | rollbackdataavailable but cannotbe usedaslocalfallback | DB03,RM08–RM09; E02,E05 |
| Chunk IDs/content | REUSEchunker; Mstaticproductbuilderremovesnumericprice/stock | samechunkID can have differenthash/content; no inference ofembeddingcompatibility | AI06–AI07; E32–E33 |
| Static vs live facts | preserve Mprice/stock SQLhydration and activefilters | don'tembedvolatilefactsbackintostaticcache; stalepriceinprose needsfactpolicy | BE07,AI01; E07,E12 |
| Revision | REUSEstatictriggers/backfillconcept; policyepochnotknowledgeepoch | edits/archive/delete invalidateRAM; no-op/updatedAt/price/stock shouldn'tcausefullreembed | DB01–DB02; E09 |
| Snapshot | Mversion/snapshotnon-atomic; options oneconsistentDBsnapshot+version or boundedbefore/afterversioncheck | avoidcachelabelingdatawithwrongversion; retryhasdeadlinecap andnoinfinitechurnloop | BE03,AI01; E05M:74–98 |
| Cache isolation | merchant+corpusidentity required; authorization check onhit; policy-filteredviews needpolicy identity | fulltenantcachemayexistinternally butmustnotfeedforbiddensources torequest | AI01,AI08,N02; E12,E29 |
| Deletion/archive | rebuildactivecorpus and evictobsoleteIDs; neverserveoldcachewhenversionfetchfails | QAfailsclosedalready; don't “optimize” bystaleresults | AI01,BE03; E12 |
| Cold/warm | coldneedsfullsnapshot/chunk/embeddingwaves; warmstillversioncheck/queryembedding/planning | preservingalgorithmsdoesnotmeanunboundedrefreshinLINErequest | AI01,AI03,N05; E12,E27 |
| DRAFT/ACTIVE | KEEPnewDRAFTimports/ACTIVEexports; nopublishfeatureadded | importsuccess/readinessnotQAanswercoverage | PT20,BE03; E05,E17 |
| Storeinfo | savedMerchantfieldsnotautoKB | representationchoiceUNDECIDED; don'tinjectnewsourcequietlyorclaimexistinganswerability | PT18,AI07; E05,E17 |

### Storage alternatives — no final selection

| Option | Existing reuse / change | Regression, complexity, rollback | Candidate assessment |
|---|---|---|---|
| A Preserve M RAM index | QA cache/revision/chunker/BGE/RAG preserved; policy/deadline/snapshotadaptations | LOWstoragechange; MEDIUMcold start/multiinstanceRAMcost; rollbackevictRAM; sourceDBunchanged | Strong minimum-impact candidate becauseoriginalQAalreadydoesit; no new vector DB |
| B Persisted vectors as primary | adapt PJSONownership+Midentity; reader/rebuild/invalidation/writeback/grants/resyncrequired | HIGHbehaviorchange fromMQA; stale/deletion/two-writer risk; rollbackavoidmixingoldvectors | Only ifmeasuredrestart/cold costjustifies; not minimumjustbecausetableexists |
| C Persistent local cache + RAM ranking | reuseRAM algorithm; optionalpersist/reloadonly matchingtenant/provider/model/dim/content/revision | MEDIUM–HIGH complexity fromtwoindexlifecycles; immutableprovenance/atomiccachewrite/cleanupneeded | Candidate afterevidence; noautomaticneed toretainlegacyvectorsyncAPI |

Existing JSON table is storage format, not a vector search engine. Introducing pgvector/new vector DB/framework is unnecessary for demonstrated compatibility; scalability need is UNVERIFIED until corpus/load evidence. No index generated, persisted or re-embedded in this task (C13–C18,B08).

## 14. SQL and Factual Correctness Impact

M compiler can be REUSE unchanged as an allowlisted AST-to-SQL core; its input must pass authorized policy checks and SQLservice must adapt fact semantics/timeouts. Physicaltables require no rename/new price column; PtenantFKs remain. Distinguish syntax allowlist, DBread-only execution, tenantboundfilters, businessmeaning and whetheransweractuallyaddressesquestion (BE07–BE08; E02,E07–E08).

| Semantic case | Existing behavior / impact | Minimum justified adaptation / quality validation |
|---|---|---|
| onhandNULL/reservedknown | Pstock_knownfalse withlegacy0; MNULLavailable | normalizeunknown explicitly; renderer nevercalls0; V09 |
| onhand10/reservedNULL | Pstock_knownfalse; Mavailable10 dueCOALESCE | candidate preservePunknown: availableNULL/explicitcertainty; noDBbackfillzero; V09 |
| onhand0/reserved0 | known zero; availability0 | keepfactualzeroanswer, notMISSING_REQUIRED_FACTS; V09 |
| priceNULL vs0 | priceNULLunknown, numeric0maybeknownfreeprice | preservezero/currencyassociation; don'tfallbacktoanothermerchant/variantprice; V09 |
| currencyNULL | MdefaultsTHB; Pexportalso defaultsTHB | existingbehavior notproofactualcurrency; decidewhetherdefaultisdomaincontract orunknown; nofabricatedconversion | 
| product vsvariant | LEFTJOINactivevariants oneormorerows; noactivevariantrownullable | COUNT(DISTINCTproduct_id) forproductcounts; COUNT(*) forrows; don'tclaimactivevariantavailablewhenidentityNULL; V09 |
| aggregates/mixed currencies | compilerallowsSUM/AVGprice; canonicalaliasdoesn'tensurecurrencygrouping | reject/partitionambiguityorrequirecurrencyconstraint; noFXservice; SUMstockwithunknowns mustnotclaimcompleteknown sum silently; V09 |
| LIMIT20/50+1 | truncatedflagonlydetectsreturned>50, notmodelLIMIT20missingrows | explicitcompletenessmetadata/queryintentvalidation; boundedpaginationonlyifchosen; don'tincreaseglobalcapblindly; V09,V12 |
| entity/variantbinding | QAhydrationSQLdoesn'tselectvariant_id; sourceoriginproductID; rendererchecksrenderedrowtext | missingvariantIDinpayloadlimitsstrongaudit; candidateincludealready-exposedvariant_id inhydration(noDDL); testidenticalnames/SKUs/colors/nulls; V09 |
| KBSQL/types | source.typeknowledge/prose exactclaim; typevocabularyopen | don'trewritepolicyprosetoaggregateortranslateinventedfacts; keepconditions/exceptions; V09 |
| projection/predicateleak | compilerallowlistcontainsprice/availabilityregardlessmerchantpolicy | authorizedpolicycheckmustinspectASTusesnotjustresponsecolumns; keepcompilergrammarsafety; V06,V07,V09 |
| postrenderstyle | shortening/name/pronoun/emoji changespotentialfactualcontent | styleauthored templatesonly; revalidatebound claims/identities/numbers/prohibitedfacts; failclosedifcan'tpreserve; V07,V09 |

Newly emphasized limitation: SQL SUM ignores NULL. Even after treating reservedNULL as unknown, SUM(available_qty) can return a known subtotal while unknown variants exist. Correctness may require an accompanying unknown-count/completeness signal or abstention; changing only CASE expression is insufficient. This is INFERRED from nullablecolumns/SQLsemantics and not an executedDBresult.

Preserve allowedfunctions/comparisons/parameterization/read-only transaction/tenant$1 and canonical aliases. Do not expandSQLdialect or changeplannerprompts to improvepassrate withoutdemonstratedcase. JSONParse validation, requiredschemafields, finitevalues and unsupportedsourceIDs can be tightened atboundary withtests; thatisnotpermissiontoredesignreasoning (C08–C09,C15,C19–C20; B06).

## 15. LINE OA and Handover Impact

KEEP P per-channelconfig/HMAC/DBmerchant/customerresolution/scopedhash/inboundpersist/epoch/credentialrevision/AAD/opt-in/replyadapter. M globalroute/token/replyTokenstorage/fire-and-forgetservice are not port candidates. Reuse M decisionvalidation/audit/ticket intent, adapt transaction ownership (E19,E21–E25; BE06,BE09–BE10).

### Transaction-order alternatives

| Alternative | Idempotency/concurrency/state | Pause/rotation/failure | Scope / assessment |
|---|---|---|---|
| H-A Transition/ticket before notification; narrowly owned reservation | one Backend transactionlocksconsistentjob/conversation, persistsdecision+ticket+outboundreservation+state; sendonlymatchingdecision/reservationallowance | current epoch/revision/policyrecheckbefore provider; failnotificationkeepshandoverstate; unknownsendnotautoretried | MEDIUM–HIGH change but preservesstop-AI-first; candidateforPart5 |
| H-B Persistdecision/reserve, send, then transition | reservecanbededuped but betweencommit/send/transition conversationmayremainAI_ACTIVEunlessexplicitpendinggate | crashafter providermayleaveAIactive; pause/sendraces; delayedstatecreatesnewinboundcompetition | HIGHregressionunlessADDdurablependingdecisiongate; notsimplerjustbecauseownedJobunchanged |
| H-C Immediate transition; separatetransaction/outboxnotification | strongdecision state; durableone-notificationrecord withclaim/attemptstate | requiresworker/claim/recovery/tokenexpirydecision; networkexactlyonceunproven | HIGHinfrastructure/runtimechange; onlyifrequireddurabilityjustifies; notdefaultnew microservice |
| H-D M safety unchanged + P ownedJobunchanged | transitioncausesownedJobreject; failsnormalhandovernotice | notification missingwhileticketexists | NOTVIABLE verifiedconflict; changingownedJobtomerelystatusIN(ai_active,handover_requested)withoutreservationbindingisunsafe |

Candidate H-A is not an implementation approval. Existingtables/Message.metadata/eventphase may carry a bounded decision/reservation association; new columns/table are UNDECIDED depending onqueryability/uniqueness/recoveryrequirements. Do not promise exactly-oncelogical decisions unlessall writerssharetransaction/lock/idempotencykey, and do not confuse that with exactly-onceproviderdelivery. M currently dedupsrequest_id underconversationlock, noDBuniqueconstraintondecisionidentity (E25).

Required invariants for any candidate:
- inbound message remains recorded even whenblocked/paused/human; exactly one accepted logical decision per authorized event/message semantics, including retries
- clarification may send and remainAI-active; handover blocks subsequent AI while allowing onlyitsoneowned notification
- safety guard/rejected candidate text neverpersists asvisibleAIreply; auditstoresboundedreasoncodes,notsecret/rawrejectedprompts
- pause→reactivate doesnotreviveoldwork; rotation/disconnect/humantakeover suppressold reservation
- crashbeforedecisioncommit rollsback; crashafterreservation/before provider leavesrecoverableintent; after provider/beforeDBupdate remainsuncertain and cannotblindlyretry
- notification failure mustnotrevertconversationtoAI_ACTIVE automatically; resumescope isowner decisionandhumanconsoleextensionDEFER
- lock order must beconsistent acrosssettings/activation/channel/conversation; no model callinsideDBtransaction; existingboundedprovidertransactionbehavior requiresreview,notcasualrelocation

V04,V06,V12,V14 includeconcurrenttwoevents, duplicate requestwithdifferentmessageID, same messageundernewrequestID, existingticket, reusedIDsacrosstenants, notification transporttimeout, provider401/5xx, crash pointinjection andhumanstatechange. No newagentconsole/assignment/payment/orderlogicisrequired.

## 16. Timeout and Performance Impact

VERIFIED SOURCE FACT: P20s includescontext; PAI budget≤19s; MAPI150sstartsafterexport; Ollama60spercall; usualQA2generation calls,max4withboundedrepairs; MHTTPcallback10s; SQL2sstatement/3stx+2smaxWait; batch3embeddings; noaggregateMdeadline/disconnectpropagation (E04,E12–E13,E26–E28). Sequentialcallmaxima are not measuredlatency anddo notformanSLA.

| Bounded execution approach | Impact onsource/quality | Failure/resource/LINE effect | Relativecandidate |
|---|---|---|---|
| T-A PropagateabsolutePbudgetendtoend | adaptAPI/AIHTTP/QaEngine/Ollama/embedding/backendclient; preservestagesbutskiprepairwheninsufficienttime | deadlinebeforeeachoperation, remainingtimeoutmin(stagecap,remaining-reserve), cancelandignorelateoutput; cold indexmayabstainmore | MEDIUM–HIGH implementation; candidatebaselineforboundedness, qualitycoverageUNVERIFIED |
| T-B T-A + pre-authorizedpreparation outsidecustomerpath | keepQAalgorithms; warmtenantindexes aftercontentrevision underseparatemaintenancescope | reducecoldrequestwork; invalidation/eviction/readiness/backpressure/duplicatewarmupneeded; cannotserveunauthorizedstaleindex | MEDIUM–HIGHextraorchestration; candidateifcoldmeasurementsjustify |
| T-C Stageddurableasyncresponse | newjob/status/notificationdeliverycontract, possiblyLINEpushinsteadreply | significantprovider/user/timeout/retrysemanticsandpermissions; notimpliedbyscoperequest | HIGH/VERYHIGHchange; UNDECIDEDrequiresowner/providerrequirements |
| T-D IncreaseAPIto150s only | minimalenvchangebutnoaggregatecancel/coldbounds | holdsLINEbatch/HTTPconnections/modelqueue/DBwait; workcontinuesaftercallerexit | LOWlines/HIGHruntime/regression; insufficientcandidatealone |

Cancellation mustpropagateAPIrequest→AIingress→planner/selector→backendfetch→embeddings/syncifkept. PrismaDBqueriesneedtheirboundedDBtimeouts; abortingfetchdoesnotprovetransactionstopped. Beforecommit/send performauthoritativerecheck evenifmodelignoredabort. Sharedin-flightembedding/cache buildpromisesneedper-waitercancellation: cancelonecallerdoesnotautomaticallycancelotherlegitimatewaiters, butnoabandonedunbounded workeither (E12:58–81,E27).

Admissionlimit/queues must beboundedperprocess/tenant with fairness anddeadline-awarewaiting; embeddingbatch3 isnotglobalcapacitycontrol. Preserve2normal/max4calls butmaximumisnotminimumguaranteeunderexpiredbudget; repairskipmustbeobservableandnotmanufactureverifiedanswer. HistoricalwarmRTX5090runsdonotproveanybudget/hardwareminimum forcurrentcorpus (E41).

Metricsrequiredlater: fullpathp50/p95/errors/abstentionsincludingfailures, cold/warmrevisionrefresh, queuewait/modeltime/cache hit/SQLtimings, cancellationsandlatework,pertenantfairness,memory/CPU/GPUundercontrolledconcurrency,LINEdeliveryoutcome.No measurementsperformedhere (AI01–AI04,BE01,BE07,N05,V12,V15).

## 17. Infrastructure and Dependency Impact

| Dependency/config | Treatment / reason | Downstreamimpact / validation |
|---|---|---|
| Node | KEEP P22candidate; don'tdowngradetoM20justtoreuseAI | modelICU/nativeparser/importdependenciesneedisolatedbuild; actualimagepatchUNVERIFIED |
| pnpm9.12/TSstrictES2022/Next15.5.19/React19.2.7/Nest10.4.22/Express4.22.2/Prisma5.22/Postgres16 | KEEPsharedresolvedcore; notclaimcombinedbuildpassed | P platformdependenciesremain; generatedPrismaclientcombinedschemafuturestep |
| parser12.0.1 | REUSEADDtoAPI; retainAIdependencyifnamefallbackclassifierkept | noallowlistgrammarupgradewithouttests; lockintegrationrequired |
| Zod4.5.4 | REUSEADDtoAIruntimeboundary | explicitlyvalidateprofile/execution/authcontext; noUnknownstripofrequiredsecurityfields |
| MCP SDK1.30.0 | UNDECIDEDprotocolneed; REUSEifexternalMCPcapabilitypreserved | QaEngine mathdoesnotneedSDKbutapp/registryconstructorstillimports; removingneedsclosureedit |
| Gemini/OpenAIspecificcode/env | REMOVE candidatesafterreplacement; nativefetchmeansnoLLMSDKtouninstall | actualimports/config/docs/testsneedcleanup; secretguardretainservice credentialprotection |
| google-auth-library, platformCSV/Excel/PDF/multer/ZIPdeps | KEEP | OAuth/importareplatformnotcloudAI; noMlockreplacement |
| package/lockfiles | ADAPTminimumdependencyunionandcloudcleanup | frozenlockDockerbuild; do notmanuallyassumelockcompatible; noinstalledversionsverified |
| Docker/Compose | KEEP Padmin/runtimeDBsplit/loopbackports/maintenanceinit/profile; ADDlocalAIenv/connectivity | Mautoseed/adminURL/allinterfaceportsnotappropriatePdefaults |
| Ollama/models | REUSEQwen/BGEconfiguredcandidates; hostservice/connectivityUNDECIDED | noOllamaservicealreadyinCompose; Linuxhostroutingnotguaranteed; recordmodeldigest/contextconfiglater |
| internalAPI / ports | KEEPservice-to-serviceURLs/privateexposure; ADDauthorizedcallbacks | healthmustnotcreateAPI↔AIstartupcycle; networkisnotauthorization |
| serviceauth | KEEP Pstrongdistinctpurposepolicy; ADAPTMfallbackremoval | callbackscopeadditional; generatedsecretvaluesnotreadinthisstudy |
| grants | ADAPT exacttable/columnprivilegesforP settings+newrevision/audit/ticketpath | invocationtriggerscanbreakPimports; testleastprivilegefileexactly |
| health/readiness | KEEPpublicprocesslivenessandPDBactivationsemantics; ADDseparatemodel/backendreadinesscandidate | healththatcallsAPIwhileAPIwaitsAIcanstartupdeadlock; noUIredesignimplied |
| buildorder | KEEProotshared/config/API/AI/Webtargets; ensurePrismageneratebeforeAPIbuild | PAIpolicytestsrequireAPIcompileddefaults; removinglegacypathmayretargettest imports |

[E35–E40; IN01–IN11; C26–C32,B09] NoSDK/framework/new vector DB/new microservice requirementdemonstrated. Full Localruntimefailurefallbackmustbelocalfixedtext/safehandover/disabledAI,neverGemini/OpenAI. Rollbackimagesmustalsomeetthisconstraint.

## 18. Regression and Testing Impact

**Executed tests/builds = 0.** “Required validation”belowisfuturework,notpassresults. KEEP=existingPbehavior; REUSE=M algorithm/tests; ADAPT=fixtures/interfaces/schema; REMOVE CANDIDATE=cloud-onlyassertionsafterreplacement; ADD=missingcross-system cases.

| Validation ID | Treatment andexistingtestsource | Requiredcross-systemscenarios / impacts |
|---|---|---|
| V01 Build/import/config | KEEP Pbuild/contracts; ADAPT manifests/scripts; REMOVE CANDIDATEGemini-onlyextracttests; ADDlocal-onlycallgraph/configchecks | no danglingimports/cloud fallback/env; strictTS/lock/futurePrismagenerate; RM01–RM14,IN01–IN11 |
| V02 Auth/session/membership | KEEP Ptenant-security/latest-messages/onboarding/settingsHTTPguards; missingauth.testtargetmustnotcountascoverage | Google/LINEcallback/sessionexpiry/revoke/Origin/Owner/Staff/multimerchant; PT07–PT19,BE03–BE05 |
| V03 Onboarding/catalog | KEEP Pcatalog-parser/store-information/onboarding+DBfixtures | unchangedpreview/confirm/DRAFT/FAQarchive/workerlimits; revisiontriggersunderexact role don'tbreakwrites; PT15–PT23,DB02 |
| V04 LINE/activation/feed | KEEP Pphase-b/cd/configure/activation/deadline/latestmessage tests; ADAPTlocal provider fixture | signatures/channelproof/revision/pause/reactivate/inboundpersist/reservation/unknown/rejected; PT27–PT36,BE06 |
| V05 LocalQA/guards/confidence | REUSE Mqa-engine/safety/behavior; ADAPTentry/config/context; KEEPportablePgreeting/fallbackintent | input/contextinjection, malformedJSON, source-bound answer/clarify/handover, noLLMcallforgreeting; AI01–AI05,BE09 |
| V06 Tenant/callback/vector | KEEP Ptenant-security/DB/vectorimmutability; REUSE Mscope/cache/SQL; ADDrequestauthoritytests | body/header/claimswaps, same UUIDdifferenttenant, expired/replayed/revokedcapability, cache hitafterpolicy change, sourceownership; N01–N02,BE03–BE08,DB03 |
| V07 Everymerchantsetting | KEEP Pmerchant-ai-settings/merchant-policy/UIclients; ADAPTproviderfixtures; ADDend-to-end18settingscases | controlsave→profile→callback→ASTuses→selector→render→validate; disabledcapswithThai/paraphrase/compound/history/rules/warm cache; PT24–PT26,BE03–BE05,AI01,AI12 |
| V08 SQLsyntax/execution | REUSE Mreadonly-querycompiler tests unchangedwherepossible; ADAPTauth/serviceinjection | private/schema/join/write/commentsrebuild/parameterbinding/read-only/limits/timeout/sanitizederrors; BE07–BE08 |
| V09 Factualcorrectness | REUSE Mrenderer/grounding/QA tests + Punknown zero/cataloggold; ADDmultivariant/mixed currency/NULLreserved/partial SUM/limitcases | identity/pricequantitycurrencyassociations; sourcevariantID; nofalseclaimafter style; querysafe≠correct; BE07,AI01,AI11–AI12 |
| V10 Retrieval/Thai/embedding | REUSE Mretrieval/bm25/chunking + portablePtenantRAG; ADAPTlocal-onlyembeddingsfixtures | ThaiICU/SKU/entity/RRF/dim/provider/content identity/staleclear/delete/archive/crossmerchant; AI03,AI06–AI10 |
| V11 Revision/cache/DB | REUSE MrevisionAPIfixtures; ADAPTtofullPmigrations/exact role; ADDconcurrent snapshot/writercases | insert/update/no-op/delete/cascade/newmerchant/backfill/staticvsnumericfields; staleversion/failure/policy change/eviction/pendingdedup; DB01–DB03,AI01 |
| V12 Deadline/cancel/loadcontrol | KEEP Pdeadlineinvariants; ADAPTMclient/QA; ADDcold/warm/queue/repair/signaltests | expirebeforestage, lateproviderignored, cancelledonewaiterdoesn'tcancelothers, noquery/write/sendafterrevocation, boundedadmission; BE01,AI01–AI04,N05 |
| V13 Observability/readiness | KEEP Pgenerationdiagnosticsprivacy; ADAPTlocal provider; ADDactualattempt/skip/cancel/readinesschecks | nosecret/prompts/rejectedtext, finiteboundedtimings/codes, noOllamadrop, startuphealthnocycle; BE06,IN06–IN11 |
| V14 Safety/handover/MCP | REUSE Mai-safety/officialSDKtestsifretained; KEEP Pdeliverychecks; ADAPTtransactionfixtures | onelogical decision/keysemantics/existingticket/clarificationcounter/styling/rotation/human/crash points/notificationdedup; BE06,BE09–BE10,AI14–AI16 |
| V15 Eval/performance | REUSE Mdataset/grading/experiment/load; ADAPTrunners/auth/fixture/grants/manifests; ADDP settings+multiOAheld-outcases | preservegold/provenance, metricsincludefailures/abstentions, cold/warm/currentmodeldigest; nohistoricalpassclaim; AI17–AI20 |

Branch-specifichazards: PpolicytestrequiresAPIdistdefaults; Ptest:authpointsatmissingfile; DBtestsarenotnecessarilyopt-inbyname; Mqa-seed/integration/experimentsmutateDB/filesandcallmodels; PactivationDBrunnergrantsALLTABLESsoisnotexact grantproof (E36,E39,E42). Testportmustpreserveassertions,notjustfilenames. Historicaldata/reportsKEEP; removingcloud-onlytestassertiondoesnotauthorizedeletingtenant/deadline/factualinvariantsinmixedsuite.

## 19. Complete File-level Impact Register

ทุกแถวเป็น **RECOMMENDATION** สำหรับ futureimplementation ไม่มี file ใน register ถูกแก้ในงานนี้ Branch P/M หมายถึง exacthash§3; path เป็น existingoriginalsource ยกเว้น N-series ที่ระบุ CONCEPTUAL “Reason”ของ ADAPT/REPLACE/REMOVE/ADD บอกว่า KEEP/REUSE อย่างเดียวไม่พอเพราะอะไร “Required validation”อ้าง V-IDs ที่มี scenario ชัดเจนใน§18 EvidenceE-IDs ระบุ path/symbol/source lines ใน§23.

REMOVE ของ P หมายถึงไม่พก implementation เก่าเข้า futureactive engine เมื่อ replacement พร้อม ไม่ใช่ลบไฟล์จาก source branch หรือทำ cleanup ตอนนี้ Mmodule ที่ซ้อน cloud/local มัก ADAPT แทน REMOVE ทั้งไฟล์ ไม่จัดทั้ง directory เป็น REMOVE.

| Impact ID | Source Branch | Source File | Function or Symbol | Proposed Treatment | Reason | Dependencies | Direct Impact | Indirect Impact | Risk | Required Validation | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|
| PT01 | P | `apps/web/app/login/page.tsx` | LoginPage | KEEP | คง OAuth controls; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E20,E15; P L1–157 |
| PT02 | P | `apps/web/app/merchants/page.tsx` | MerchantsPage | KEEP | คง authorized merchant selection; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E20,E16; P L1–25 |
| PT03 | P | `apps/web/app/onboarding/[step]/page.tsx` | SetupStatusPage | KEEP | คง step routing; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03,V07 | E20,E17; P L1–42 |
| PT04 | P | `apps/web/app/dashboard/layout.tsx` | DashboardLayout | KEEP | คง session layout; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V04 | E20; P L1–25 |
| PT05 | P | `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | MerchantOwnerDashboard | KEEP | คง dashboard/readiness UI; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E20,E21; P L1–56 |
| PT06 | P | `apps/web/next.config.mjs` | rewrites/transpilePackages | KEEP | คง same-origin API/session proxy; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E20; P L1–19 |
| PT07 | P | `apps/api/src/auth/google-auth.service.ts` | GoogleAuthService | KEEP | คง Google OAuth/PKCE/state/identity; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E15; P L1–99 |
| PT08 | P | `apps/api/src/auth/line-auth.service.ts` | LineAuthService | KEEP | คง LINE Login OAuth; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E15; P L1–117 |
| PT09 | P | `apps/api/src/auth/auth.controller.ts` | AuthController | KEEP | คง login callbacks/profile/logout; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E15; P L1–102 |
| PT10 | P | `apps/api/src/auth/auth-session.service.ts` | AuthSessionService | KEEP | คง opaque session hashing/expiry/revoke; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E15; P L1–51 |
| PT11 | P | `apps/api/src/auth/auth-http.ts` | cookie/origin helpers | KEEP | คง HTTP session boundary; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02 | E15; P L1–31 |
| PT12 | P | `apps/api/src/modules/merchants.module.ts` | MerchantsService/Controller | KEEP | คง membership/create/list/detail; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V03 | E16; P L1–128 |
| PT13 | P | `apps/api/src/modules/store-information/store-information.service.ts` | StoreInformationService.authorize/saveFaqs | KEEP | คง Owner authorization/revision/FAQ persistence; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V03 | E16,E17; P L1–83 |
| PT14 | P | `apps/web/app/dashboard/providers.tsx` | DashboardProviders | KEEP | คง selected merchant/query scopes; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V04 | E20; P L1–53 |
| PT15 | P | `apps/api/src/modules/onboarding/onboarding.service.ts` | OnboardingService | KEEP | คง persisted progress; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03 | E17; P L1–42 |
| PT16 | P | `apps/api/src/modules/onboarding/onboarding.controller.ts` | OnboardingController | KEEP | คง authorized status route; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V03 | E17; P L1–42 |
| PT17 | P | `apps/api/src/modules/onboarding/onboarding-status.ts` | onboarding progress helpers | KEEP | คง six-step readiness model; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03 | E17; P L1–25 |
| PT18 | P | `apps/api/src/modules/store-information/store-information.controller.ts` | StoreInformationController | KEEP | คง store/FAQ routes; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V03 | E17; P L1–21 |
| PT19 | P | `apps/api/src/modules/store-information/store-information.dto.ts` | store DTOs | KEEP | คง validated store/FAQ inputs; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03 | E17; P L1–30 |
| PT20 | P | `apps/api/src/modules/catalog-imports/catalog-imports.service.ts` | CatalogImportsService | KEEP | คง preview/confirm/idempotency/DRAFT; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03,V11 | E17; P L1–205 |
| PT21 | P | `apps/api/src/modules/catalog-imports/catalog-imports.controller.ts` | CatalogImportsController | KEEP | คง authorized bounded upload; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03 | E17; P L1–73 |
| PT22 | P | `apps/api/src/modules/catalog-imports/catalog-parser.ts` | catalog parser | KEEP | คง CSV/XLSX/structured PDF safety; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03 | E17; P L1–155 |
| PT23 | P | `apps/api/src/modules/catalog-imports/catalog-parser.worker.ts` | parser worker entry | KEEP | คง isolated parsing/resource budget; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03 | E17; P L1–8 |
| PT24 | P | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts` | UpdateMerchantAiSettingsDto | KEEP | คง existing settings input validation; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V07 | E18; P L1–31 |
| PT25 | P | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts` | MerchantAiSettingsGuard | KEEP | คง session/Origin/tenant key boundary; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V07 | E18; P L1–30 |
| PT26 | P | `apps/web/components/onboarding/ai-context-sections.tsx` | AiPersonalitySection/AiCapabilitiesSection/StoreRulesSection | KEEP | คง all existing preference controls; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V07 | E18; P L1–170 |
| PT27 | P | `apps/api/src/modules/merchant-line/merchant-line.service.ts` | MerchantLineService | KEEP | คง configure/verify/disconnect/revision; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E19; P L1–200 |
| PT28 | P | `apps/api/src/modules/merchant-line/merchant-line.controller.ts` | MerchantLineController | KEEP | คง per-merchant configuration endpoints; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E19; P L1–27 |
| PT29 | P | `apps/api/src/modules/merchant-line/merchant-line.guard.ts` | MerchantLineGuard | KEEP | คง Owner/Origin enforcement; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V04 | E19; P L1–24 |
| PT30 | P | `apps/api/src/modules/merchant-line/line-provider.adapter.ts` | LineProviderAdapter | KEEP | คง tenant token verification/reply opt-in; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04,V14 | E19; P L1–80 |
| PT31 | P | `apps/api/src/security/credential-cipher.service.ts` | CredentialCipherService | KEEP | คง AES-GCM/AAD/keyring rotation; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04,V06 | E39; P L1–68 |
| PT32 | P | `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | MerchantActivationService | KEEP | คง activation/pause/epoch/audit/locks; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04,V14 | E21; P L1–67 |
| PT33 | P | `apps/api/src/modules/merchant-activation/activation-readiness.ts` | loadActivationReadiness/activeAiEpoch | KEEP | คง DB readiness/monotonic epoch consumer; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04,V06 | E21; P L1–52 |
| PT34 | P | `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | MerchantActivationGuard | KEEP | คง authorized empty commands; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V04 | E21; P L1–23 |
| PT35 | P | `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts` | LineChannelRuntimeService | KEEP | คง signature/channel proof/locked/accessToken; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04,V06,V14 | E19; P L1–81 |
| PT36 | P | `apps/api/src/modules/conversations/conversations.service.ts` | ConversationsService | KEEP | คง scoped latest-message reads; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V04 | E23; P L1–76 |
| PT37 | P | `apps/api/src/modules/conversations/conversations.controller.ts` | ConversationsController | KEEP | คง feed authentication/UUID validation; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V04 | E23; P L1–38 |
| PT38 | P | `apps/web/lib/api.ts` | getLatestMessages/fetchJson | KEEP | คง browser credentials/merchant query; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V04 | E23; P L1–35 |
| PT39 | P | `apps/web/hooks/useLatestMessages.ts` | useLatestMessages | KEEP | คง polling/cancellation/tenant cache; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E23; P L1–42 |
| PT40 | P | `apps/web/components/onboarding/ai-context-settings.tsx` | AiContextSettingsPage | KEEP | คง profile save/preview UI; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V07 | E20,E18; P L1–96 |
| PT41 | P | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts` | getSettingsForMerchant/read/update | KEEP | คง normalization/atomic owned rules; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V07,V11 | E18; P L1–96 |
| PT42 | P | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts` | MerchantAiSettings/defaults | KEEP | คง single source of current defaults; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V07 | E18; P L1–34 |
| PT43 | P | `apps/api/src/modules/merchant-line/merchant-line.dto.ts` | credential DTOs | KEEP | คง partial credentials/revision validation; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E19; P L1–15 |
| PT44 | P | `apps/api/src/modules/merchant-line/merchant-line.module.ts` | MerchantLineModule | KEEP | คง credential DI composition; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V01,V04 | E19; P L1–14 |
| PT45 | P | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts` | MerchantActivationController | KEEP | คง activation API contract; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E21; P L1–21 |
| PT46 | P | `apps/api/src/modules/merchant-activation/activation.dto.ts` | Activation DTOs | KEEP | คง empty command/readiness response; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E21; P L1–26 |
| PT47 | P | `apps/web/app/dashboard/settings/page.tsx` | SettingsPage | KEEP | คง current settings layout; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V07 | E20; P L1–28 |
| PT48 | P | `apps/web/app/merchants/new/create-merchant-form.tsx` | CreateMerchantForm | KEEP | คง real create merchant form; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V02,V03 | E20,E16; P L1–58 |
| PT49 | P | `apps/web/components/onboarding/store-information-form.tsx` | StoreInformationForm | KEEP | คง store/FAQ forms; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V03 | E20,E17; P L1–123 |
| PT50 | P | `apps/web/components/onboarding/line-connection-form.tsx` | LineConnectionForm | KEEP | คง LINE proof/revision UX; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E19,E20; P L1–298 |
| PT51 | P | `apps/web/components/onboarding/activation-page.tsx` | ActivationPage | KEEP | คง activation UX; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E20,E21; P L1–88 |
| PT52 | P | `apps/web/components/dashboard/LiveMessagesFeed.tsx` | LiveMessagesFeed | KEEP | คง latest-message presentation; ไม่ต้องเปลี่ยนเพื่อย้าย inference | P session/DB/HTTP ตาม responsibility | ไม่มี source change ที่จำเป็น | ต้อง regression เมื่อ callback/trigger/response เปลี่ยน | LOW change / HIGH preservation value | V04 | E23,E20; P L1–210 |
| BE01 | P | `apps/api/src/modules/ai-integration/ai-integration.service.ts` | AiIntegrationService.chat/withMerchantContext | ADAPT | KEEP ไม่พอ: ต้องเลือก QA/propagatebudget+scope+profile และรับ decision | InternalAiService/contract/auth | เปลี่ยน outboundenvelope/validator/failurepath | LINEdecision/history/diagnostics | HIGH | V05,V06,V07,V12,V14 | E04; P L1–131 |
| BE02 | P | `apps/api/src/modules/ai-integration/ai-contract.types.ts` | AiChatRequest/AiChatResponse/context types | ADAPT | KEEP ไม่พอ: missingbackendflag/guards/clarify และ required semantics | API+AIcopies/runtimevalidation | extend หรือ version ตาม decision | mappers/tests/audit | HIGH | V01,V05,V07,V13 | E03; P L1–218 |
| BE03 | P | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | exports/history/settings/sync | ADAPT | KEEP ไม่พอ: missingversion/snapshot; ต้องคง P normalization/ownership | Prisma/settings/revision | เพิ่ม consistentauthorizedreads | FAQ/import/revision/cache | HIGH | V06,V07,V09,V11 | E05; P L1–380 |
| BE04 | P | `apps/api/src/modules/internal-ai/internal-ai.controller.ts` | InternalAiController | ADAPT | KEEP ไม่พอ: ไม่มี3callbacks และ request-scoped policy | Pguard/DTO/jobauthority | เพิ่ม version/snapshot/queryroutes | AIcache/SQL/security | HIGH | V06,V08,V11,V12 | E06; P L1–63 |
| BE05 | P | `apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts` | AiPolicyResolver.resolve | ADAPT | KEEP อย่างเดียวคุมแค่ inlineexports; callback/AST ต้อง policy เดียวกัน | normalized profile | reusecoarsegates พร้อม runtimepermissions | QAquality/disabled facts/history | HIGH | V06,V07,V09 | E18; P L1–24 |
| BE06 | P | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | respond/ownedJob/generationMetadata | ADAPT | KEEP ไม่พอ: Msafetytransition ขัด reservation; Ollamametadata ถูก drop | channelruntime/epoch/decision | decision-reservationcooperation/localcodes | ticket/feed/delivery/races | VERY HIGH | V04,V06,V12,V13,V14 | E19,E25; P L1–268 |
| BE07 | M | `apps/api/src/modules/internal-ai/readonly-query.service.ts` | ReadonlyQueryService.query/scopedRelations | ADAPT | REUSE alone ไม่พอ: needsrequest policy/current epoch/NULLfacts/deadline | Prisma/compiler/trustedcontext | portscopedread-onlycore+authorizedfacts | plannerrepairs/renderer/grants | HIGH | V06,V08,V09,V12 | E07; M L1–81 |
| BE08 | M | `apps/api/src/modules/internal-ai/readonly-query.compiler.ts` | compileReadonlyQuery/aggregateOutputName | REUSE | คง ASTallowlist/boundliterals/canonical aliases; policylayer แยก | pgsql-ast-parser/Nestexception | เพิ่ม module ที่ P ไม่มีโดยไม่เปลี่ยน grammar | SQLsafeplans/repairfixtures | MEDIUM | V08,V09 | E08; M L1–177 |
| BE09 | M | `apps/api/src/modules/ai-integration/ai-response.validator.ts` | assertAiChatResponse | ADAPT | REUSE alone ไม่พอ: tightenrequiredscope/provenance/localcontractswithoutlosingdecisionchecks | contract/request context | validatecoherentreply/guards/actions | safeaudit/notification | HIGH | V05,V06,V09,V13,V14 | E24; M L1–39 |
| BE10 | M | `apps/api/src/modules/ai-integration/ai-safety.service.ts` | isAiActive/record | ADAPT | REUSEunchanged ทำ Pnotification ล้ม; ต้องร่วม transaction/idempotencykey | Prisma/conversation/audit/ticket | portdecision persistenceinsidechosenboundary | locks/pause/notification/crash | VERY HIGH | V06,V14 | E25; M L1–81 |
| BE11 | P | `apps/api/src/modules/internal-ai/internal-ai.module.ts` | InternalAiModule | ADAPT | KEEP ไม่พอ: missingquery/guardproviders; ห้ามเสีย settingsDI | PrismaModule/settings/query | registernewproviders | Neststartup/contracttests | MEDIUM | V01,V06,V08 | E05; P L1–14 |
| BE12 | P | `apps/api/src/modules/ai-integration/ai-integration.module.ts` | AiIntegrationModule | ADAPT | KEEP ไม่พอ: newvalidator/safetycoordinationproviders | InternalAiModule/decision | targetedDIcomposition | LINEstartup/mockfixtures | MEDIUM | V01,V14 | E04; P L1–10 |
| BE13 | M | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | exportKnowledgeVersion/Snapshot + legacyexports | REUSE | reuse เฉพาะ version/snapshotbehavior; ไม่ portweakvectorsync/legacysettings ทั้ง class | revision/Prisma/lifecycle | referencebehaviorport เข้าฐาน P พร้อม adaptationsBE03 | cache/freshness/readpolicy | HIGH ifwhole class | V06,V07,V11 | E05; M L1–390 |
| BE14 | M | `apps/api/src/modules/internal-ai/internal-ai.controller.ts` | knowledgeVersion/knowledgeSnapshot/query | ADAPT | REUSEmanualtokenhandler ไม่คง Pguardordering; adaptregistration/auth | queryDTO/guard/service | reuseendpointpurpose ไม่ replacePcontroller | callbackclient/errors | HIGH | V06,V08,V11 | E06; M L1–111 |
| BE15 | P+M | `apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts` | buildAiChatRequest | KEEP | same blob; persistedidentitymapping คงได้ถ้า scope เติมที่ integrationlayer | DBjob/contract | noneunlessversiondecisionrequires | requestID/history | LOW | V04,V05 | E03; P L1–40; M L1–40 |
| DB01 | P | `apps/api/prisma/schema.prisma` | Merchant/MerchantKnowledgeRevision relation | ADAPT | KEEP ไม่พอสำหรับ Mrevisionlookup; additiveonly ไม่ replacePmodels | revisionDDL/Prismagenerate | one proposed model+relation | client/APIbuild/grants | HIGH | V01,V06,V11 | E02,E09; P L1–742 |
| DB02 | M | `apps/api/prisma/migrations/20261003133000_static_knowledge_revision/migration.sql` | revisionDDL/function/triggers/backfill | ADAPT | REUSEdesign แต่ต้อง reviewPdeployment/permissions/concurrency; ไม่แก้ old migration | P full schema/runtime writers | sourceforfutureadditivemigrationN06 | FAQ/importlocks/rollback | HIGH | V03,V11 | E09; M L1–80 |
| DB03 | P | `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql` | sevenFKs/fouruniquetargets | KEEP | คง tenantintegrity; noDDLweakening เพื่อ portM | Pparenttables | none | all tenant writers | CRITICAL preservation | V06,V11 | E09; P L1–32 |
| DB04 | P | `apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql` | LINEclaims/proof/immutabletriggers | KEEP | canonicalLINE และ proofconstraints เป็น authority | channel/platform | none | configure/webhooks/rotation | CRITICAL preservation | V04,V06 | E09; P L1–69 |
| DB05 | P | `apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql` | activationproofCHECK/actorFK | KEEP | ไม่ใช้ conversationAI_ACTIVE แทน merchantactivation | settings/user | none | epoch/actor/audit | HIGH preservation | V04,V14 | E09; P L1–13 |
| DB06 | P+M | `apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql` | foundationDDL | KEEP | same blob;ไม่ rewritehistory หรือ addcommerce | Prisma/current DB | none | allapplicationdata | HIGH preservation | V11 | E09; P L1–756; M L1–756 |
| AI01 | M | `apps/ai-service/src/modules/qa/engine.ts` | QaEngine.prepare/retrieveOnly/answer | ADAPT | REUSEcorealone ขาด scope/policy/budget/settings; ห้าม redesignranking/grounding | Ollama/embeddings/backend/RAG/renderer | runtimecontextandcontrolseams | coverage/cache/repairs/clarify | HIGH | V05,V06,V07,V09,V11,V12 | E12; M L1–237 |
| AI02 | M | `apps/ai-service/src/modules/chat-pipeline.ts` | ChatPipeline.chat/constructor | ADAPT | KEEPselector/defaultconstructor ยังดึง inline/cloud; needslocaldispatch/decisionmapping | QaEngine/tools/façade | explicit local path/profile/decisionenvelope | MCPcompat/diagnostics | HIGH | V01,V05,V07,V14 | E11; M L1–154 |
| AI03 | M | `apps/ai-service/src/modules/embeddings/index.ts` | EmbeddingsService | ADAPT | REUSE alone มี Gemini และไม่รับ parent deadline; keepBGEidentity/cachemath | Ollama/BGE/fingerprint | local-onlyIOandcancellation | cold refresh/sharedwaiters/vector reuse | HIGH | V05,V10,V11,V12 | E27; M L1–128 |
| AI04 | M | `apps/ai-service/src/modules/llm/ollama-client.ts` | OllamaClient.generateJson | ADAPT | REUSE alone60stimeout ไม่ respectPbudget; schemaJSONParsechecksneeded | Qwen/Ollama/fetch | remaining budget/signal/shapevalidation | planner/selectorquality/truncation | HIGH | V05,V12,V15 | E26; M L1–22 |
| AI05 | M | `apps/ai-service/src/modules/guardrails/index.ts` | GuardrailService/containsSecret | ADAPT | KEEPcloudkeycatalog ไม่ futurelocal; preservegenericsecret/actionchecksandpolicycoverage | request/evidence/profile | localconfigcleanup+safe output gatecooperation | false positives/custom rules | MEDIUM-HIGH | V05,V06,V07,V09 | E30; M L1–131 |
| AI06 | M | `apps/ai-service/src/modules/rag/document-chunker.ts` | chunkKnowledgeDocuments/deterministicUuid | REUSE | same blobP; no algorithm changejustified | crypto/text | none | stableIDs/hash/reuse | LOW | V10,V11 | E32; M L1–211 |
| AI07 | M | `apps/ai-service/src/modules/rag/vector-document.builder.ts` | buildProductKnowledgeDocument/KBbuilder | REUSE | preservestatictext/live factseparation | activeexports/chunker | no initial algorithm change | numericfactsneedSQLBE07 | MEDIUM | V09,V10 | E33; M L1–94 |
| AI08 | M | `apps/ai-service/src/modules/retrieval/index.ts` | retrieveDocuments/RRF/corpusIndex | REUSE | preserveweights/ranks/tenant-beforestats | BM25/cosine/ICU | none | ranking/confidencesignals | MEDIUM | V06,V10,V15 | E29; M L1–114 |
| AI09 | M | `apps/ai-service/src/modules/retrieval/bm25.ts` | tokenize/Bm25Index | REUSE | ThaiICU/SKU/normalizationexisting | Intl.Segmenter/Node | none | Thaiquality/corpusstatistics | MEDIUM | V10 | E29; M L1–56 |
| AI10 | M | `apps/ai-service/src/modules/mcp/context.ts` | buildVectorDocumentsFromContext | REUSE | QAusesbuilderwithoutSDK; scopecheckedbeforeuse | staticbuilders/chunker | noneforauthorizedsnapshot | storedmergeidentityifinlinekept | MEDIUM | V06,V10,V11 | E33; M L1–69 |
| AI11 | M | `apps/ai-service/src/modules/qa/grounding.ts` | bindClaims/renderCatalogRow | REUSE | exactsource binding/canonicalevidenceno algorithm change | evidence/claims | none | renderer/repairacceptance | HIGH preservation | V09,V10 | E34; M L1–21 |
| AI12 | M | `apps/ai-service/src/modules/qa/customer-renderer.ts` | renderCustomerRow/renderCustomerAnswer | ADAPT | REUSE aloneignoresPpreferences; facts/quoteintegritymustremain | bound claims/rows/profilepresentation | boundedpresentationandcertaintyhandling | style/clarification/completeanswers | HIGH | V07,V09,V14 | E34; M L1–90 |
| AI13 | M | `apps/ai-service/src/modules/qa/fallback.ts` | permitsNameSearchFallback | REUSE | boundedASTfallbackpreservesquerysemantics | pgsql-ast-parser | none | emptynameSQLrecovery | MEDIUM | V05,V08,V09 | E34; M L1–22 |
| AI14 | M | `apps/ai-service/src/modules/mcp/server.ts` | createMcpServer/handleMcpRequest | UNDECIDED | protocol capabilitydecision ก่อนลบ SDKclosure | SDK/tools/resources | noneuntilPart5 | external MCP clients/auth | MEDIUM | V14 | E14; M L1–49 |
| AI15 | M | `apps/ai-service/src/modules/mcp/tools.ts` | McpToolRegistry | UNDECIDED | QAdoesnotneedprotocolbutapp/pipelineeagerimportregistry | tools/embeddings/façade | local-onlyadaptifretained | SDKtests/oldtoolconsumers | MEDIUM | V01,V14 | E14; M L1–92 |
| AI16 | M | `apps/ai-service/src/modules/mcp/resources.ts` | readResource/templates | UNDECIDED | samecapabilitypreservationdecision;ไม่ blindremove  | SDK/context/merchantScope | noneuntildecision | protocol/privacy | MEDIUM | V06,V14 | E14; M L1–45 |
| AI17 | M | `apps/ai-service/src/experiments/qa/dataset.ts` | qaCases/gold | REUSE | keephistoricalgold/held-out; appendintegrationcasesseparately | fixtureidentities | noneexistinggold | qualitycomparability | LOW | V15 | E42; M L1–86 |
| AI18 | M | `apps/ai-service/src/experiments/qa/grading.ts` | gradeAnswer/retrievalMetrics | REUSE | don'tweakenqualitygatesforpassrate | QaAnswer/dataset | noneunlesscontractchangesrequireexplicitadapter | quality metrics/provenance | MEDIUM | V15 | E42; M L1–92 |
| AI19 | M | `apps/ai-service/src/experiments/qa/run.ts` | main/captureCodeManifest | ADAPT | KEEPold fixtures/auth/paths ไม่ตรง P/combinedsource | isolatedDB/localmodels/manifest | newauthorizedharness/provenance | resultscomparability/files | MEDIUM | V11,V15 | E42; M L1–269 |
| AI20 | M | `apps/ai-service/src/experiments/qa/load.ts` | loadrunner/telemetry | ADAPT | KEEPoldcontext/cancellation/configunrepresentative | runutilities/models | authorizedboundedload+coldwarmclassification | hardware/latencyclaims | MEDIUM | V12,V15 | E42; M L1–197 |
| AI21 | M | `apps/ai-service/src/modules/retrieval/knowledge-index.ts` | KnowledgeIndex | DEFER | utility ไม่ใช่ QaEnginecache; noprimaryindexreplacementneeded | retrievalexport | none | avoidduplicatecachearchitecture | LOW | V10,V11ifused | E29; M L1–42 |
| AI22 | M | `apps/ai-service/src/modules/intent-classifier/index.ts` | IntentClassifier | DEFER | inline/toolsuse; notQAplannerreplacement | registry | retainuntilMCPdecision | oldtool/greetingtests | LOW | V05,V14ifused | E32; M L1–90 |
| AI23 | M | `apps/ai-service/src/modules/memory/index.ts` | MemoryService | DEFER | emptyloader; noapprovedpersistent memoryfeature | tools | none | memorysettingtruthfulness | LOW | V07 | E32; M L1–5 |
| AI24 | M | `apps/ai-service/src/modules/confidence/index.ts` | ConfidenceService | UNDECIDED | inlineheuristicnotQAbinary; don'tsubstituteorsilentlyremoveprotocol capability | intent/chunks/threshold | semanticsdecisionbeforeport | audits/thresholdtests | MEDIUM | V05,V07,V13 | E31; M L1–69 |
| AI25 | M | `apps/ai-service/src/app.ts` | createApp/authorized/chat | ADAPT | KEEPdevfallback/schema/dispatcherdoesn'tpreservePsecurity/deadlines | ChatPipeline/Zod/MCP | localentry+scopedcontract/auth/errorcontrol | SDK/startup/clientacceptance | HIGH | V01,V05,V06,V12,V14 | E10; M L1–84 |
| AI26 | M | `apps/ai-service/src/index.ts` | envloader/listen | ADAPT | REUSEenvloadbutPproductioncredentialpolicy/startupvalidationmissing | createApp/config | explicitlocalstartupvalidation | Dockerhealth/liveness | MEDIUM | V01,V13 | E10; M L1–51 |
| AI27 | M | `apps/ai-service/src/types/ai-contract.types.ts` | request/response/profile | ADAPT | KEEPcopiesomitPprofile/execution; optionaltypesnotruntimeguarantee | schema/APIcopy | targetedcontractalignment | alltests/renderer/callbacks | HIGH | V01,V05,V07 | E03; M L1–306 |
| AI28 | M | `apps/ai-service/src/modules/mcp/schemas.ts` | chatSchema/settingsSchema/assertMerchantContext | ADAPT | KEEPstripsrequiredPfields/sizepolicy; schemaauthorityneeded | Zod/contracts | validatedenvelopewithscope/profile/budget | tools/HTTPcompat | HIGH | V05,V06,V07 | E14; M L1–103 |
| AI29 | M | `apps/ai-service/src/modules/qa/backend.ts` | HttpKnowledgeBackend | ADAPT | KEEPmerchantID+beareronlynotexecutionauthorization/noaggregatecancel | internalAPI/token/jobcontext | scopedcallbackheaders/remaining budget/errors | QAindex/SQLrepair/freshness | HIGH | V06,V11,V12 | E13; M L1–27 |
| AI30 | M | `apps/ai-service/src/modules/rag/index.ts` | RagService | REUSE | modeadapterexisting; don'tchangetopK/rankingwithoutneed | retrievalcore | noneinitial | quality/modebehavior | MEDIUM | V10,V15 | E33; M L1–29 |
| AI31 | M | `apps/ai-service/src/modules/evaluation/index.ts` | EvaluationService | DEFER | inlineutilitynotofflinegradingorQAacceptanceauthority | tools | none | avoidfalsequalityclaims | LOW | V05ifused | E32; M L1–12 |
| AI32 | M | `apps/ai-service/src/modules/context-builder/index.ts` | ContextBuilder | DEFER | aggregationutilitynotrequirednew framework | tools | none | SDKcapabilityclosure | LOW | V14ifused | E32; M L1–19 |
| RM01 | P+M | `apps/ai-service/src/modules/llm/gemini-client.ts` | GeminiClient/extractGeminiText | REMOVE | KEEP ขัด Full Local; coordinatedcallerreplacement ก่อนลบ | LLMfaçade/behavior tests | removeGoogleAIHTTPclient | entry/shapeextracttests | HIGH ifearly | V01,V05 | E26; P L1–164; M L1–184 |
| RM02 | P+M | `apps/ai-service/src/modules/llm/index.ts` | LlmReplyService/providerdispatch | REPLACE | KEEPcloudimports/OpenAIreserved ผิด future; directQA/localdispatcher แทน | index/chatpipeline | noactivecloudselector | fallback/diagnostics/registry | HIGH | V01,V05,V13 | E26; P L1–65; M L1–72 |
| RM03 | P | `apps/ai-service/src/modules/openai-client/index.ts` | OpenAiClientStub | REMOVE | KEEPobsoletecloudstub; ต้องตัด Pindeximports ด้วย | Pindex/health | removeunusedcloudplaceholder | compile/config/docs | MEDIUM | V01,V05 | E26; P L1–9 |
| RM04 | P | `apps/ai-service/src/modules/embeddings/index.ts` | Gemini EmbeddingsService | REPLACE | KEEP ไม่สร้าง BGEvectors และผูก Gemini; localservice แทน | Pindex/RAG/sync | switchembeddingimplementation | vectoridentity/cold index | HIGH | V10,V11,V12 | E27; P L1–323 |
| RM05 | P | `apps/ai-service/src/index.ts` | customMCP/buildAiChatResponse | REPLACE | KEEP monolithretainscloud/inline; preserveauth/budget/policyseamsseparately | alllegacyAIimports | localentryreplacement | tools/health/tests | HIGH | V01,V05,V12,V14 | E10; P L1–947 |
| RM06 | P | `apps/ai-service/src/modules/rag/index.ts` | weightedRagService | REPLACE | KEEPasprimarywouldnotpreserveMretrieval; nojustificationdualtuning | legacyindex/fallback | Mcoreasprimarycandidate | rankingtests/quality | HIGH | V05,V10,V15 | E33; P L1–255 |
| RM07 | P | `apps/ai-service/src/modules/rag/vector-document.builder.ts` | numericproductbuilder | REPLACE | KEEPvolatileprice/stockchunks ขัด static index/liveSQLdesign | chunker/embedding | staticbuilder+live hydrate | contenthash/reindex/fallback | HIGH | V09,V10 | E33; P L1–103 |
| RM08 | P | `apps/ai-service/src/modules/vector-store/index.ts` | VectorStoreClient | REMOVE | KEEPunusedwrites เพิ่ม closure; candidateonlyifinline/storagedecisionremovesall callers | legacyindex/internalAPI | retireclientnotdeleteDBrows | grants/indexcleanup | MEDIUM conditional | V06,V10 | E33; P L1–76 |
| RM09 | M | `apps/ai-service/src/modules/vector-store/index.ts` | syncDocuments | UNDECIDED | QAdoesn'tcallbutinline/SDKcapabilitymayrequire; noearlyremoval | ChatPipeline.inline | noneuntilstorage/inlinechoice | persistenceprotocol | MEDIUM | V05,V06,V10 | E33; M L1–70 |
| RM10 | M | `apps/ai-service/src/modules/chat-pipeline.ts` | inlineblock/constructorfields | UNDECIDED | REMOVE candidateonlyafterMCP/inlinepreservationdecision; KEEP unchangedcloudclosurestillinvalid | app.tools/façade/registry | ifretiredadaptDIandroutes | SDK/tools/regression | HIGH | V01,V05,V14 | E11; M L1–154 |
| RM11 | P | `apps/ai-service/src/modules/mock-ai-reply/index.ts` | MockAiReplyService | REPLACE | KEEPoldenginefallbacknotsameMgrounding; retainintentgoldandrequiredsafeUX | legacyindex/façade | localfixed/verifiedfallbackbydecision | merchantfallbackquality | HIGH | V05,V07,V09 | E34; P L1–170 |
| RM12 | P | `apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts` | trustedcatalogfallback | DEFER | portableknown-vsunknownalgorithm; cleanupnotbeforefallbackdecision | oldmockreply | noneuntilreplacementproven | fallbackregression | MEDIUM | V09 | E34; P L1–77 |
| RM13 | M | `apps/ai-service/src/modules/mock-ai-reply/index.ts` | MockAiReplyService | UNDECIDED | QAindependentbutregistrytoolneedsit; checkMCP consumerbeforeREMOVE | registry/inline | noneuntildecision | mocktoolcompat | MEDIUM | V05,V14 | E34; M L1–164 |
| RM14 | P+M | `apps/ai-service/src/modules/llm/llm.types.ts` | provider/result/inputtypes | ADAPT | KEEPcloudliteral/interfacesstaleafterreplacement; retainlocaltelemetrymeaning | façade/consumer/tests | local-onlytypescoordinatedwithcontracts | compile/metadata | MEDIUM | V01,V13 | E26; P L1–35; M L1–28 |
| IN01 | P | `Dockerfile` | buildstages | ADAPT | KEEPbuildmustincludecombineddeps/client; don'tcopyMNode20wholesale | root/lock/packages | minimalbuildcontext/ordering | deployimages/rollback | MEDIUM | V01,V13 | E35; P L1–52 |
| IN02 | P | `docker-compose.yml` | AI/API/services/env | ADAPT | KEEPnoOllamaconnectivity/cloudvars; retainPports/DBsplit/maintenanceinit | localmodels/tokens/API | localsettings/privatecallbacknetwork | startupcycles/grants/modelavailability | HIGH | V01,V12,V13 | E35; P L1–170 |
| IN03 | P | `.env.example` | AIenvironmentexample | ADAPT | KEEPcloudvariablesmisleadfull-local config; preserveidentity/LINEkeys | runtimeconsumers | local-onlyAIexamples | operatorsetup/docs | MEDIUM | V01,V13 | E35; P L1–46 |
| IN04 | P | `docs/deployment/runtime.env.example` | deploymentenvcatalog | ADAPT | KEEPcloudAIkeysafterremovalstale; preserveOAuth/keyring/DB | Compose/runbooks | localmodel/scopedauthconfig | deploymenterrors | MEDIUM | V01,V13 | E35; P L1–44 |
| IN05 | P | `apps/api/prisma/provisioning/api-runtime-grants.sql` | runtimeprivileges | ADAPT | KEEPcurrentlyinsufficientsettings/activationandnewtrigger/audit | actualrole/DDL/invoker functions | explicitminimalprivileges | FAQ/importfailures/security | HIGH | V02,V03,V11,V14 | E39; P L1–18 |
| IN06 | M | `scripts/setup-local-models.ps1` | daemon/modelsetup | ADAPT | REUSE alonehostassumptions/notimmutablemodelidentity; requiredeploymentdecision | Ollama/Qwen/BGE | localreadiness/configprovenance | cold start/concurrency | MEDIUM | V13,V15 | E35; M L1–24 |
| IN07 | P | `apps/ai-service/package.json` | dependencies/scripts | ADAPT | KEEPmissingMZod/parser/optionalSDK; removeobsoletebuildtargetsafterclosure | chosenAIentry/lock | minimumlocaldependencyunion | strict build/tests | MEDIUM | V01,V14 | E36; P L1–22 |
| IN08 | P | `apps/api/package.json` | dependencies/scripts | ADAPT | KEEPmissingSQLparser/scripts; preserveplatformdeps | compiler/Prismaclient/Ptests | addparser/new testregistration | lock/build/OAuth/import | MEDIUM | V01,V08 | E36; P L1–64 |
| IN09 | P | `packages/config/src/index.ts` | envKeys/envExample | ADAPT | KEEPcloudkeys/diagnosticcatalogstale; notactualauthorityalone | appenvreaders | removeAIcloudcatalog/addlocalnames | docs/buildconsumers | LOW-MEDIUM | V01,V13 | E40; P L1–87 |
| IN10 | P | `pnpm-lock.yaml` | resolveddependency graph | ADAPT | KEEPnotresolveaddedpackages; MwholelocklosesPpackages | manifests/pnpm9.12 | plannedminimalresolutionupdate | frozenDockerbuild/nativepackages | MEDIUM | V01 | E36; P L1–4208 |
| IN11 | P | `package.json` | rootbuild/devscripts | KEEP | existingworkspaceordercanremain; onlyadjustifnew testentryneedsit | shared/config/API/AI/Web | noneinitial | crossappcompileddefaults | LOW | V01 | E36; P L1–23 |
| IN12 | P+M | `tsconfig.base.json` | strictES2022 | KEEP | samebaseconfig; nostrictnessrelaxationjustforport | TypeScript | none | compilequality | LOW | V01 | E36; P L1–11; M L1–11 |
| IN13 | P | `packages/shared/src/index.ts` | domainenums/User/AiResponse | KEEP | preservePextendedChannelStatus/nullableemail; don'treplacewitholderM | sharedconsumers | noneunlesscontractdecisionexplicit | platformtypes/build | LOW | V01 | E40; P L1–193 |
| IN14 | M | `apps/ai-service/package.json` | SDK/Zod/parserresolutions | REUSE | referenceonlyselectedrequireddepsnotwhole workspace overwrite | Mentry/tests | portchosenlocaldependenciesIN07 | lockresolution | MEDIUM | V01,V14 | E36; M L1–26 |
| IN15 | M | `docker-compose.yml` | originallocalruntime configuration | DEFER | useasevidencenotportglobalLINE/adminDB/all-interfaceports | Mhostmodels | nooriginalconfigcopy | avoidplatformsecurityregression | LOW change | V13 | E35; M L1–173 |
| IN16 | P | `apps/web/package.json` | frontenddependencies/scripts | KEEP | noengine-specificnewwebdependencyrequired | Next/React/PUItests | none | UIpreservation | LOW | V01,V02 | E36; P L1–39 |
| IN17 | P | `apps/ai-service/src/request-budget.ts` | RequestBudget/operationControl | REUSE | reusePbudgetconcept/controlhelpersinsidefuturelocalappwithnecessaryMcalladaptation | AbortSignal/timing | preserveboundedworkinvariants | AIcoverage/stagebudgets | MEDIUM | V12 | E28; P L1–56 |
| IN18 | P | `apps/ai-service/src/service-auth.ts` | configuredServiceToken/authmiddleware | REUSE | preservefailclosedauthinMentryratherthandevfallback | productiontokenpolicy | trustedserviceboundary | operationalroutes/startup | HIGH preservation | V01,V06,V13 | E39; P L1–31 |
| IN19 | P | `apps/ai-service/src/service-token-policy.ts` | productioncredentialpolicy | REUSE | preservedistinctstrongpurposes; noproviderdependency | APIcopypolicy | startupchecks | deploymentconfiguration | HIGH preservation | V01,V06 | E39; P L1–18 |
| IN20 | P | `apps/api/src/auth/internal-service.guard.ts` | InternalServiceGuard | KEEP | classguardbeforeDTOvalidationretained; scopesN01additional | service-tokenhelper | nonecore | callbacks/authordering | HIGH preservation | V06 | E39; P L1–11 |
| IN21 | P | `apps/api/src/auth/service-token.ts` | configuredServiceToken/tokencheck | KEEP | missingcredentialfailsclosed | productionpolicy | none | API-toAIandcallbacks | HIGH preservation | V06 | E39; P L1–18 |
| IN22 | P | `apps/api/src/auth/service-token-policy.ts` | servicepurposepolicy | KEEP | keepAPI/AIpolicyparity | AIpolicycopy | none | startup/tests | HIGH preservation | V01,V06 | E39; P L1–18 |
| IN23 | P | `apps/api/src/prisma/prisma.service.ts` | PrismaService/runtime-rolecheck | KEEP | rejectprivilegedruntime; MdefaultadminURLnotadopted | API_DATABASE_URL/role | noneunlessread-onlyclientdecision | query/trigger/auditprivileges | HIGH preservation | V11 | E39; P L1–21 |
| IN24 | P | `apps/api/src/main.ts` | bootstrap/ValidationPipe | KEEP | Pvalidation/rawbody/servicepolicystartupretained | Nest/AppModule | noneinitial | allroutevalidation | HIGH preservation | V01,V02,V04 | E37; P L1–39 |
| IN25 | P | `apps/api/src/app.module.ts` | AppModuleregistrations | ADAPT | KEEPneedsnewboundaryprovidersviamodules; don'tdropPmodules | existing+localintegrationmodules | minimalDIregistration | startup/health/routes | MEDIUM | V01,V13 | E37; P L1–90 |
| N01 | CONCEPTUAL | `apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts` | executionauthorizationboundary | ADD | KEEP/REUSEservice beareronlycan'tbindjob/epoch/policy; mayextendexistingguardinstead | Pjob/channel/DB/token | newrequest-scopedcallbackcheck | allreads/revocation/cache | CRITICAL | V06,V07,V12,V14 | E06,E19,E21,E39; §12; conceptual; not an existing source file |
| N02 | CONCEPTUAL | `apps/api/src/modules/merchant-ai-settings/ai-runtime-policy.ts` | canonicalruntime policy | ADD | existingresolveronlyexportflags; AST/cache/outputoperationsneedsharedauthority; preferexistingresolverifclean | normalized profile/plan/sourcepolicy | policybinding/revision/hashdecision | SQL/RAG/renderer/custom rules | CRITICAL | V06,V07,V09,V11 | E18,E07,E12; §11–12; conceptual; not an existing source file |
| N03 | CONCEPTUAL | `apps/ai-service/src/modules/qa/merchant-presentation.ts` | profilepresentationpolicy | ADD | MrendererignoresPstyle; authored templatesneedseam; mayadaptcustomer-rendererinstead | bound claims/profile/validator | boundedname/pronoun/tone/lengthbehavior | grounding/quote/clarify | HIGH | V07,V09,V14 | E18,E34; §11; conceptual; not an existing source file |
| N04 | CONCEPTUAL | `apps/api/src/modules/ai-integration/ai-decision-coordinator.ts` | decision-ticket-reservationcoordination | ADD | MstandalonetransactionconflictsPownedJob; addresponsibilitynotnecessarilynewfile | Pchannel/epoch/DB/Msafety | logical decision/owned notificationtransaction | race/crash/resume | CRITICAL | V04,V06,V14 | E19,E25; §15; conceptual; not an existing source file |
| N05 | CONCEPTUAL | `apps/ai-service/src/execution-control.ts` | requestbudget/cancellationcontext | ADD | Mclientslackparent control; canreusePrequest-budgetfileinsteadofduplicate | Pbudget/HTTP/Mclients | sharedremaining budget/signal | coldcache/pendingwork/repairs | HIGH | V12,V15 | E04,E12,E26–E28; §16; conceptual; not an existing source file |
| N06 | CONCEPTUAL | `apps/api/prisma/migrations/<approved_new_revision_migration>/migration.sql` | additiverevisionmigration | ADD | Pmissingrevision; don'trewriteexistingmigrationhistory; exactnameundecided | P full schema/MDDL/grants | revisiontable/triggers/backfillafterreview | FAQ/import/client/rollback | HIGH | V03,V11 | E02,E09; §10; conceptual; not an existing source file |
| N07 | CONCEPTUAL | `apps/api/tests/local-ai-compatibility.test.cjs` | cross-systemregressionharness | ADD | branchsuitesalonecannotprovecombinedpolicies/races; canextendexistingtestswithoutnewfile | authorizedlocalfixtures/contracts | controlledintegrationassertions | releasegates/provenance | MEDIUM | V02–V15 | E42; §18; conceptual; not an existing source file |
| TS01 | P | `apps/ai-service/scripts/ai-behavior.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT local path; REMOVE CANDIDATE only extractor-only cloud assertions; keep behavior gold | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V05,V10 | E42; P L1–285 |
| TS02 | P | `apps/ai-service/scripts/deadline-pipeline.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT local IO mocks; preserve deadline/disconnect/no-late-work invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V12 | E42; P L1–199 |
| TS03 | P | `apps/ai-service/scripts/fallback-diagnostics.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT portable unknown/zero/catalog/errors; REMOVE CANDIDATE only Gemini-specific transport assertions after replacements | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V05,V09,V13 | E42; P L1–218 |
| TS04 | P | `apps/ai-service/scripts/merchant-policy.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT Gemini prompt checks to local presentation; preserve all disabled-capability/fallback assertions | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V07,V09 | E42; P L1–48 |
| TS05 | P | `apps/ai-service/scripts/service-auth.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT operational route inventory; retain fail-closed/distinct-token assertions | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V06,V13 | E42; P L1–56 |
| TS06 | P | `apps/api/tests/catalog-parser.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V11 | E42; P L1–92 |
| TS07 | P | `apps/api/tests/deadline-pipeline.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V04,V12 | E42; P L1–98 |
| TS08 | P | `apps/api/tests/generation-diagnostics.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V13 | E42; P L1–48 |
| TS09 | P | `apps/api/tests/latest-messages.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V04,V06 | E42; P L1–85 |
| TS10 | P | `apps/api/tests/merchant-activation-db.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V04,V06,V14 | E42; P L1–116 |
| TS11 | P | `apps/api/tests/merchant-activation.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V04,V06,V14 | E42; P L1–119 |
| TS12 | P | `apps/api/tests/merchant-ai-settings-db.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V02,V07,V11 | E42; P L1–89 |
| TS13 | P | `apps/api/tests/merchant-ai-settings.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V02,V07,V11 | E42; P L1–102 |
| TS14 | P | `apps/api/tests/merchant-line-configure.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V04,V06,V14 | E42; P L1–341 |
| TS15 | P | `apps/api/tests/onboarding-db.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V11 | E42; P L1–73 |
| TS16 | P | `apps/api/tests/onboarding.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V11 | E42; P L1–166 |
| TS17 | P | `apps/api/tests/phase-b-db.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V04,V06,V14 | E42; P L1–273 |
| TS18 | P | `apps/api/tests/phase-b.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V04,V06,V14 | E42; P L1–162 |
| TS19 | P | `apps/api/tests/phase-cd-db.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V04,V06,V14 | E42; P L1–287 |
| TS20 | P | `apps/api/tests/phase-cd.test.cjs` | static test declarations / assertions / fixtures | ADAPT | KEEP alone ไม่ครอบคลุม local envelope/races; ปรับ provider/schema fixtures แต่คง invariants | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V04,V06,V14 | E42; P L1–124 |
| TS21 | P | `apps/api/tests/store-information-db.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V11 | E42; P L1–71 |
| TS22 | P | `apps/api/tests/store-information.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V11 | E42; P L1–127 |
| TS23 | P | `apps/api/tests/tenant-security-db.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V04,V06 | E42; P L1–191 |
| TS24 | P | `apps/api/tests/tenant-security.test.cjs` | static test declarations / assertions / fixtures | KEEP | รักษา platform/tenant assertions; เพิ่ม trigger-grant cases แยกตาม V IDs | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V04,V06 | E42; P L1–123 |
| TS25 | P | `apps/web/tests/ai-context-interactions.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–127 |
| TS26 | P | `apps/web/tests/ai-context-ui.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–4 |
| TS27 | P | `apps/web/tests/dashboard-interactions.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–54 |
| TS28 | P | `apps/web/tests/dashboard-model.test.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–20 |
| TS29 | P | `apps/web/tests/dashboard-owner-ui.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–4 |
| TS30 | P | `apps/web/tests/latest-messages-api.test.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–34 |
| TS31 | P | `apps/web/tests/latest-messages-ui.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–229 |
| TS32 | P | `apps/web/tests/line-webhook-url.test.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–29 |
| TS33 | P | `apps/web/tests/merchant-activation-api.test.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–21 |
| TS34 | P | `apps/web/tests/merchant-line-api.test.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–89 |
| TS35 | P | `apps/web/tests/onboarding-ui.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–600 |
| TS36 | P | `apps/web/tests/responsive-ui.cjs` | static test declarations / assertions / fixtures | KEEP | คง UI/client behavior ไม่ต้องเพิ่ม engine dependency | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | LOW change | V02,V03,V04,V07 | E42; P L1–167 |
| TS37 | M | `apps/ai-service/scripts/ai-behavior.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT local path; REMOVE CANDIDATE only extractor-only cloud assertions; keep behavior gold | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V05,V10 | E42; M L1–200 |
| TS38 | M | `apps/ai-service/scripts/customer-renderer.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT profile/unknown-fact cases; keep exact binding and canonical fact assertions | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V07,V09 | E42; M L1–120 |
| TS39 | M | `apps/ai-service/scripts/qa-engine.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT new execution/policy context mocks; keep original planner/selector/binding cases | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V05,V07,V09,V11,V12 | E42; M L1–565 |
| TS40 | M | `apps/ai-service/scripts/qa-experiment.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT local authorized fixture/provenance; do not rewrite held-out gold | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V12,V15 | E42; M L1–217 |
| TS41 | M | `apps/ai-service/scripts/qa-grounding.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT profile/unknown-fact cases; keep exact binding and canonical fact assertions | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V07,V09 | E42; M L1–15 |
| TS42 | M | `apps/ai-service/scripts/qa-load.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT local authorized fixture/provenance; do not rewrite held-out gold | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V12,V15 | E42; M L1–63 |
| TS43 | M | `apps/ai-service/scripts/retrieval.test.cjs` | static test declarations / assertions / fixtures | REUSE | รักษา BM25/Thai/SKU/RRF/identity math regression | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V06,V10,V11 | E42; M L1–113 |
| TS44 | M | `apps/ai-service/scripts/safety.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT local profile/policy/entry; preserve injection/confidence/MCP assertions if protocol retained | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V05,V06,V07,V14 | E42; M L1–257 |
| TS45 | M | `apps/api/scripts/ai-safety.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT transaction/owned reservation fixtures; unchanged transition would conflict | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V06,V14 | E42; M L1–141 |
| TS46 | M | `apps/api/scripts/readonly-query.test.cjs` | static test declarations / assertions / fixtures | ADAPT | ADAPT role/auth/schema fixtures; preserve compiler allow/reject tests | compiled module/contracts + test-specific DB/HTTP/browser fixtures | future fixture/import/assertion treatment; no execution now | regression gate for linked V scenarios | MEDIUM; avoid weakened assertions | V06,V08,V09,V11 | E42; M L1–220 |
| DC01 | P | `README.md` | current setup/runtime claims | ADAPT | KEEP cloud/default workflow claims stale after local migration | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E35,E40; P L1–194 |
| DC02 | P | `docs/architecture/mcp-phase-2.md` | MCP/AI architecture description | ADAPT | KEEP old custom/cloud pipeline description not future behavior | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E10,E40; P L1–109 |
| DC03 | P | `docs/architecture/repo-structure.md` | module/route structure | ADAPT | KEEP misses added callbacks/decision boundary; update only actualfuturestructure | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E40; P L1–107 |
| DC04 | M | `docs/architecture/qa-system.md` | QA algorithm/runtime documentation | ADAPT | REUSE algorithm explanation; revise auth/budget/policy/fact semantics to chosen implementation | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E12,E41; M L1–520 |
| DC05 | M | `docs/architecture/retrieval-index.md` | RAM/revision/retrieval design | ADAPT | REUSE math; document actualidentity/freshness/storagedecision rather than stale assumptions | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E29,E41; M L1–54 |
| DC06 | M | `docs/experiments/qa-validation-final-20261005.md` | historical validation report | KEEP | preserve historical provenance; never rewrite old measurements as new results | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E41; M L1–282 |
| DC07 | P | `docs/deployment/final-line-rollout.md` | LINE rollout/runbook | ADAPT | KEEP channel controls; local readiness/decision/failure/rollback instructions change | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E35,E19; P L1–198 |
| DC08 | P | `docs/architecture/merchant-ai-activation.md` | activation/readiness documentation | ADAPT | KEEP DBreadiness semantics; distinguish model readiness and policy revocation | chosen source/config/contracts; historical metadata where applicable | future documentation accuracy; existing study reports never modified | operator assumptions / review / maintenance | LOW code / MEDIUM misleading guidance | V01,V13,V15; source-to-doc review | E21,E40; P L1–48 |
| RM15 | P | `apps/ai-service/src/types/ai-contract.types.ts` | legacy HTTP/profile/provider types | ADAPT | KEEP old copies would drift from API/Mruntime; preserve profile/budget invariants in selected contract | APIcopy/AIentry | align selected contract or retire duplicate after caller migration | renderer/tests/diagnostics | HIGH | V01,V05,V07,V12 | E03; P L1–317 |
| RM16 | P | `apps/ai-service/src/modules/prompt-manager/index.ts` | PromptManager | REPLACE | KEEP old prompt not QA planner/selector contract; preserve subordinate merchant rules requirements | legacyindex/Geminiinput | replace active prompt call graph only after local flow ready | custom rules/style/general fallback | HIGH | V05,V07,V09 | E26; P L1–30 |
| RM17 | P | `apps/ai-service/src/modules/guardrails/index.ts` | mock GuardrailService | REPLACE | KEEP always-allowed guard not equivalent Mprotection; local guards replace | legacyindex/mocktools | actual input/context/output gates | false-positive/unsafe-output behavior | HIGH | V05,V07,V09 | E30; P L1–9 |
| AI33 | P | `apps/ai-service/src/modules/merchant-policy/index.ts` | merchantBehaviorInstruction/resolveMerchantFallback/applyMerchantOutputPolicy | ADAPT | REUSE alone insufficient: no-admin-routing statement and old generation fallback differ from actual handover; preserve settings distinctions | profile/QA presentation/decision | select portable policy behavior; no unsupported routing claims | fallback/style/grounding | HIGH | V07,V09,V14 | E18; P L1–40 |
| IN26 | M | `packages/config/src/index.ts` | legacy env catalog | DEFER | do not port globalLINE/cloud catalog over P; required local names derive actualMclients | Pconfig/localAIconsumers | no wholesale reuse | avoid config drift | LOW | V01,V13 | E40; M L1–66 |
| TS47 | P+M | `apps/ai-service/scripts/ai-behavior.test.cjs` | extractGeminiText-only test declarations | REMOVE CANDIDATE | cloud-only extractor assertion unnecessary after caller removal; other same-file RAG/tenant/greeting tests retained | removedGeminiClient/imports | retire only obsolete assertion/import | prevent accidental deletion of portable behavior cases | MEDIUM | V01,V05,V10 | E42; P L1–285; M L1–200 |

Planning inventory: 211 responsibility entries; 188 distinct existing paths across P/M (same path may differ by branch); 7 conceptual paths. Treatments: KEEP 88, ADAPT 72, REUSE 17, UNDECIDED 7, DEFER 8, REMOVE 3, REPLACE 8, ADD 7, REMOVE CANDIDATE 1. This is not a changed-file count; KEEP/DEFER/UNDECIDED entries are not approved edits.

### C01–C32 traceability

| Finding | Impact IDs | Coverage / analysis |
|---|---|---|
| C01 | PT07, PT08, PT09, PT10, PT11, PT12, IN20 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C02 | PT01, PT02, PT03, PT12, PT15, PT18, PT20, PT26 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C03 | BE01, BE02, AI01, AI02, AI25, AI28 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C04 | BE01, AI01, AI03, AI04, AI29, IN17, N05 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C05 | PT24, PT26, PT41, BE03, BE04, BE05, AI01, AI12, AI28, N01, N02, N03 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C06 | DB01, DB02, BE03, AI01, N06, IN05 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C07 | BE03, BE04, BE11, BE13, BE14, AI29 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C08 | BE07, BE08, BE11, IN08, AI13 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C09 | DB01, DB03, BE07, BE08, AI12 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C10 | DB01, DB02, DB03, DB04, DB05, DB06, IN23 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C11 | DB03, DB04, BE03, BE10 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C12 | BE03, DB03, RM08, RM09 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C13 | AI03, RM04, IN06 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C14 | AI06, AI07, AI10, RM07 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C15 | BE02, BE03, BE07, AI12, AI27, RM15 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C16 | PT20, PT22, BE03, AI07 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C17 | PT18, PT13, BE03, AI07 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C18 | AI01, AI03, AI06, AI08, AI09, AI10, AI21 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C19 | AI01, AI02, AI24, BE02, BE09 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C20 | BE09, BE10, AI25, AI28, N04 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C21 | BE06, BE10, N04, PT32 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C22 | PT27, PT28, PT29, PT30, PT31, PT35, IN02, IN15 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C23 | BE06, BE10, N04, PT35 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C24 | BE03, BE06, AI01, AI12 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C25 | BE06, BE02, AI02, RM14, IN09 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C26 | IN18, IN19, IN20, IN21, IN22, AI25, AI29, N01 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C27 | IN05, DB01, DB02, BE10, IN23 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C28 | IN01, IN02, IN07, IN08, IN10, IN11, IN12, IN14, IN16 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C29 | RM01, RM02, RM03, RM04, RM05, RM14, AI03, IN03, IN04, IN09 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C30 | TS01, TS47, N07, AI17, AI18, AI19, AI20 | §18 V01–V15; TS01–TS47 ครอบคลุมทั้ง inventories และ N07 cross-system tests |
| C31 | PT33, AI26, IN02, IN06, N05 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |
| C32 | AI02, AI14, AI15, AI16, RM05, RM10, IN14 | รายละเอียด treatment/propagation/validation ใน rows ข้างบนและ domain sections §5–18 |

### B01–B11 traceability / assessment

| Blocker | Priority | Related C findings | Impact IDs | Assessment / next decision |
|---|---|---|---|---|
| B01 | CRITICAL | C05,C07,C08,C18,C26 | BE03, BE04, BE05, BE07, AI01, N01, N02 | field adapter alone insufficient; callback/query/cache/output enforce same trusted policy; approval D03–D04 |
| B02 | CRITICAL | C06–C10,C27 | DB01, DB02, BE03, BE04, BE07, BE08, IN05, N06 | missing closure must be additive atop P; no M schema wholesale; D05–D06 |
| B03 | CRITICAL | C20–C24 | BE06, BE09, BE10, N04 | direct transition verified conflict; evaluate H-A/H-B/H-C; D11 |
| B04 | CRITICAL | C11,C12,C22 | DB03, DB04, PT27, PT31, PT35, BE03, N01 | KEEP P tenant/channel/vector invariants; no global LINE or owner-reassign upsert |
| B05 | HIGH | C04,C23,C31 | BE01, AI01, AI03, AI04, AI29, IN17, N05 | T-A minimum boundedness; T-B conditional cold evidence; D12 |
| B06 | HIGH | C09,C15,C17,C20 | BE03, BE07, BE08, AI11, AI12 | NULL/currency/count/completeness rules before factual release; D08 |
| B07 | HIGH | C05,C19,C24 | PT24, PT26, PT41, BE05, AI01, AI12, AI33, N03 | no silent settings reduction; style/source binding tension/general_knowledge undecided; D03,D09–D10 |
| B08 | HIGH | C13–C18,C29 | AI03, AI06, AI07, AI08, DB01, DB02, RM04 | local vectors only, RAM candidate; persistence conditional; D07,D13 |
| B09 | MEDIUM | C26–C28 | IN01, IN02, IN05, IN06, IN07, IN08, IN10 | minimum manifest union/exact grants/runtime validation; D17 |
| B10 | MEDIUM | C19,C24,C25 | BE06, BE09, AI02, RM14, IN09 | local trace codes/source/decision vs old provider semantics; D09 |
| B11 | MEDIUM | C30–C32 | N07, AI17, AI18, AI19, AI20 | all validation future work; historical results insufficient; D17 |

## 20. Minimum-impact Alternatives

### 20.1 Backend composition comparison

A/B/C ตรงกับ§8 ไม่รวม “แทน P backend ทั้งหมด” ซึ่งไม่ใช่ viableminimum-impact candidate Ratings ด้านล่างเป็น RECOMMENDATION ที่อธิบาย relativecost/risk จาก dependencies ไม่มีชั่วโมงหรือเปอร์เซ็นต์

| Criterion | A Reuse M modules + adaptations | B P boundaries + selected M cores/adapters | C Port behaviors into P services |
|---|---|---|---|
| Existing code preservation | HIGH — M classes คงมาก แต่ Pexport/settings/LINE ยังต้องรักษา | HIGH — P authority และ M algorithms คง แก้ seams | MEDIUM — P คง แต่ Mlogic ถูก copy/rewrite บางส่วน |
| Affected module scope | MEDIUM–HIGH — MAPIclasses+PDI/LINE/policy/AI | MEDIUM — integration/internal/LINE/AI/runtime, same unavoidableboundaries | HIGH — logic กระจายใน Pservices/tests มากขึ้น |
| Platform regression risk | HIGH ifclassreplacement กว้าง; MEDIUM เมื่อ targeted | LOW–MEDIUM — publicplatformsurface คง; trigger/decision ยังต้อง test | MEDIUM — modifiedPservices เพิ่ม responsibility |
| AI capability regression | MEDIUM — reusecores แต่ interfaces/policy เปลี่ยน | LOW–MEDIUM — cores คง; deadline/settings อาจลด coverage ต้อง eval | HIGH — omission ของ repair/binding/canonical facts ง่าย |
| Security implementation gap | HIGH — Mauth/globalassumptions ต้องแก้หลายจุด | MEDIUM — Pguards/identity คง; scope gate ยัง ADD จำเป็น | MEDIUM–HIGH — Pboundary ดี แต่ copylogic อาจลืม rechecks |
| Data integrity risk | MEDIUM–HIGH — ห้าม copyMvectorupsert/schema | MEDIUM — additiveDB/decisioncoordination, existingFK คง | MEDIUM — transactioncomposition ยังเปลี่ยน |
| Factual correctness impact | MEDIUM — NULL/currency/completeness แก้ไม่ว่าทางใด | MEDIUM — samefactdecisions, corebinding คง | HIGH — customnormalization/rendering อาจ drift จาก M |
| Dependency complexity | MEDIUM — Mserviceclosure ต้อง port ครบ | MEDIUM — adapters ต้องไม่ duplicatepolicystack/cache | HIGH — behaviorcopies+old/newownership ปะปน |
| Maintainability burden | MEDIUM — recognizeM modules แต่ Pdifferencespersist | LOW–MEDIUM — oneauthority/onealgorithmcore, namedseams | HIGH — scatteredport ต้อง synctest/changes ด้วยมือ |
| Test reusability | HIGH — Munitfixtures ใกล้ต้นฉบับ | HIGH — M core tests+Pboundarytests คง; ADDcrosssystem | MEDIUM — Mtests ต้อง retarget หลาย class |
| Relative effort | MEDIUM–HIGH — adaptingsecurity/DI ไม่หาย | MEDIUM–HIGH — unavoidablegaps ยังต้องทำ แต่ไม่ rewritealgorithms | HIGH — behaviorport ตรวจ completeness ยาก |
| Rollback complexity | MEDIUM — application+newcallbacks/additiveDB | MEDIUM — disablelocalpath,retainadditiveDB/audit; no cloudrollback | HIGH — logic แทรก P กว้าง,revert อาจกระทบ platform |

Candidate B ร่วมกับ A เฉพาะส่วนที่ P ไม่มี เป็น minimum-impact candidate สำหรับ Part5 ไม่ใช่ final architecture ข้อได้เปรียบมาจากการคง authority เดิมและ reusealgorithm ไม่ได้มาจากสมมติว่า adapter แก้ security/policy ได้อัตโนมัติ (E04–E14,E18–E25)

### 20.2 Boundary-specific candidates and tradeoffs

| Boundary | Alternatives considered | Recommended candidate for consideration | Relative impact and justification / unresolved prerequisite |
|---|---|---|---|
| UI/platform | keep P / copy Mmock / redesign | KEEP P | LOWcodechange/HIGHpreservation; newreadinessorchangedsettingsUX ยัง UNDECIDED |
| Cloud removal | early coordinatedcut / controlledreplacementstages | B controlledstages with cloud runtimeoff and finalzerocloudgate | MEDIUMcoordinationvsHIGHcoupledregressionearlycut; no cloud fallback inanyapprovedfinalpath |
| Contract | adapter / extension / versioned | extensioncandidate ifinternalcallersknown; versioningifexternalconsumer evidence | MEDIUMvsHIGHdualcontractscope; cannotstriprequiredpolicy/deadlinefields |
| Backend | A/B/C§8 | B + selectedA | MEDIUM–HIGHnecessaryseamwork; lowestunnecessaryrewrite |
| Authorization | livejobscope / signedscope+livechecks / registry | livejobor signed+livechecks | MEDIUM–HIGHsecuritywork unavoidable; standalonebearerLOWcodebutinsufficient |
| Settings | promptonly / conservativegates+presentation / newsemanticredactionengine | preservePconservativegates+boundedpresentation | MEDIUMtargetedadaptation; promptonlyHIGHleakrisk; finerredactionHIGHnewalgorithmrisk |
| DB | addrevision+targetedgrants / replaceschema / new vector DB | additivePfoundation | LOWDDLscope(knowledgeentity)butHIGHprivilege/invalidationvalidation; noexactmigrationdiffyet |
| Embedding storage | RAM / persistedprimary / combined | RAMcandidatefirst; combinedconditionalonevidence | LOWstoragechange/MEDIUMcoldrisk; persistentprimaryHIGHlifecyclechange |
| SQL | reusecompiler+adaptservice / rewritedialect / ignoreunknown | reusecore+explicitfact semantics | MEDIUMservicechange; noarithmeticgrammarupgradejusttofixaggregates |
| Handover | H-Aowned reservation / H-Bsendfirst / H-Cdurableoutbox | H-Acandidate | MEDIUM–HIGHtransactionchange; fewernew runtimepiecesbutcrashproofstillrequired |
| Execution | T-Adeadline / T-Bwarm / T-Casync / increasetimeoutonly | T-Aminimum; T-Bifmeasuredcoldneed | MEDIUM–HIGHpropagation; HIGHqualitycoverageuncertaintyuntilmeasurements |
| MCP SDK | preserveprotocol / removeprotocolbutkeepQA / splitdeployment | UNDECIDED untilcapabilityconsumerinventory | KEEPprotocolMEDIUMdependencyadaptation; removalmayHIGHcapabilityloss; noextramicroservicejustified |
| Test/eval | retainbothinvariants / rewritegold / historicalpassesonly | keep/reuse/adapt+addcrosssystem | MEDIUM–HIGHtestwork justified; goldrewrite/historical-onlynotvalidation |

Counts ที่เชื่อถือได้เป็น **planning inventory** ใน§19 ไม่ใช่ finalchangedfilecount: Pweb130/API141/AI31 vs Mweb49/API73/AI52; commonalgorithmblobidentities ตรวจแล้วใน Part3; 52platformKEEPentries เป็นตัวอย่าง files ที่ระบุ exactpath รวม AI/backend/config/test/documentresponsibilities แยกกัน บาง file มีหลาย responsibilityentries จึงห้ามนำ rowcount ไปอ้าง changedfiles/modules หรือ estimationhours Counts ของ register ที่ validate จริงอยู่ท้าย§19/§24

Rollbackconstraint ร่วม: กลับ lastvalidatedlocalimage หรือ pauseAI, preserveplatform/inbound/audit/tickets/additiveDB; ไม่กลับ cloudinference; snapshot/vectorcacheinvalidate เมื่อ identity เปลี่ยน;ไม่ undoexternalLINEdelivery จาก DBrollback ไม่มี rollback ดำเนินการในงานนี้

## 21. Consolidated Risk Register

Likelihood เป็น source-conditionedassessment ไม่ใช่ frequency ที่วัด: VERIFIED ON DIRECT COMPOSITION=เกิดจาก controlflow เมื่อทำ directcomposition นั้น, CONDITIONAL=เกิดเมื่อ trigger เงื่อนไข, UNVERIFIED=ต้อง runtimeevidence ทุก mitigation เป็น options ไม่ได้ implement

| Risk ID | Related Compatibility Finding | Description / evidence class | Severity | Likelihood | Affected Components | Mitigation Options | Residual Risk | Required Evidence |
|---|---|---|---|---|---|---|---|---|
| R01 | C05,C07,C08,C18 | VERIFIED incompatibility: callbackSQL/RAGbypassPdisabledcaps | CRITICAL | CONDITIONALonbackendflag+unguardedcallbacks | BE03–BE07,AI01 | trustedruntime policy/AST/source/cache/outputgates | freeprose/historycanencodeforbiddenfacts | V06,V07,normalizedpolicytests |
| R02 | C26,C22 | integration-induced: serviceauthmistakenfortenantauthority | CRITICAL | CONDITIONAL | N01,AI29,BE04 | job-boundauthorization+current epoch/revision/relationshipchecks | replay/misconfiguredendpointbypass | negativeHTTPtestsallcallbacks |
| R03 | C12 | VERIFIED existingMsourceweakness: globalvectorIDupsertcanreassignmerchant/source | CRITICAL | CONDITIONALonservicecaller/syncuse | BE03,RM09 | retainPownedsourceimmutableupdates; disableunusedsyncsurfacebydecision | unmanagedlegacyvectors/dataquality | Pvectorimmutabilitytests+dataaudit |
| R04 | C21,C23 | VERIFIED compositionconflict: transitionblocksPownedJobnotification | HIGH | VERIFIED ON DIRECT COMPOSITION | BE06,BE10,N04 | H-A/H-B/H-Cwithowned reservation | crash/provideruncertainty | V14transaction/crashmatrix |
| R05 | C11,C10 | integration-induced: schema/DIreplacementlosesPnullableOAuth/proofs/FKs | CRITICAL | CONDITIONALonwholesaleport | DB01–DB06,PT07–PT35 | additive-onlyfoundation+modulewhitelist | legacyNOTVALIDrowsremain | fullschema/migrationdiff+V02–V04 |
| R06 | C27 | EXISTING P grantsgap + integrationtriggerprivileges | HIGH | CONDITIONALonexact grantdeployment | IN05,DB02,PT20,PT41 | exactminimalgrants/invoker functiontests | DBactualgrantsunknown | V03,V11,V14exact role |
| R07 | C04,C28 | VERIFIED sourcebudgetmismatch; latecomputeaftertimeout | HIGH | CONDITIONALoncold/slow/queue/repair | AI01–AI04,AI29,BE01 | propagatedbudget/signal/admissionandlate-resultrejection | abortdoesnotundoDB/networkwork | V12,currentcold/warmmetrics |
| R08 | C15,C09 | INFERRED factualrisk: NULLreserved→knownavailable / partial SUM | HIGH | CONDITIONALonnullablevariants | BE07,AI12 | explicitcertainty/completenesswithgoldcases | missingdomaincurrency/unknownrules | D08+V09 |
| R09 | C09,C20 | INFERRED wrongentity/count/mixed currency/LIMITpartialanswers despitebinding | HIGH | CONDITIONALonqueryplan/corpus | BE08,AI01,AI11–AI12 | queryintent/completeness/entityvalidation; don'tweakenbinding | groundingdoesnotprovecompleteanswer | held-outmulti-variant/compoundgold |
| R10 | C13,C14 | VERIFIED vectoridentitymismatch; same JSON/UUIDreusedincorrectly | HIGH | CONDITIONALonlegacyreuse | AI03,AI06–AI10 | re-embedlocal/exactidentity/noincompatiblestalevector | modelaliasmutable | modeldigest/provenance+V10 |
| R11 | C18,C06 | INFERRED snapshotrevisionrace/cachepolicycontamination | HIGH | CONDITIONALonconcurrentwrites/policy change | BE03,AI01,N02 | consistent readorboundedversioncheck/currentauthonhit | churn/cold cost/eviction | V06,V11 |
| R12 | C05,C19 | VERIFIED settingsgap; INFERREDstyle changesdamagequotes/conditions/clarifycounter | HIGH | CONDITIONALonprofile/styleuse | AI01,AI12,N03 | boundedpresentation/sourceintegrity+explicit decision | language/general_knowledge tension | D03,D10,V07,V09,V14 |
| R13 | C20,C24 | EXISTING responsevalidatornotdeepvalidateallprovenance; historycanincludeundeliveredAItext | MEDIUM-HIGH | CONDITIONAL | BE09,BE03,BE06 | validatechosenresponse/sourcecontract; definehistorydeliveryeligibility | oldmessageslackcompleteprovenance | V09,V13,V14 |
| R14 | C23,C24 | integration-induced duplicates/lockdeadlocks/wrong resume | HIGH | CONDITIONALonmixedwriters/crash | N04,PT32,PT35,BE10 | singlelock order/logicalkey/ownednotice/crashpolicy | networkexactlyonceunavailable | V04,V14/lockreview |
| R15 | C25,C31 | VERIFIED observabilitygap: Ollamametadatafiltered; healthy≠model ready | MEDIUM | CONDITIONALonlocalresponse/outage | BE06,AI26,IN02 | safeprovideragnosticcodes/separatereadiness | dependencyprobe/startupcycle | V13 |
| R16 | C28,C29 | integration-induced danglingimports/cloud fallback/lockmissingplatformdeps | HIGH | CONDITIONALonearlycut/wholesalelock | RM01–RM17,IN01–IN14 | stagedclosurecleanup/frozenbuild/zero-cloudgate | offlineconfig/hiddenruntimeassumptions | V01,V05,V13 |
| R17 | C30 | UNVERIFIED currentAIquality/performance; historicaldirtysnapshotnotproof | HIGH | UNVERIFIED | AI17–AI20,TS*,N07 | provenance-controlledregression/eval/loadafterauthorization | fixturebias/hardwarevariance | V15 |
| R18 | C32 | integration-induced lossofMCPprotocol capabilitywhenremovinginline | MEDIUM-HIGH | CONDITIONALonSDKremoval | AI14–AI16,RM10 | consumerinventory/retainlocaltoolsorowner-approvedretirement | unknownclients | D14–D15,V14 |
| R19 | C16,C17 | EXISTING limitation: DRAFTpublish/storeinfoKB/scaffoldUIincomplete | MEDIUM | VERIFIED limitation; useimpactconditional | PT18–PT23,AI07 | preservehonestbehavior; scopedowner decisionifnewrepresentationneeded | answercoveragecannotbeassumed | D16,V03,V09 |
| R20 | C22,C23,C26 | UNVERIFIED productionLINEtokens/network/keyrotation/deliveryrecovery | HIGH | UNVERIFIED | PT27–PT35,BE06,IN02 | controlledintegrationenvironment/backup/recoveryvalidation | externalprovideroutcomes | V04,V14,currentdeploymentevidence |

## 22. Open Decisions for Part 5

รายการนี้คือเรื่องที่ต้องได้ Project Ownerdecision ก่อน final Target Architecture ไม่ใช่ permissionquestion ที่หยุด Part4 ทุก recommendedcandidate ยังต้องผ่าน security/factalgorithmpreservationrequirements

| Decision | Problem / alternatives | Advantages / disadvantages | Recommended candidate | Evidence / remaining uncertainty |
|---|---|---|---|---|
| D01 Contract | P adapter / extendexisting / newversion | adapterkeepscaller แต่ซ่อน semantics ง่าย; extend ลด surface แต่ต้อง requiredvalidation; versionrollback ชัดแต่ dualschema เพิ่มภาระ | extensionifknowninternalcallers; versionifexternalconsumerneed | E03–E14,C03–C05; actualclientinventoryunknown |
| D02 Integration boundary | Mtargetedmodules / Pboundaryadapters / selectivebehaviorport | Mreuse สูงแต่ต้อง securityadapt; Pboundary รักษา authority แต่ห้าม duplicatepolicy; copying เพิ่ม drift | P authority+Mcoresandtargetednewservices | E04–E09,E19,E25; exactmodule ownershipafterdesign |
| D03 Settings / policy | conservativePwithholding / typedgranularpermission / promptonly; general_knowledgeclassorchangedsemantics | coarse ปลอดภัยกว่าแต่ลด coverage; granular ดีแต่ newsemanticwork; promptonly ไม่พอ; generalanswer ต้องไม่ claimstore facts | preserveallactualcontrols/coarsegates; explicitowner decisionongeneral-language/fallbacktension | E18,E12,§11; nofullsettingsparityproven |
| D04 Callback auth | livejoblookup / signedscope+livecheck / opaquestatefulcap | liveDBsimpleauthority; signedclaims เพิ่ม audience/replaybounds แต่ key/expirywork; registrydistributedstate เพิ่ม | S-AorS-Bwithliverevocation,notbeareralone | E06,E19,E21,E39; multiinstance/deploymentunknown |
| D05 DB changes | revisionadditive / broaderintegritymigration / replaceschema | additivepreservesP; optionalFK/uniquenessneedsdataaudit; replacementdestructive | Pfoundation+requiredrevision/grants; separateoptionalhardening | E02,E09,E39; appliedDB/dataqualityunknown |
| D06 Knowledge revision | Mtriggers+consistent read / boundedversionverification / otherinvalidation | durabletriggerscoverall writers แต่ privilege/lockcost; doublechecklessDDLbutretrys/churn | reuseMrevisionconceptwithchosenconsistencymechanism | E05,E09,E12; concurrentwritecostunmeasured |
| D07 Embedding storage | RAM / persistedprimary / persistentcache+RAM | RAMclosestM แต่ cold cost; persistrestartreuse แต่ ownership/invalidationaddscomplexity | RAMfirstcandidate; combineifmeasuredneed | E02,E05,E12,E27; scale/coldmemoryunverified |
| D08 SQL fact semantics | preservePunknown / adoptexplicitnewdomainmeaning | preserveunknownavoidsfalsecertainty; changingNULL/THB/countmeaningmayimprovecoveragebutneedsmerchantcontract | explicitunknown+complete/partialaggregate/currencyrules; nozero-backfill | E03,E07,E34; reserved/currencybusinessmeaningrequiresapproval |
| D09 Confidence | QAbinaryacceptance / inlineheuristic / newcalibration | binaryfaithfulgatebutnotprobability; heuristicexistinginlinecapability; calibratedmodelrequiresnewevidence | labelQAbinarytruthfully; don'tmixthresholdsemantics; preserveinlineonlyifneeded | E11,E24,E31; consumer/UIthresholdexpectationsunknown |
| D10 Guardrails/presentation | reuseMguards+binding / addsharedoutputgate / freeformstyler | reusecorequality; addedgatefalsepositiverisk; freeformstylercanbreakbinding | conservativeinput/evidence/output policyandboundedpresentation; nofactrewriting | E12,E18,E30,E34; style/source-languagetension |
| D11 Handover ordering | H-A/H-B/H-C | stop-AIfirstsafebutneedsownednotice; sendfirsthasrace; outboxdurablebutruntimeexpansion | H-Acandidate; defineone-logical decisionanduncertaindelivery | E19,E21,E25; resume/reconciliationrequirementsunknown |
| D12 Timeout/cancel | T-A/T-B/T-C/largerAPIonly | boundedpropagationpreserveslifecyclebutcoldabstentions; warmworkextraauth; asyncchangesLINEUX | T-Aminimum/T-Bconditionalonmeasurements; noenv-onlyfix | E04,E12,E26–E28; actualmodel/corpuslatencyunknown |
| D13 Cloud removal sequence | earlycut / controlledstageswithcloud runtimeoff | earlyfewertransientfilesbutmanycoupledimports; stagedtestablebutmustnotleavecloudinfinalrelease | controlledsourcecleanupwithzero-cloudgate; rollbackpause/localonly | E10,E26–E27,E35–E36; exactimplementation sequencefuture |
| D14 Legacy Inline | retainlocalinline / retireafterconsumerreview | retentionpreservestools/testcompatbutdualpipelinecomplexity; retirementreducesclosurebutlosesdistinctheuristics/tools | UNDECIDED; do notremoveuntilcapabilities/clientsclassified | E11,E14,E31; userrequiresLocalAIcapabilitypreservation |
| D15 MCP SDK | keepprotocol / QA-onlyHTTP / separateprotocoladapter | SDKpreservesstandardclients; QA-onlysimplerbutnotcapabilityequivalent; splitserviceusuallyunnecessary | maintaincapabilityunlessownerexplicitlyretires; noextramicroservicebydefault | E10–E14; actualMCP consumersunknown |
| D16 Incompleteplatform | preserveexistingmocklimitations / targetedpublish/storeknowledge/humanconsolework | preservationminimizesregression; completionisnewproductscope | preservePhase2currentUI/scope; separatelyapproveanycompletion | E17,E20,E23,E38; intendedscopeforgapsnotprovided |
| D17 Deployment/validation | PNode/privateDBsplit+hostOllama / alternativeruntime; isolatedvalidationrequirements | Pbasepreservescontrols; actualmodelnetwork/digest/grantsneedproof; new runtimeaddsops | Pbasecandidate+explicitlocalreadiness/exact grants/futurecontrolledV01–V15gates | E35–E42; hardware/production/appliedmigrationsunknown |

ไม่ตัดสินเรื่องเหล่านี้แทนเจ้าของโครงการ และไม่เริ่มออกแบบ final Target Architecture ใน Part4

## 23. Source Evidence Register

ทุก E-ID ต่อไปนี้เป็น originaltrackedsource ที่ **P/M exact branch+commit§3** เท่านั้น Relevant function/symbol ของแต่ละ impact อยู่§19; range นับจาก Gitblob และ subranges สำคัญระบุในเนื้อหา E-IDfamily รวมหลาย file ตาม responsibility เพื่อไม่อ้าง source บน dev โดยผิด commit

| Evidence ID | Original source file | P relevant range | M relevant range | Function / symbol / evidence scope |
|---|---|---|---|---|
| E01 | original Git trees / refs / module inventories | pinned P | pinned M | ls-tree, diff, rev-parse, merge-base; no application execution |
| E02 | `apps/api/prisma/schema.prisma` | L1–742 | L1–620 | Merchant/MerchantKnowledgeRevision relation |
| E03 | `apps/api/src/modules/ai-integration/ai-contract.types.ts` | L1–218 | L1–221 | AiChatRequest/AiChatResponse/context types |
| E03 | `apps/ai-service/src/types/ai-contract.types.ts` | L1–317 | L1–306 | request/response/profile; legacy HTTP/profile/provider types |
| E03 | `apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts` | L1–40 | L1–40 | buildAiChatRequest |
| E04 | `apps/api/src/modules/ai-integration/ai-integration.service.ts` | L1–131 | L1–127 | AiIntegrationService.chat/withMerchantContext |
| E04 | `apps/api/src/modules/ai-integration/ai-integration.module.ts` | L1–10 | L1–11 | AiIntegrationModule |
| E05 | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | L1–380 | L1–390 | exports/history/settings/sync; exportKnowledgeVersion/Snapshot + legacyexports |
| E05 | `apps/api/src/modules/internal-ai/internal-ai.module.ts` | L1–14 | L1–13 | InternalAiModule |
| E06 | `apps/api/src/modules/internal-ai/internal-ai.controller.ts` | L1–63 | L1–111 | InternalAiController; knowledgeVersion/knowledgeSnapshot/query |
| E06 | `apps/api/src/modules/internal-ai/vector-sync.dto.ts` | L1–19 | — | InternalAiController routes; VectorDocumentSyncDto; ReadonlyQueryDto |
| E06 | `apps/api/src/modules/internal-ai/dto/readonly-query.dto.ts` | — | L1–11 | InternalAiController routes; VectorDocumentSyncDto; ReadonlyQueryDto |
| E07 | `apps/api/src/modules/internal-ai/readonly-query.service.ts` | — | L1–81 | ReadonlyQueryService.query/scopedRelations |
| E08 | `apps/api/src/modules/internal-ai/readonly-query.compiler.ts` | — | L1–177 | compileReadonlyQuery/aggregateOutputName |
| E09 | `apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql` | L1–756 | L1–756 | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20260923000000_google_oauth/migration.sql` | L1–25 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20260929000000_line_login/migration.sql` | L1–13 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261002000000_store_information_catalog_import/migration.sql` | L1–40 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003010000_line_credential_states/migration.sql` | L1–5 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003020000_line_credential_columns/migration.sql` | L1–7 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql` | L1–32 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql` | L1–69 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261006000000_merchant_ai_context_settings/migration.sql` | L1–39 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql` | L1–13 | — | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/migration_lock.toml` | L1–3 | L1–3 | DDL / enums / constraints / revision function/triggers; migration not executed |
| E09 | `apps/api/prisma/migrations/20261003133000_static_knowledge_revision/migration.sql` | — | L1–80 | DDL / enums / constraints / revision function/triggers; migration not executed |
| E10 | `apps/ai-service/src/index.ts` | L1–947 | L1–51 | envloader/listen; customMCP/buildAiChatResponse |
| E10 | `apps/ai-service/src/app.ts` | — | L1–84 | createApp/authorized/chat |
| E10 | `docs/architecture/mcp-phase-2.md` | L1–109 | L1–90 | documentation only — MCP/AI architecture description |
| E11 | `apps/ai-service/src/modules/chat-pipeline.ts` | — | L1–154 | ChatPipeline.chat/constructor; inlineblock/constructorfields |
| E12 | `apps/ai-service/src/modules/qa/engine.ts` | — | L1–237 | QaEngine.prepare/retrieveOnly/answer |
| E12 | `docs/architecture/qa-system.md` | — | L1–520 | documentation only — QA algorithm/runtime documentation |
| E13 | `apps/ai-service/src/modules/qa/backend.ts` | — | L1–27 | HttpKnowledgeBackend |
| E14 | `apps/ai-service/src/modules/mcp/schemas.ts` | — | L1–103 | chatSchema/settingsSchema/assertMerchantContext |
| E14 | `apps/ai-service/src/modules/mcp/server.ts` | — | L1–49 | createMcpServer/handleMcpRequest |
| E14 | `apps/ai-service/src/modules/mcp/tools.ts` | — | L1–92 | McpToolRegistry |
| E14 | `apps/ai-service/src/modules/mcp/resources.ts` | — | L1–45 | readResource/templates |
| E15 | `apps/api/src/auth/auth-session.service.ts` | L1–51 | — | AuthSessionService |
| E15 | `apps/api/src/auth/auth.controller.ts` | L1–102 | L1–32 | AuthController |
| E15 | `apps/api/src/auth/auth.service.ts` | — | L1–53 | AuthSessionService.create/profile/revoke; AuthController; GoogleAuthService/LineAuthService.start/complete; M AuthService |
| E15 | `apps/api/src/auth/google-auth.service.ts` | L1–99 | — | GoogleAuthService |
| E15 | `apps/api/src/auth/line-auth.service.ts` | L1–117 | — | LineAuthService |
| E15 | `apps/api/src/auth/auth-http.ts` | L1–31 | — | cookie/origin helpers |
| E16 | `apps/api/src/modules/merchants.module.ts` | L1–128 | L1–7 | MerchantsService/Controller |
| E16 | `apps/api/src/modules/store-information/store-information.service.ts` | L1–83 | — | StoreInformationService.authorize/saveFaqs |
| E17 | `apps/api/src/modules/onboarding/onboarding.service.ts` | L1–42 | — | OnboardingService |
| E17 | `apps/api/src/modules/onboarding/onboarding.controller.ts` | L1–42 | — | OnboardingController |
| E17 | `apps/api/src/modules/catalog-imports/catalog-imports.service.ts` | L1–205 | — | CatalogImportsService |
| E17 | `apps/api/src/modules/catalog-imports/catalog-parser.ts` | L1–155 | — | catalog parser |
| E17 | `apps/api/src/modules/store-information/store-information.controller.ts` | L1–21 | — | StoreInformationController |
| E17 | `apps/api/src/modules/store-information/store-information.dto.ts` | L1–30 | — | store DTOs |
| E17 | `apps/api/src/modules/onboarding/onboarding-status.ts` | L1–25 | — | onboarding progress helpers |
| E17 | `apps/api/src/modules/catalog-imports/catalog-imports.controller.ts` | L1–73 | — | CatalogImportsController |
| E17 | `apps/api/src/modules/catalog-imports/catalog-parser.worker.ts` | L1–8 | — | parser worker entry |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts` | L1–34 | — | MerchantAiSettings/defaults |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts` | L1–31 | — | UpdateMerchantAiSettingsDto |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts` | L1–96 | — | getSettingsForMerchant/read/update |
| E18 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts` | L1–30 | — | MerchantAiSettingsGuard |
| E18 | `apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts` | L1–24 | — | AiPolicyResolver.resolve |
| E18 | `apps/web/components/onboarding/ai-context-sections.tsx` | L1–170 | — | AiPersonalitySection/AiCapabilitiesSection/StoreRulesSection |
| E18 | `apps/ai-service/src/modules/merchant-policy/index.ts` | L1–40 | — | merchantBehaviorInstruction/resolveMerchantFallback/applyMerchantOutputPolicy |
| E19 | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | L1–268 | L1–783 | respond/ownedJob/generationMetadata |
| E19 | `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts` | L1–81 | — | LineChannelRuntimeService |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.service.ts` | L1–200 | — | MerchantLineService |
| E19 | `apps/api/src/modules/merchant-line/line-provider.adapter.ts` | L1–80 | — | LineProviderAdapter |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.controller.ts` | L1–27 | — | MerchantLineController |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.guard.ts` | L1–24 | — | MerchantLineGuard |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.dto.ts` | L1–15 | — | credential DTOs |
| E19 | `apps/api/src/modules/merchant-line/merchant-line.module.ts` | L1–14 | — | MerchantLineModule |
| E19 | `apps/web/components/onboarding/line-connection-form.tsx` | L1–298 | — | LineConnectionForm |
| E20 | `apps/web/app/dashboard/layout.tsx` | L1–25 | L1–26 | DashboardLayout |
| E20 | `apps/web/app/dashboard/page.tsx` | L1–5 | L1–110 | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/app/dashboard/settings/page.tsx` | L1–28 | L1–32 | SettingsPage |
| E20 | `apps/web/next.config.mjs` | L1–19 | L1–6 | rewrites/transpilePackages |
| E20 | `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | L1–56 | — | MerchantOwnerDashboard |
| E20 | `apps/web/lib/ai-context-settings.ts` | L1–43 | — | dashboard layouts/pages/merchant shell; settings types; rewrites |
| E20 | `apps/web/app/login/page.tsx` | L1–157 | — | LoginPage |
| E20 | `apps/web/app/merchants/page.tsx` | L1–25 | — | MerchantsPage |
| E20 | `apps/web/app/onboarding/[step]/page.tsx` | L1–42 | — | SetupStatusPage |
| E20 | `apps/web/app/dashboard/providers.tsx` | L1–53 | L1–26 | DashboardProviders |
| E20 | `apps/web/components/onboarding/ai-context-settings.tsx` | L1–96 | — | AiContextSettingsPage |
| E20 | `apps/web/app/merchants/new/create-merchant-form.tsx` | L1–58 | — | CreateMerchantForm |
| E20 | `apps/web/components/onboarding/store-information-form.tsx` | L1–123 | — | StoreInformationForm |
| E20 | `apps/web/components/onboarding/activation-page.tsx` | L1–88 | — | ActivationPage |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | L1–67 | — | MerchantActivationService |
| E21 | `apps/api/src/modules/merchant-activation/activation-readiness.ts` | L1–52 | — | loadActivationReadiness/activeAiEpoch |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | L1–23 | — | MerchantActivationGuard |
| E21 | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts` | L1–21 | — | MerchantActivationController |
| E21 | `apps/api/src/modules/merchant-activation/activation.dto.ts` | L1–26 | — | Activation DTOs |
| E21 | `docs/architecture/merchant-ai-activation.md` | L1–48 | — | documentation only — activation/readiness documentation |
| E22 | `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts` | L1–50 | L1–40 | LineWebhooksController; LineSignatureService; M LineWebhooksService.resolveLineChannelContext/processEvent/respondWithAi/replyToLine/persistAiMessage/buildRawPayload/buildMessageMetadata |
| E22 | `apps/api/src/modules/line-webhooks/line-signature.service.ts` | L1–22 | L1–41 | LineWebhooksController; LineSignatureService; M LineWebhooksService.resolveLineChannelContext/processEvent/respondWithAi/replyToLine/persistAiMessage/buildRawPayload/buildMessageMetadata |
| E22 | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | L1–268 | L1–783 | respond/ownedJob/generationMetadata |
| E23 | `apps/api/src/modules/conversations/conversations.service.ts` | L1–76 | L1–68 | ConversationsService |
| E23 | `apps/api/src/modules/conversations/conversations.controller.ts` | L1–38 | L1–22 | ConversationsController |
| E23 | `apps/web/lib/api.ts` | L1–35 | L1–30 | getLatestMessages/fetchJson |
| E23 | `apps/web/hooks/useLatestMessages.ts` | L1–42 | L1–23 | useLatestMessages |
| E23 | `apps/web/components/dashboard/LiveMessagesFeed.tsx` | L1–210 | L1–179 | LiveMessagesFeed |
| E24 | `apps/api/src/modules/ai-integration/ai-response.validator.ts` | — | L1–39 | assertAiChatResponse |
| E25 | `apps/api/src/modules/ai-integration/ai-safety.service.ts` | — | L1–81 | isAiActive/record |
| E26 | `apps/ai-service/src/modules/llm/index.ts` | L1–65 | L1–72 | LlmReplyService/providerdispatch |
| E26 | `apps/ai-service/src/modules/llm/gemini-client.ts` | L1–164 | L1–184 | GeminiClient/extractGeminiText |
| E26 | `apps/ai-service/src/modules/llm/ollama-client.ts` | — | L1–22 | OllamaClient.generateJson |
| E26 | `apps/ai-service/src/modules/llm/llm.types.ts` | L1–35 | L1–28 | provider/result/inputtypes |
| E26 | `apps/ai-service/src/modules/openai-client/index.ts` | L1–9 | — | OpenAiClientStub |
| E26 | `apps/ai-service/src/modules/prompt-manager/index.ts` | L1–30 | L1–28 | PromptManager |
| E27 | `apps/ai-service/src/modules/embeddings/index.ts` | L1–323 | L1–128 | EmbeddingsService; Gemini EmbeddingsService |
| E28 | `apps/ai-service/src/request-budget.ts` | L1–56 | — | RequestBudget/operationControl |
| E29 | `apps/ai-service/src/modules/retrieval/index.ts` | — | L1–114 | retrieveDocuments/RRF/corpusIndex |
| E29 | `apps/ai-service/src/modules/retrieval/bm25.ts` | — | L1–56 | tokenize/Bm25Index |
| E29 | `apps/ai-service/src/modules/retrieval/knowledge-index.ts` | — | L1–42 | KnowledgeIndex |
| E29 | `docs/architecture/retrieval-index.md` | — | L1–54 | documentation only — RAM/revision/retrieval design |
| E30 | `apps/ai-service/src/modules/guardrails/index.ts` | L1–9 | L1–131 | GuardrailService/containsSecret; mock GuardrailService |
| E31 | `apps/ai-service/src/modules/confidence/index.ts` | — | L1–69 | ConfidenceService |
| E32 | `apps/ai-service/src/modules/rag/document-chunker.ts` | L1–211 | L1–211 | chunkKnowledgeDocuments/deterministicUuid |
| E32 | `apps/ai-service/src/modules/intent-classifier/index.ts` | L1–90 | L1–90 | IntentClassifier |
| E32 | `apps/ai-service/src/modules/memory/index.ts` | L1–5 | L1–5 | MemoryService |
| E32 | `apps/ai-service/src/modules/context-builder/index.ts` | L1–19 | L1–19 | ContextBuilder |
| E32 | `apps/ai-service/src/modules/evaluation/index.ts` | L1–11 | L1–12 | EvaluationService |
| E33 | `apps/ai-service/src/modules/rag/index.ts` | L1–255 | L1–29 | RagService; weightedRagService |
| E33 | `apps/ai-service/src/modules/rag/vector-document.builder.ts` | L1–103 | L1–94 | buildProductKnowledgeDocument/KBbuilder; numericproductbuilder |
| E33 | `apps/ai-service/src/modules/mcp/context.ts` | — | L1–69 | buildVectorDocumentsFromContext |
| E33 | `apps/ai-service/src/modules/vector-store/index.ts` | L1–76 | L1–70 | VectorStoreClient; syncDocuments |
| E34 | `apps/ai-service/src/modules/qa/grounding.ts` | — | L1–21 | bindClaims/renderCatalogRow |
| E34 | `apps/ai-service/src/modules/qa/customer-renderer.ts` | — | L1–90 | renderCustomerRow/renderCustomerAnswer |
| E34 | `apps/ai-service/src/modules/qa/fallback.ts` | — | L1–22 | permitsNameSearchFallback |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/index.ts` | L1–170 | L1–164 | MockAiReplyService |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts` | L1–77 | — | trustedcatalogfallback |
| E35 | `Dockerfile` | L1–52 | L1–50 | buildstages |
| E35 | `docker-compose.yml` | L1–170 | L1–173 | AI/API/services/env; originallocalruntime configuration |
| E35 | `.env.example` | L1–46 | L1–38 | AIenvironmentexample |
| E35 | `docs/deployment/runtime.env.example` | L1–44 | — | deploymentenvcatalog |
| E35 | `scripts/setup-local-models.ps1` | — | L1–24 | daemon/modelsetup |
| E35 | `scripts/line-webhook-gateway.cjs` | L1–34 | — | Docker stages; Compose services/env/health/dependencies; environment examples; local-model/gateway script entry |
| E35 | `README.md` | L1–194 | L1–221 | documentation only — current setup/runtime claims |
| E35 | `docs/deployment/final-line-rollout.md` | L1–198 | — | documentation only — LINE rollout/runbook |
| E36 | `package.json` | L1–23 | L1–23 | rootbuild/devscripts |
| E36 | `apps/web/package.json` | L1–39 | L1–31 | frontenddependencies/scripts |
| E36 | `apps/api/package.json` | L1–64 | L1–39 | dependencies/scripts |
| E36 | `apps/ai-service/package.json` | L1–22 | L1–26 | dependencies/scripts; SDK/Zod/parserresolutions |
| E36 | `pnpm-lock.yaml` | L1–4208 | L1–3770 | resolveddependency graph |
| E36 | `tsconfig.base.json` | L1–11 | L1–11 | strictES2022 |
| E36 | `pnpm-workspace.yaml` | L1–3 | L1–3 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E37 | `apps/api/src/main.ts` | L1–39 | L1–38 | bootstrap/ValidationPipe |
| E37 | `apps/api/src/app.module.ts` | L1–90 | L1–75 | AppModuleregistrations |
| E38 | `apps/api/src/common/placeholders/placeholder-resource.factory.ts` | L1–132 | L1–126 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/common/placeholders/scaffold-policy.ts` | L1–15 | — | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/modules/ai-settings.module.ts` | L1–9 | L1–7 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/api/src/modules/products.module.ts` | L1–7 | L1–7 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/products/page.tsx` | L1–28 | L1–28 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/faq/page.tsx` | L1–28 | L1–28 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/handover/page.tsx` | L1–23 | L1–23 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E38 | `apps/web/app/dashboard/conversations/page.tsx` | L1–27 | L1–27 | createPlaceholderResourceModule/scaffold policy; resource module registrations; mock management pages |
| E39 | `apps/api/src/auth/internal-service.guard.ts` | L1–11 | — | InternalServiceGuard |
| E39 | `apps/api/src/auth/service-token.ts` | L1–18 | — | configuredServiceToken/tokencheck |
| E39 | `apps/api/src/auth/service-token-policy.ts` | L1–18 | — | servicepurposepolicy |
| E39 | `apps/ai-service/src/service-auth.ts` | L1–31 | — | configuredServiceToken/authmiddleware |
| E39 | `apps/ai-service/src/service-token-policy.ts` | L1–18 | — | productioncredentialpolicy |
| E39 | `apps/api/src/security/credential-cipher.service.ts` | L1–68 | — | CredentialCipherService |
| E39 | `apps/api/src/prisma/prisma.service.ts` | L1–21 | L1–9 | PrismaService/runtime-rolecheck |
| E39 | `apps/api/src/prisma/runtime-role.ts` | L1–5 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E39 | `apps/api/prisma/provisioning/api-runtime-grants.sql` | L1–18 | — | runtimeprivileges |
| E39 | `apps/api/scripts/test-activation-db.cjs` | L1–49 | — | configuredServiceToken/InternalServiceGuard/production credential policy; CredentialCipherService; PrismaService/runtime role/grants/test role |
| E40 | `packages/shared/src/index.ts` | L1–193 | L1–189 | domainenums/User/AiResponse |
| E40 | `packages/config/src/index.ts` | L1–87 | L1–66 | envKeys/envExample; legacy env catalog |
| E40 | `docs/architecture/repo-structure.md` | L1–107 | L1–39 | documentation only — module/route structure |
| E41 | `outputs/qa-validation-final-20261005/metadata.json` | — | L1–102 | HISTORICAL EVIDENCE — historical metadata/code manifest/validation report (HISTORICAL EVIDENCE) |
| E41 | `outputs/qa-validation-final-20261005/code-manifest.json` | — | L1–350 | HISTORICAL EVIDENCE — historical metadata/code manifest/validation report (HISTORICAL EVIDENCE) |
| E41 | `docs/experiments/qa-validation-final-20261005.md` | — | L1–282 | HISTORICAL EVIDENCE — historical validation report |
| E42 | `apps/api/scripts/readonly-query.test.cjs` | — | L1–220 | static test declarations / assertions / fixtures |
| E42 | `apps/api/scripts/ai-safety.test.cjs` | — | L1–141 | static test declarations / assertions / fixtures |
| E42 | `apps/api/scripts/qa-api-integration.cjs` | — | L1–346 | static test declarations/assertions/fixtures; qaCases; experiment/load entry (not executed) |
| E42 | `apps/ai-service/scripts/qa-engine.test.cjs` | — | L1–565 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/safety.test.cjs` | — | L1–257 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/retrieval.test.cjs` | — | L1–113 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/customer-renderer.test.cjs` | — | L1–120 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/src/experiments/qa/dataset.ts` | — | L1–86 | qaCases/gold |
| E42 | `apps/ai-service/src/experiments/qa/run.ts` | — | L1–269 | main/captureCodeManifest |
| E42 | `apps/ai-service/src/experiments/qa/load.ts` | — | L1–197 | loadrunner/telemetry |
| E42 | `apps/ai-service/scripts/merchant-policy.test.cjs` | L1–48 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-activation-db.test.cjs` | L1–116 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/tenant-security.test.cjs` | L1–123 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/deadline-pipeline.test.cjs` | L1–98 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/src/experiments/qa/grading.ts` | — | L1–92 | gradeAnswer/retrievalMetrics |
| E42 | `apps/ai-service/scripts/ai-behavior.test.cjs` | L1–285 | L1–200 | static test declarations / assertions / fixtures; extractGeminiText-only test declarations |
| E42 | `apps/ai-service/scripts/deadline-pipeline.test.cjs` | L1–199 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/fallback-diagnostics.test.cjs` | L1–218 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/service-auth.test.cjs` | L1–56 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/catalog-parser.test.cjs` | L1–92 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/generation-diagnostics.test.cjs` | L1–48 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/latest-messages.test.cjs` | L1–85 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-activation.test.cjs` | L1–119 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-ai-settings-db.test.cjs` | L1–89 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-ai-settings.test.cjs` | L1–102 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/merchant-line-configure.test.cjs` | L1–341 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/onboarding-db.test.cjs` | L1–73 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/onboarding.test.cjs` | L1–166 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-b-db.test.cjs` | L1–273 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-b.test.cjs` | L1–162 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-cd-db.test.cjs` | L1–287 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/phase-cd.test.cjs` | L1–124 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/store-information-db.test.cjs` | L1–71 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/store-information.test.cjs` | L1–127 | — | static test declarations / assertions / fixtures |
| E42 | `apps/api/tests/tenant-security-db.test.cjs` | L1–191 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/ai-context-interactions.cjs` | L1–127 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/ai-context-ui.cjs` | L1–4 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/dashboard-interactions.cjs` | L1–54 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/dashboard-model.test.cjs` | L1–20 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/dashboard-owner-ui.cjs` | L1–4 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/latest-messages-api.test.cjs` | L1–34 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/latest-messages-ui.cjs` | L1–229 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/line-webhook-url.test.cjs` | L1–29 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/merchant-activation-api.test.cjs` | L1–21 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/merchant-line-api.test.cjs` | L1–89 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/onboarding-ui.cjs` | L1–600 | — | static test declarations / assertions / fixtures |
| E42 | `apps/web/tests/responsive-ui.cjs` | L1–167 | — | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/qa-experiment.test.cjs` | — | L1–217 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/qa-grounding.test.cjs` | — | L1–15 | static test declarations / assertions / fixtures |
| E42 | `apps/ai-service/scripts/qa-load.test.cjs` | — | L1–63 | static test declarations / assertions / fixtures |

E01: git ls-tree/diff/module registration ใช้ยืนยัน absence/identity/counts; schema comparisonnormalizedwhitespace ไม่ได้ executePrisma E09มี SQLmigrations ครบ; E42เป็น staticdeclarations/fixtures ไม่ใช่ test execution NewN-paths เป็น CONCEPTUAL ไม่อ้างว่ามี source; rationale มาจาก existingboundary หลักฐานตาม row และ sections11–16

Historicaloutputs/docs ใช้เป็น HISTORICAL EVIDENCE เท่านั้น ไม่ใช้ archivedimplementationoverlay เป็น authority บทสรุปแนะนำทั้งหมดเป็น RECOMMENDATION; source facts ไม่รับรอง installedversions/modelweights/runtimebehavior

## 24. Final Read-only Verification

ตรวจหลังสร้างเนื้อหา/register และปรับรูปแบบแล้ว เปรียบเทียบ baseline ที่เก็บใน memory:

| Check | Observed result |
|---|---|
| Branch / HEAD | dev / 8e7a82eae0c9605663dcd97252e715fb7b19459b คงเดิม |
| Git refs | ทั้ง 12 refs ตรง full refname/object ID ก่อนงาน รวม local/remotes 9 และ client-managed codex refs 3; ไม่มี fetch/ref mutation |
| Git index | ทั้ง 389 ls-files --stage entries ตรง baseline; staged diff ว่าง |
| Tracked application/schema/migration/docs/AGENTS.md | git diff --name-status ว่าง ไม่มี tracked source changes |
| Part 1 SHA-256 | DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE ตรงก่อนงาน |
| Part 2 SHA-256 | B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160 ตรงก่อนงาน |
| Part 3 SHA-256 | 57760072FD052CB8947AF7641FB3077833A6B07128813FEEA7F9A5D610F49DBE ตรงก่อนงาน |
| Existing untracked work | 01/02/03 คงเดิม ไม่ได้สร้างใหม่ใน Part 4 |
| Only newly created file | docs/rebuild-study/04_IMPACT_ANALYSIS.md |
| Planning coverage | 24 required sections; 211 impact IDs, 32 C mappings, 11 B mappings; V01–V15 future validation; 20 risks; 17 open decisions |
| Register inventory | 188 distinct existing paths across the two branches; 7 conceptual paths; responsibility entries may share a path and do not equal changed-file count |
| Source-path verification | Every non-conceptual impact file exists at the stated pinned P/M commit; relevant source ranges recorded; conceptual paths are not claimed to exist |
| Execution | tests/builds/install/migration/inference/model download/Docker/production/external services = 0 |
| Limits | Installed runtime, current model weights/digests, quality/performance, applied DB migrations/grants and live delivery remain UNVERIFIED |

Client-managed refs recorded before/after (same object for all three):

```text
refs/codex/turn-diffs/captures/1795812248572/856c6a1e-f530-456a-838d-6b735864633f/base 1829a9e5c18977ce9d957b8aeb8e58da84a4350f
refs/codex/turn-diffs/captures/1795812248572/895c511d-317f-4bb7-9e52-1b3317327264/base 1829a9e5c18977ce9d957b8aeb8e58da84a4350f
refs/codex/turn-diffs/checkpoints/9def68d00fecef4232d71205000efb43/13ab8de7b38fc7325bc42dfcb9aa2652/1795811172970/dfb55b56-bb11-4248-a40a-865986b2c4bf 1829a9e5c18977ce9d957b8aeb8e58da84a4350f
```

Final Git status:

```text
?? docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md
?? docs/rebuild-study/02_MCP_SOURCE_ANALYSIS.md
?? docs/rebuild-study/03_COMPATIBILITY_ANALYSIS.md
?? docs/rebuild-study/04_IMPACT_ANALYSIS.md
```

Part 4 introduces only the fourth line. No existing report, application file, schema, migration, AGENTS.md, Git ref or index entry was changed. No temporary/helper/generated artifacts, commit, push, branch switch or worktree were created.

จบที่ **Part 4 Impact Analysis** เท่านั้น ข้อเสนอเป็น planning candidates ไม่ใช่ final architecture approval และยังไม่เริ่ม Part 5 หรือ implementation



