# Chatto Rebuild — Part 05: Target Architecture & Technical Blueprint

## 1. Executive Summary

สถาปัตยกรรมที่แนะนำคือ **คง P Web/NestJS/PostgreSQL เป็น platform authority และใช้ M Backend QA เป็น primary chat engine** ผ่าน /mcp/chat ที่มี runtime schema ชัดเจน ใช้ Ollama/Qwen3.5:9b และ BGE-M3/1024 พร้อม RAM index เดิม เก็บ MCP SDK, tools ทั้ง 10 และ resources/templates ทั้ง 5 โดยแยก protocol façade ออกจาก legacy inline chat engine

A01–A11 และ PD01–PD04 เป็น APPROVED REQUIREMENT ตามคำขอรอบนี้ ส่วน contract discriminator, execution model, authorization gateway, shared validation library, transaction details และ timing parameters ในเอกสารเป็น **PROPOSED DESIGN** จนเจ้าของโครงการอนุมัติ ไม่มีส่วนใดถูก implement แล้ว

แบบที่แนะนำมี Backend-issued execution capability พร้อม durable job binding และ live checks ทุก callback/final use; AI ไม่มี DB credentials; policy เดียวคุม SQL/RAG/history/cache/output; General Knowledge เป็น local response class แยก ไม่ใช่ fallback จาก failed merchant lookup; H-A transaction บันทึก logical decision/ticket/transition/owned notification reservation ร่วมกัน โดยไม่อนุญาต AI ทั่วไปใน human-owned conversations

Initial database proposal เพิ่ม MerchantKnowledgeRevision และ execution state ที่มี lifetime/ownership ชัดเจน พร้อม logical decision key ใน audit การ reuse event/audit JSON อย่างเดียวได้รับการพิจารณาแต่ไม่เป็น preferred design สำหรับ execution หลาย purpose และหลาย process จำนวน target models จึงยังไม่ใช่ข้อเท็จจริงที่รับรองว่าเท่ากับ 31 ต้องยืนยัน D05 และ migration validation ก่อน

Initial 20s baseline เป็น **งบสำหรับออกแบบและทดลอง** ไม่ใช่ SLA: แนะนำแบ่ง AI work/decision/delivery ด้วย absolute deadlines, bounded admission และ retain capacity เมื่อการหยุดงาน downstream ยังไม่ยืนยัน การล้มเหลวคืน deterministic safe response/handover หรือ suppress delivery ตาม authority ห้าม cloud fallback และห้าม rollback ไป cloud inference

Part 6 จะใช้ blueprint นี้ได้ต่อเมื่อ technical approvals/blockers ใน §30 ชัดเจน รวม General Knowledge residual semantic risks, MCP client authentication/consumer inventory, fact completeness และ cold-path performance เอกสารออกแบบเสร็จไม่ได้แปลว่า integration blockers ถูกแก้ใน runtime

## 2. Inspection Metadata and Source Baselines

| Item | Baseline |
|---|---|
| Date/timezone | 28 พฤศจิกายน 2026 / Asia/Bangkok |
| Workspace | C:\Users\User\Chatto-AI-Commerce-Assistant-1 |
| Current branch / HEAD | dev / 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| P | feature/multi-tenant @ d936580c06f7af8ef27fc14da7c57a2edf5a28e7 |
| M | feature/mcp-confidence-guardrail @ 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| Source refs | origin/feature/multi-tenant และ origin/feature/mcp-confidence-guardrail ตรง pinned hashes; ไม่มี local feature heads สองชื่อนี้; ไม่ fetch |
| Existing work | untracked reports 01–04; no tracked/staged diff; index 389 entries; refs ทั้งหมด 12 เก็บใน memory |
| Reference reading | อ่าน Part 1–4 ครบในบริบทการศึกษาต่อเนื่องนี้ รวม appendices/registers; hashes ยืนยันเอกสารเดิมไม่เปลี่ยน |
| Source verification this part | original M tools/resources/SDK, schemas, renderer/binding และ P normalized settings ตรวจซ้ำ; critical lifecycle/query/budget facts ใช้ pinned blobs ที่ตรวจใน Parts 3–4 |
| Output conflict | 05_TARGET_ARCHITECTURE.md ยังไม่มี ก่อนสร้าง |
| Execution | ไม่มี source edits/build/tests/install/migration/inference/Docker/network/private credential reads |

P/M และ E-IDs ทุกแห่งหมายถึง exact branch/hash ข้างบน; §31 มี file/symbol/line ranges ไม่อ้าง source บน dev หรือ previous integration derivatives Source refs ไม่ยืนยัน server-side remote heads ปัจจุบัน

| Reference report | SHA-256 before task |
|---|---|
| 01_MULTI_TENANT_SOURCE_ANALYSIS.md | DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE |
| 02_MCP_SOURCE_ANALYSIS.md | B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160 |
| 03_COMPATIBILITY_ANALYSIS.md | 57760072FD052CB8947AF7641FB3077833A6B07128813FEEA7F9A5D610F49DBE |
| 04_IMPACT_ANALYSIS.md | 99B6DB98FEC8DDAF9705DFF6D23159F509C4BDEBD7174191001BAA912BA1BECC |

Evidence labels: VERIFIED SOURCE FACT, APPROVED REQUIREMENT, PROPOSED DESIGN, CONDITIONAL DESIGN, HISTORICAL EVIDENCE, UNVERIFIED ใช้แยกชั้นความมั่นใจ Technical choice ที่ไม่มี owner approval ใช้ PROPOSED แม้จะเป็น recommended architecture หนึ่งเดียว ไม่ถือ Part 4 recommendation ว่าถูก implement แล้ว

## 3. Approved Architecture Principles

ทุกแถวต่อไปนี้ APPROVED REQUIREMENT จากคำขอ Part 05 ไม่ใช่การอนุมานจาก source

| ID | Constraint | Architecture disposition |
|---|---|---|
| A01 | Complete P frontend/UI/UX | KEEP ทุก route/form/layout/assets/current API consumers; no model/SQL/secret UI |
| A02 | P Backend/DB foundation | P auth, ownership, LINE, settings, activation, migrations คงไว้ |
| A03 | M Backend QA primary | one primary chat orchestrator; not an automatic inline fallback |
| A04 | Zero cloud AI | no reachable Gemini/OpenAI generation/embeddings/fallback; rollback local-only |
| A05 | Ollama/Qwen3.5:9b/BGE-M3 | preserve initial client options/model baseline; actual digest suitability UNVERIFIED |
| A06 | Existing M RAM index initially | retain chunking/dense/BM25/RRF; no pgvector/new vector DB |
| A07 | Preserve MCP protocol | SDK Streamable HTTP + all original tools/resources retained with authorization |
| A08 | Preserve merchant settings | profile, permissions, rules, fallback, activation separated; no silent loss |
| A09 | NestJS authority | resolves identity/relationships/policy/data, issues execution scopes, authorizes final send |
| A10 | No scope expansion | no publish workflow, payments/orders/subscriptions/inventory mutation/new agent console |
| A11 | Preserve regression/eval | keep held-out gold and P/M invariants; add integration cases, no weakened assertions |

## 4. Approved Product Decisions

| ID | Approved requirement | Target rule |
|---|---|---|
| PD01 | Separate authorized Local General Knowledge | Backend pre-authorizes response class only when fallback=general_knowledge and request is conservatively eligible; no merchant callbacks/history/custom-rule facts in that model context; QA failure never upgrades to general |
| PD02 | Evaluate inline retirement, preserve MCP | tools/resources live in façade over local services; retire only whole-chat inline orchestration after consumer evidence; protocol and deterministic tools remain |
| PD03 | Preserve DRAFT/ACTIVE | imports remain DRAFT; active products+variants only; controlled ACTIVE test fixtures; no publishing feature |
| PD04 | Authored presentation vs evidence | merchant preferences apply to authored labels/templates; exact source quotations and canonical values/conditions unchanged; no post-binding free LLM rewriting or translation subsystem |

Fallback preference ไม่ override security: handoff_immediately ไม่ตอบสาระอัตโนมัติก่อน bounded handover notice; notify_and_handoff ใช้ fixed uncertainty notice; general_knowledge ต้องเป็นคำถามทั่วไปที่ได้รับอนุญาตแยก Clarification เป็น decision คนละชนิดกับ general answer/handover

## 5. Architecture Scope and Invariants

PROPOSED DESIGN: preserve three apps, shared/config packages, PostgreSQL and one existing Ollama runtime; add responsibilities within these apps, not new microservices/databases/frameworks.

Invariants:

- Backend identities come from P session/member or verified channel/inbound records. Merchant UUID/request ID/service bearer alone never authorizes a tenant operation.
- Required security/profile/deadline fields reject on absence/mismatch/unknown schema; do not strip/downgrade.
- AI receives opaque execution capability through transport configuration, never into planner/selector/model prompts, history, tool outputs or logs.
- Policy identity, activation epoch, credential revision and knowledge revision are separate. Current-state validation precedes data disclosure, cached evidence use, final decision and send.
- Tenant/policy restrictions apply to all AST uses, unstructured facts, cached evidence and MCP supplied contexts. Query syntax safety alone is insufficient.
- Every merchant factual claim has an authorized source/row. General answers explicitly lack merchant fact authority.
- One accepted logical decision per LINE inbound event/message identity; one matching notification reservation; no exactly-once network claim or automatic retry of unknown delivery.
- Full local inference does not remove Google OAuth, LINE Login or LINE Messaging external integrations.
- No direct AI→PostgreSQL access. No browser access to model configuration, SQL, AI bearer or execution capability.
- Existing scaffold features remain scaffold; activation/readiness is not proof of model health or complete answer coverage.

Source anchors: E03–E14,E15–E25,E27–E39; C01–C32/B01–B11; Part4 PT*,BE*,AI*,DB*,IN*,N*.

## 6. System Context and Container Architecture

### System context

```mermaid
flowchart LR
  Owner[Merchant user] -->|P web session| Web[apps/web]
  Web --> API[apps/api authority]
  Google[Google OAuth] <--> API
  Login[LINE Login] <--> API
  LINE[LINE Messaging] -->|signed per-channel webhook| API
  API -->|tenant reply token adapter| LINE
  API -->|authorized /mcp/chat| AI[apps/ai-service]
  AI -->|scoped callbacks / checkpoint| API
  API --> DB[(PostgreSQL)]
  AI --> Ollama[Ollama: Qwen + BGE]
  Client[Authorized MCP client] -->|P authenticated gateway| API
```

### Application/container diagram

```mermaid
flowchart TB
  subgraph Platform["P platform / Backend trust domain"]
    W[Next frontend unchanged] --> A[Nest HTTP controllers and P guards]
    A --> S[Sessions / memberships / store / LINE / activation]
    S --> X[Execution authority and live scope checks]
    X --> K[Knowledge version / consistent snapshot]
    X --> Q[Policy AST gate + reused compiler + read-only query]
    X --> D[Decision coordinator + owned outbound reservation]
    D --> L[Per-channel LINE adapter]
    K --> PG[(P PostgreSQL plus additive schema)]
    Q --> PG
    D --> PG
  end
  subgraph LocalAI["AI process, no DB credential"]
    H[Strict REST and MCP SDK boundary] --> QA[Backend QA primary]
    H --> Tools[Retained 10 tools / 5 resources]
    QA --> GK[Separately authorized general response class]
    QA --> R[RAM index / dense / BM25 / RRF]
    QA --> G[Binding / deterministic renderer / presenter]
    Tools --> R
    G --> V[Output validation]
    QA --> O[Ollama client / local embeddings]
    R --> O
  end
  X --> H
  QA -->|callbacks and evidence-use checkpoint| X
  H -->|result only| X
  V --> D
```

### Component diagram

```mermaid
flowchart LR
  C[Strict chat / SDK adapter] --> X[Execution control / admission]
  X --> I[Input / policy guards]
  I --> QA[QA planner]
  I --> GK[Authorized general generator]
  QA --> R[RAM retrieval]
  QA --> SQL[Scoped Backend SQL client]
  R --> S[Evidence selector]
  SQL --> S
  S --> B[Exact bind + required-fact checks]
  B --> P[Pure renderer / finite presenter]
  GK --> GV[Restricted general validator]
  P --> V[Output validator]
  GV --> V
  V --> D[Backend decision coordinator]
  X -. live checkpoints .-> AU[Backend execution authority]
  R -. current evidence receipt .-> AU
  SQL -. scope / AST gate .-> AU
```

### Deployment

```mermaid
flowchart LR
  Browser[Browser] --> Web[Web :3000]
  Hook[Public HTTPS webhook gateway] --> API[API private :4000]
  MC[MCP client authenticated via Backend] --> API
  subgraph Private["Private service network"]
    Web --> API
    API --> AI[AI :5000 private]
    AI --> API
    API --> DB[(Postgres :5432 private)]
    Init[Maintenance db-init identity] --> DB
  end
  AI -->|allowlisted local endpoint only| O[Ollama :11434 private host/runtime]
  Studio[Admin profile Studio] --> DB
```

### Trust boundary diagram

```mermaid
flowchart TB
  subgraph External["Untrusted callers / external integrations"]
    Browser[Browser session]
    LINE[LINE signed events]
    Client[MCP caller args]
  end
  subgraph Authority["Backend authority / private DB credentials"]
    API[P auth / LINE verification / gateway]
    Scope[Durable execution / current policy / final send]
    DB[(P PostgreSQL)]
    API --> Scope --> DB
  end
  subgraph AIProcess["Trusted AI transport, untrusted model inputs/outputs"]
    Boundary[Strict service ingress + capability transport]
    Cache[Local RAM corpus; no permission by cache hit]
    Model[Ollama Qwen / BGE]
    Boundary --> Cache --> Model
  end
  Browser --> API
  LINE --> API
  Client --> API
  Scope -->|private authorized request| Boundary
  Boundary -->|scoped callback / checkpoint| Scope
  Model -->|candidate data, never authority| Scope
```

### Data flow diagram

```mermaid
flowchart TD
  U[Untrusted input: web / LINE / MCP args] --> B[Backend authenticates principal and resolves tenant]
  B --> P[Current normalized policy and durable execution]
  P --> T[Transport carries capability outside model input]
  T --> A[AI guards and routing]
  A -->|callback capability| B
  B -->|active authorized snapshot / scoped rows| E[Execution-bound evidence]
  E --> R[Rank / select / bind / deterministic render]
  A -->|general only, no merchant context| G[General local generation]
  R --> C[Backend live validation and evidence verification]
  G --> C
  C --> Tx[Logical decision transaction]
  Tx --> Recheck[Final send scope / epoch / revision check]
  Recheck --> Net[External LINE delivery, outcome may be unknown]
```

ไม่มีเส้นทาง AI→DB หรือ browser→AI Backend/AI เป็น cooperating trusted services แต่ model input/output และ caller-supplied context ยังเป็น untrusted data ไม่ได้กลายเป็น authoritative merchant knowledge เพราะผ่าน transport

## 7. Component Ownership and Responsibilities

| Component | Owns | Allowed | Prohibited | Dependency |
|---|---|---|---|---|
| Web | P UI/session interactions | existing platform APIs | internal credentials, SQL/model settings | API |
| API identity/LINE | user/member/channel/customer/inbound identity | P guards, encrypted token resolution | caller-selected tenant fallback/global LINE substitution | PostgreSQL/LINE/OAuth |
| Execution authority | scope/expiry/policy binding/leases | issue capability, revalidate/revoke, bounded admission | accepting AI claims as authorization | P records + proposed AiExecution |
| Internal knowledge | active tenant corpus/revision/snapshot | authorized bounded reads | raw generic tenant export to unscoped AI | Prisma |
| SQL service/compiler | restricted logical data interface | bound read-only SELECT under policy | writes/private tables/forbidden columns or inference predicates | parser/Postgres |
| QA engine | M routing/retrieval/selection/binding | local model + authorized callbacks | creating tenant facts, tickets or LINE messages directly | local services |
| General class | nonmerchant local answer | explicitly authorized pure-general scope | merchant lookups, context fallback from failed QA | local model |
| MCP façade | protocol/tool dispatch | preserved tools/resources within scope | cloud calls, unowned customers/docs or arbitrary persistence | SDK/local services/Backend |
| Shared pure validation | runtime schema and evidence transformations | deterministic validation/binding/render verification | DB/provider credentials/business mutations | shared package, Zod where needed |
| Decision coordinator | audit/ticket/state/reservation | one transaction under ordered locks | independent pre-commit safety transaction that breaks P send | P channel/runtime + Prisma |
| Ollama | local generation/embedding compute | Qwen/BGE requests from bounded owner | cloud proxy endpoints | private runtime |

## 8. Web Platform Preservation

คง P login pages, Google/LINE OAuth callbacks, opaque sessions, membership/merchant selection/create, onboarding/store/FAQ/import, dashboard/layout, LINE OA setup, settings, activation/pause, latest-message feed, assets และ client query keys ไม่ต้องแก้ frontend source เพื่อใช้สถาปัตยกรรมนี้ (A01,A08,A10; E15–E23; PT01–PT52)

คง live functionality ตามเดิม; import ยังสร้าง DRAFT ส่วน dashboard management screens/metrics ที่ยัง mock/scaffold/incomplete ไม่ได้กลายเป็น commerce systems เพราะเปลี่ยน AI ห้ามเพิ่ม publishing, persistent CustomerMemory, human console, payment/order/inventory feature

ตัวเลือก settings เดิมยังอยู่ครบ การ enforce เปลี่ยนภายใน Backend/AI และ map technical errors ผ่าน existing safe handling ไม่เพิ่ม readiness UI โดยอัตโนมัติ English source quotation ใช้ร่วมกับ Thai authored presentation ได้ตาม PD04

## 9. Target Backend Architecture

| Component | Source | Treatment | Target responsibility | Dependencies | Impact IDs |
|---|---|---|---|---|---|
| AiIntegrationService | P | ADAPT | authorize durable execution; normalized request; strict response; deadlines; coordinator | profile/authority/contracts/AI | BE01–BE02,BE12 |
| InternalAiService | P + selected M behavior | ADAPT/REUSE | keep P settings/history/vector ownership; add version/snapshot/reference proof | Prisma/settings/revision | BE03–BE04,BE11,BE13–BE14 |
| AiPolicyResolver | P | ADAPT | one normalized conservative permission set and identity; SQL/RAG/history/tool restrictions | settings/AST classification | BE05,N02 |
| ReadonlyQueryService | M | ADAPT | trusted execution scope, uncertainty/currency/completeness, bounded transaction | compiler/Prisma/authority | BE07 |
| compileReadonlyQuery | M | REUSE | preserve original restricted dialect/parameterization/canonical aliases | parser12.0.1 | BE08 |
| Response validator | M + P checks | ADAPT | coherent IDs/class/decision/claims/receipt/capacity and re-render proof | strict schemas/evidence ledger | BE09 |
| Decision coordinator | M safety intent + P lifecycle | ADD/ADAPT | same transaction audit/ticket/transition/reservation; no direct M safety.commit before P reservation | ordered locks/P runtime | BE06,BE10,N04 |
| LINE intake/provider/runtime | P | KEEP targeted ADAPT | signed ingestion, epochs, reserved notification permission, no unknown retry | P cipher/activation/DB | PT27–PT36,BE06 |
| Execution authority | new responsibility | ADD | both LINE and authenticated MCP executions, capability/hash/live checks | AiExecution/P identity | N01 |
| Contract/evidence pure functions | M pure functions + proposed shared submodules | REUSE/ADAPT | one schema and deterministic verification, no app-to-app dist imports | packages/shared | AI06,AI11–AI12,BE09 |
| Health/role/startup policy | P | KEEP/ADAPT | preserve strong tokens/private roles; separate liveness/readiness | config/Ollama | IN01–IN26 |

Responsibility ที่ระบุจำเป็น แต่ไม่บังคับทุก conceptual N01–N05 ให้เป็นไฟล์ใหม่ Preferred ownership คือ execution guard/service ใน internal-ai, coordinator ใน ai-integration, pure presenter ใกล้ QA และคง wrapper exports เดิมเพื่อลด caller changes

## 10. API Contract Specification

**PROPOSED contract C-local-1:** คง POST /mcp/chat และ strict alias POST /ai/chat; บังคับ schema_version=chatto.local.v1; old/missing discriminator ตอบ CONTRACT_UNSUPPORTED โดยไม่ downgrade เป็น inline /mcp protocol เป็นอีก interface; /mock-reply อาจเป็น strict alias schema เดียวตาม M แต่ไม่รับรอง P simple-debug behavior โดยเงียบ ต้อง inventory external incompatible callers ก่อน retire contract หากต้อง coexist จึงพิจารณา versioned /internal/ai/v1/chat เพิ่มตาม D01

Private headers: Authorization: Bearer AI_SERVICE_TOKEN; Content-Type:application/json; X-Request-Id; X-Merchant-Id; X-AI-Execution-Id; X-AI-Execution-Capability; X-AI-Owner-Fence; X-AI-Worker-Id ใช้ TLS/private network ตาม deployment; Origin รับเฉพาะ allowlisted gateway ตามกรณี IDs ต้องตรง body/Backend scope Backend สร้าง capability จาก32 random bytes base64url เก็บเฉพาะ SHA-256 hash ห้ามอยู่ใน body/model context/logs

Request จำกัด5 MiB UTF-8, message nonblank≤10000 characters เพื่อรองรับ P intake; คง original text, ใช้ whitespace normalization เฉพาะ validation/classification Runtime parser reject unknown properties recursively และบังคับ formats/finite numbers/limits TypeScript derive จาก schema ไม่ใช้แทน runtime authority; defaults ของ profile/rules มาจาก P normalization เท่านั้น

JSON schemas ด้านล่างเป็น **exact proposed specifications ในเอกสารเท่านั้น** ใช้ Draft2020-12-style local refs และ additionalProperties:false สำหรับ closed objects Application validator ยังต้อง enforce cross-field/live DB rules หลัง schema ไม่มี schema เหล่านี้ถูกสร้างใน application แล้ว

### Error/status mapping

| Error code | HTTP | Required behavior |
|---|---:|---|
| CONTRACT_UNSUPPORTED | 400 | reject absent/unknown discriminator; never downgrade |
| INVALID_REQUEST | 400 | shape/format/header/cross-field invalid; no SQL repair |
| UNAUTHORIZED | 401 | missing/invalid service or execution credential; no tenant data |
| SCOPE_FORBIDDEN | 403 | owned chain/member/tool/URI mismatch |
| OPERATION_FORBIDDEN | 403 | capability/policy operation forbidden; no lookup retry |
| POLICY_CHANGED | 409 | captured/current policy differs; revoke old use |
| STALE_KNOWLEDGE | 409 | view/cache revision stale; no stale answer |
| EXECUTION_EXPIRED | 410 | deadline elapsed; no new work/permission extension |
| EXECUTION_REVOKED | 410 | pause/rotation/human takeover/owner revoked |
| CAPACITY_EXCEEDED | 429 | no bounded admission; no automatic retry |
| INDEX_CAPACITY_EXCEEDED | 422 | corpus/payload/chunk cap; no partial trusted corpus |
| INVALID_READONLY_QUERY | 400 | compiler syntax/allowlist failure; only this code permits bounded SQL repair |
| INCOMPLETE_FACTS | 422 | unknown/partial/identity/currency prevents factual answer |
| MODEL_UNAVAILABLE | 503 | fixed safe failure/handover if current Backend job permits |
| DEADLINE_EXCEEDED | 504 | stop work; late result rejected; capacity may drain |
| INVALID_MODEL_OUTPUT | 422 | model shape/binding invalid; only internal bounded span repair if already permitted |
| INVALID_AI_RESPONSE | 422 | Backend rejects entire untrusted response; safe failure path |
| DEPENDENCY_UNAVAILABLE | 503 | unavailable Backend/Ollama/cache; no cloud fallback |
| INTERNAL_FAILURE | 500 | bounded sanitized code; no raw stack/SQL/prompt |

ทุก Error.retryable=false สำหรับ automatic request retry ใน initial design External delivery retry ที่ outcome unknown ห้ามเสมอ; manual operational recovery ไม่เป็นสิทธิ์ AI การตอบ error ไม่ใช่การอนุญาตให้ส่งข้อความลูกค้า Backend ใช้ trusted lifecycle ตาม §21 เท่านั้น Generation.stages เป็น bounded aggregate ต่อ stage ไม่สร้าง entry ต่อทุก embedding batch; timings/countsต้องเป็น actual metadata และไม่เก็บ raw prompt

### Proposed JSON Schema bundle

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:chatto:local:v1",
  "description": "PROPOSED normative bundle; resolve refs locally; never fetch schema URIs at runtime",
  "$defs": {
    "Uuid": {
      "type": "string",
      "format": "uuid"
    },
    "Hash": {
      "type": "string",
      "pattern": "^[a-f0-9]{64}$"
    },
    "Time": {
      "type": "integer",
      "minimum": 0,
      "maximum": 8640000000000000
    },
    "Timestamp": {
      "type": "string",
      "format": "date-time"
    },
    "DecimalNumber": {
      "type": "number",
      "minimum": -9999999999.99,
      "maximum": 9999999999.99
    },
    "Capabilities": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "recommendProducts": {
          "type": "boolean"
        },
        "checkStock": {
          "type": "boolean"
        },
        "compareProducts": {
          "type": "boolean"
        },
        "answerFaq": {
          "type": "boolean"
        },
        "showPrices": {
          "type": "boolean"
        },
        "rememberCustomerInterest": {
          "type": "boolean"
        },
        "showPromotions": {
          "type": "boolean"
        },
        "recommendRelatedProducts": {
          "type": "boolean"
        }
      },
      "required": [
        "recommendProducts",
        "checkStock",
        "compareProducts",
        "answerFaq",
        "showPrices",
        "rememberCustomerInterest",
        "showPromotions",
        "recommendRelatedProducts"
      ]
    },
    "Rule": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "text": {
          "type": "string",
          "minLength": 1,
          "maxLength": 500
        },
        "sortOrder": {
          "type": "integer",
          "minimum": 0,
          "maximum": 19
        }
      },
      "required": [
        "text",
        "sortOrder"
      ]
    },
    "Profile": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "assistantName": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80
        },
        "pronoun": {
          "type": "string",
          "minLength": 0,
          "maxLength": 80
        },
        "tone": {
          "enum": [
            "friendly",
            "polite",
            "professional",
            "concise"
          ]
        },
        "language": {
          "enum": [
            "th",
            "en"
          ]
        },
        "useEmoji": {
          "type": "boolean"
        },
        "responseLength": {
          "enum": [
            "short",
            "medium",
            "detailed"
          ]
        },
        "capabilities": {
          "$ref": "#/$defs/Capabilities"
        },
        "rules": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Rule"
          },
          "minItems": 0,
          "maxItems": 20
        },
        "fallbackBehavior": {
          "enum": [
            "notify_and_handoff",
            "handoff_immediately",
            "general_knowledge"
          ]
        }
      },
      "required": [
        "assistantName",
        "pronoun",
        "tone",
        "language",
        "useEmoji",
        "responseLength",
        "capabilities",
        "rules",
        "fallbackBehavior"
      ]
    },
    "Policy": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "identity": {
          "$ref": "#/$defs/Hash"
        },
        "mode": {
          "const": "conservative-v1"
        },
        "denied": {
          "type": "boolean"
        },
        "allowed_operations": {
          "type": "array",
          "items": {
            "enum": [
              "knowledge.version",
              "knowledge.snapshot",
              "knowledge.query",
              "evidence.use",
              "execution.checkpoint",
              "general.generate",
              "tool.classify_intent",
              "tool.build_context",
              "tool.retrieve_knowledge",
              "tool.load_customer_memory",
              "tool.evaluate_guardrails",
              "tool.draft_mock_reply",
              "tool.evaluate_reply",
              "tool.create_embedding",
              "tool.calculate_confidence",
              "tool.validate_output",
              "resource.guardrail_policy",
              "resource.handover_policy",
              "resource.merchant_profile",
              "resource.knowledge_documents",
              "resource.vector_documents"
            ]
          },
          "minItems": 0,
          "maxItems": 21,
          "uniqueItems": true
        },
        "disabled_capabilities": {
          "type": "array",
          "items": {
            "enum": [
              "recommendProducts",
              "checkStock",
              "compareProducts",
              "answerFaq",
              "showPrices",
              "rememberCustomerInterest",
              "showPromotions",
              "recommendRelatedProducts"
            ]
          },
          "minItems": 0,
          "maxItems": 8,
          "uniqueItems": true
        },
        "allows_product_evidence": {
          "type": "boolean"
        },
        "allows_knowledge_evidence": {
          "type": "boolean"
        },
        "allows_history": {
          "type": "boolean"
        },
        "general_knowledge_allowed": {
          "type": "boolean"
        }
      },
      "required": [
        "identity",
        "mode",
        "denied",
        "allowed_operations",
        "disabled_capabilities",
        "allows_product_evidence",
        "allows_knowledge_evidence",
        "allows_history",
        "general_knowledge_allowed"
      ]
    },
    "Settings": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "store_name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "bot_name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80
        },
        "default_language": {
          "enum": [
            "th",
            "en"
          ]
        },
        "ai_tone": {
          "enum": [
            "friendly",
            "polite",
            "professional",
            "concise"
          ]
        },
        "rules": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          },
          "minItems": 0,
          "maxItems": 20
        },
        "enabled_features": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "product_qa": {
              "type": "boolean"
            },
            "recommendation": {
              "type": "boolean"
            },
            "checkout": {
              "const": false
            },
            "memory": {
              "type": "boolean"
            },
            "human_handover": {
              "const": true
            }
          },
          "required": [
            "product_qa",
            "recommendation",
            "checkout",
            "memory",
            "human_handover"
          ]
        },
        "ai_profile": {
          "$ref": "#/$defs/Profile"
        }
      },
      "required": [
        "merchant_id",
        "store_name",
        "bot_name",
        "default_language",
        "ai_tone",
        "rules",
        "enabled_features",
        "ai_profile"
      ]
    },
    "History": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "sender_type": {
          "enum": [
            "customer",
            "ai",
            "human_agent",
            "system"
          ]
        },
        "content": {
          "type": "string",
          "minLength": 1,
          "maxLength": 12000
        },
        "created_at": {
          "$ref": "#/$defs/Timestamp"
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover",
            null
          ]
        },
        "response_class": {
          "enum": [
            "merchant_qa",
            "general_knowledge",
            "deterministic",
            null
          ]
        }
      },
      "required": [
        "id",
        "sender_type",
        "content",
        "created_at",
        "decision",
        "response_class"
      ]
    },
    "Execution": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "decision_deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "delivery_deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "activation_epoch": {
          "$ref": "#/$defs/Timestamp"
        },
        "credential_revision": {
          "type": "integer",
          "minimum": 1
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "request_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "id",
        "deadline_at_ms",
        "decision_deadline_at_ms",
        "delivery_deadline_at_ms",
        "activation_epoch",
        "credential_revision",
        "policy_identity",
        "request_digest"
      ]
    },
    "ChatRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "request_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "channel": {
          "const": "line"
        },
        "channel_id": {
          "$ref": "#/$defs/Uuid"
        },
        "conversation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "customer": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "id": {
              "$ref": "#/$defs/Uuid"
            },
            "display_name": {
              "type": "string",
              "minLength": 0,
              "maxLength": 255
            }
          },
          "required": [
            "id"
          ]
        },
        "message": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "id": {
              "$ref": "#/$defs/Uuid"
            },
            "text": {
              "type": "string",
              "minLength": 1,
              "maxLength": 10000
            },
            "timestamp": {
              "$ref": "#/$defs/Timestamp"
            }
          },
          "required": [
            "id",
            "text",
            "timestamp"
          ]
        },
        "ai_options": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "backend_retrieval": {
              "const": true
            },
            "language": {
              "enum": [
                "th",
                "en"
              ]
            },
            "top_k": {
              "const": 5
            },
            "response_class": {
              "enum": [
                "merchant_qa",
                "general_knowledge"
              ]
            }
          },
          "required": [
            "backend_retrieval",
            "language",
            "top_k",
            "response_class"
          ]
        },
        "execution": {
          "$ref": "#/$defs/Execution"
        },
        "policy": {
          "$ref": "#/$defs/Policy"
        },
        "ai_context": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "policy_denied": {
              "type": "boolean"
            },
            "vector_sync_allowed": {
              "const": false
            },
            "merchant_settings": {
              "$ref": "#/$defs/Settings"
            },
            "conversation_history": {
              "type": "array",
              "items": {
                "$ref": "#/$defs/History"
              },
              "minItems": 0,
              "maxItems": 12
            }
          },
          "required": [
            "policy_denied",
            "vector_sync_allowed",
            "merchant_settings",
            "conversation_history"
          ]
        }
      },
      "required": [
        "schema_version",
        "request_id",
        "merchant_id",
        "channel",
        "channel_id",
        "conversation_id",
        "customer",
        "message",
        "ai_options",
        "execution",
        "policy",
        "ai_context"
      ]
    },
    "Guard": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "allowed": {
          "type": "boolean"
        },
        "severity": {
          "enum": [
            "low",
            "medium",
            "high"
          ]
        },
        "stage": {
          "enum": [
            "input",
            "context",
            "output"
          ]
        },
        "reasons": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "minItems": 0,
          "maxItems": 20
        },
        "requires_handover": {
          "type": "boolean"
        }
      },
      "required": [
        "allowed",
        "severity",
        "stage",
        "reasons",
        "requires_handover"
      ]
    },
    "Confidence": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "semantics": {
          "const": "acceptance_gate"
        },
        "score": {
          "enum": [
            0,
            1
          ]
        },
        "threshold": {
          "const": 0.65
        },
        "level": {
          "enum": [
            "high",
            "low"
          ]
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover"
          ]
        },
        "reasons": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "minItems": 0,
          "maxItems": 20
        },
        "signals": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "intent": {
              "type": "number",
              "minimum": 0,
              "maximum": 1
            },
            "evidence": {
              "type": "number",
              "minimum": 0,
              "maximum": 1
            },
            "source_count": {
              "type": "integer",
              "minimum": 0,
              "maximum": 10
            }
          },
          "required": [
            "intent",
            "evidence",
            "source_count"
          ]
        }
      },
      "required": [
        "semantics",
        "score",
        "threshold",
        "level",
        "decision",
        "reasons",
        "signals"
      ]
    },
    "Source": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "receipt_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "source_type": {
          "enum": [
            "product",
            "product_variant",
            "faq",
            "shipping_policy",
            "payment_policy",
            "return_policy",
            "store_info",
            "custom",
            "knowledge_base",
            "knowledge",
            "sql"
          ]
        },
        "source_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "product_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "variant_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "title": {
          "type": "string",
          "minLength": 0,
          "maxLength": 255
        },
        "origin": {
          "enum": [
            "rag",
            "sql"
          ]
        },
        "knowledge_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "snapshot_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "content_hash": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "ref",
        "receipt_id",
        "merchant_id",
        "source_type",
        "source_id",
        "product_id",
        "variant_id",
        "title",
        "origin",
        "knowledge_version",
        "snapshot_id",
        "content_hash"
      ]
    },
    "Claim": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "source_ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "kind": {
          "enum": [
            "exact_span",
            "canonical_row"
          ]
        },
        "quote": {
          "type": "string",
          "minLength": 1,
          "maxLength": 2000
        }
      },
      "required": [
        "source_ref",
        "kind",
        "quote"
      ]
    },
    "Generation": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "provider": {
          "const": "ollama"
        },
        "model": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "used_external_provider": {
          "const": false
        },
        "inference_location": {
          "const": "local"
        },
        "model_call_count": {
          "type": "integer",
          "minimum": 0,
          "maximum": 4
        },
        "fallback_used": {
          "type": "boolean"
        },
        "fallback_reason": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "latency_ms": {
          "type": "integer",
          "minimum": 0,
          "maximum": 3600000
        },
        "timed_out": {
          "type": "boolean"
        },
        "stages": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "stage": {
                "enum": [
                  "authorize",
                  "planner",
                  "snapshot",
                  "document_embedding",
                  "query_embedding",
                  "sql",
                  "selector",
                  "repair",
                  "render",
                  "general"
                ]
              },
              "latency_ms": {
                "type": "integer",
                "minimum": 0,
                "maximum": 3600000
              },
              "outcome": {
                "enum": [
                  "completed",
                  "skipped",
                  "timed_out",
                  "cancelled",
                  "failed"
                ]
              }
            },
            "required": [
              "stage",
              "latency_ms",
              "outcome"
            ]
          },
          "minItems": 0,
          "maxItems": 20
        }
      },
      "required": [
        "provider",
        "model",
        "used_external_provider",
        "inference_location",
        "model_call_count",
        "fallback_used",
        "fallback_reason",
        "latency_ms",
        "timed_out",
        "stages"
      ]
    },
    "ChatResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "request_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "customer_id": {
          "$ref": "#/$defs/Uuid"
        },
        "conversation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "message_id": {
          "$ref": "#/$defs/Uuid"
        },
        "channel_id": {
          "$ref": "#/$defs/Uuid"
        },
        "response_class": {
          "enum": [
            "merchant_qa",
            "general_knowledge",
            "deterministic"
          ]
        },
        "intent": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover"
          ]
        },
        "reason_code": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "reply": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "text": {
              "type": "string",
              "minLength": 1,
              "maxLength": 4500
            },
            "confidence": {
              "enum": [
                0,
                1
              ]
            }
          },
          "required": [
            "text",
            "confidence"
          ]
        },
        "confidence": {
          "$ref": "#/$defs/Confidence"
        },
        "guardrails": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Guard"
          },
          "minItems": 1,
          "maxItems": 10
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 0,
          "maxItems": 10
        },
        "claims": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Claim"
          },
          "minItems": 0,
          "maxItems": 6
        },
        "generation": {
          "$ref": "#/$defs/Generation"
        },
        "actions": {
          "type": "array",
          "items": {
            "type": "object"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "handover_required": {
          "type": "boolean"
        },
        "clarification_required": {
          "type": "boolean"
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "request_id",
        "merchant_id",
        "customer_id",
        "conversation_id",
        "message_id",
        "channel_id",
        "response_class",
        "intent",
        "decision",
        "reason_code",
        "reply",
        "confidence",
        "guardrails",
        "sources",
        "claims",
        "generation",
        "actions",
        "handover_required",
        "clarification_required"
      ]
    },
    "ScopeQuery": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        }
      },
      "required": [
        "merchant_id"
      ]
    },
    "SnapshotRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        }
      },
      "required": [
        "merchant_id",
        "snapshot_id"
      ]
    },
    "VersionResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "revision": {
          "type": "string",
          "pattern": "^(0|[1-9][0-9]*)$"
        },
        "version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        },
        "updated_at": {
          "anyOf": [
            {
              "$ref": "#/$defs/Timestamp"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "schema_version",
        "merchant_id",
        "policy_identity",
        "revision",
        "version",
        "snapshot_id",
        "updated_at"
      ]
    },
    "Variant": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "product_id": {
          "$ref": "#/$defs/Uuid"
        },
        "variant_name": {
          "type": "string",
          "minLength": 0,
          "maxLength": 255
        },
        "sku": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "color": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "size": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "price": {
          "anyOf": [
            {
              "$ref": "#/$defs/DecimalNumber"
            },
            {
              "type": "null"
            }
          ]
        },
        "currency": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 10
            },
            {
              "type": "null"
            }
          ]
        },
        "stock_known": {
          "type": "boolean"
        },
        "stock_qty": {
          "anyOf": [
            {
              "type": "integer"
            },
            {
              "type": "null"
            }
          ]
        },
        "reserved_qty": {
          "anyOf": [
            {
              "type": "integer"
            },
            {
              "type": "null"
            }
          ]
        },
        "available_qty": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0
            },
            {
              "type": "null"
            }
          ]
        },
        "low_stock_threshold": {
          "anyOf": [
            {
              "type": "integer"
            },
            {
              "type": "null"
            }
          ]
        },
        "status": {
          "const": "active"
        }
      },
      "required": [
        "id",
        "product_id",
        "variant_name",
        "sku",
        "color",
        "size",
        "price",
        "currency",
        "stock_known",
        "stock_qty",
        "reserved_qty",
        "available_qty",
        "low_stock_threshold",
        "status"
      ]
    },
    "Product": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "description": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 200000
            },
            {
              "type": "null"
            }
          ]
        },
        "category": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        },
        "brand": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        },
        "price": {
          "anyOf": [
            {
              "$ref": "#/$defs/DecimalNumber"
            },
            {
              "type": "null"
            }
          ]
        },
        "currency": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 10
            },
            {
              "type": "null"
            }
          ]
        },
        "image_urls": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2048
          },
          "minItems": 0,
          "maxItems": 100
        },
        "status": {
          "const": "active"
        },
        "variants": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Variant"
          },
          "minItems": 0,
          "maxItems": 500
        },
        "updated_at": {
          "$ref": "#/$defs/Timestamp"
        }
      },
      "required": [
        "id",
        "merchant_id",
        "name",
        "description",
        "category",
        "brand",
        "price",
        "currency",
        "image_urls",
        "status",
        "variants",
        "updated_at"
      ]
    },
    "Knowledge": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "type": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "content": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200000
        },
        "status": {
          "const": "active"
        },
        "updated_at": {
          "$ref": "#/$defs/Timestamp"
        }
      },
      "required": [
        "id",
        "merchant_id",
        "type",
        "title",
        "content",
        "status",
        "updated_at"
      ]
    },
    "SnapshotResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        },
        "content_hash": {
          "$ref": "#/$defs/Hash"
        },
        "complete": {
          "const": true
        },
        "products": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "merchant_id": {
              "$ref": "#/$defs/Uuid"
            },
            "products": {
              "type": "array",
              "items": {
                "$ref": "#/$defs/Product"
              },
              "minItems": 0,
              "maxItems": 1000
            }
          },
          "required": [
            "merchant_id",
            "products"
          ]
        },
        "knowledge_base": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "merchant_id": {
              "$ref": "#/$defs/Uuid"
            },
            "knowledge_base": {
              "type": "array",
              "items": {
                "$ref": "#/$defs/Knowledge"
              },
              "minItems": 0,
              "maxItems": 1000
            }
          },
          "required": [
            "merchant_id",
            "knowledge_base"
          ]
        }
      },
      "required": [
        "schema_version",
        "merchant_id",
        "policy_identity",
        "version",
        "snapshot_id",
        "content_hash",
        "complete",
        "products",
        "knowledge_base"
      ]
    },
    "QueryRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "sql": {
          "type": "string",
          "minLength": 1,
          "maxLength": 8000
        }
      },
      "required": [
        "merchant_id",
        "sql"
      ]
    },
    "QueryRow": {
      "type": "object",
      "minProperties": 1,
      "maxProperties": 30,
      "propertyNames": {
        "pattern": "^(product_id|variant_id|name|description|category|brand|sku|variant_name|color|size|price|currency|available_qty|status|id|type|title|content|count_catalog_rows|count_knowledge_rows|(count|sum|avg|min|max)_(distinct_)?(product_id|variant_id|name|description|category|brand|sku|variant_name|color|size|price|currency|available_qty|status|id|type|title|content))$"
      },
      "additionalProperties": {
        "type": [
          "string",
          "number",
          "boolean",
          "null"
        ]
      }
    },
    "Completeness": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "status": {
          "enum": [
            "complete",
            "partial",
            "unknown"
          ]
        },
        "reasons": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "minItems": 0,
          "maxItems": 20
        },
        "has_more": {
          "type": "boolean"
        },
        "unknown_value_count": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0
            },
            {
              "type": "null"
            }
          ]
        },
        "currency_scope": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 10
          },
          "minItems": 0,
          "maxItems": 50
        }
      },
      "required": [
        "status",
        "reasons",
        "has_more",
        "unknown_value_count",
        "currency_scope"
      ]
    },
    "QueryResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "query_id": {
          "$ref": "#/$defs/Uuid"
        },
        "columns": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 63
          },
          "minItems": 1,
          "maxItems": 30
        },
        "rows": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/QueryRow"
          },
          "minItems": 0,
          "maxItems": 50
        },
        "truncated": {
          "type": "boolean"
        },
        "completeness": {
          "$ref": "#/$defs/Completeness"
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 0,
          "maxItems": 50
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "merchant_id",
        "query_id",
        "columns",
        "rows",
        "truncated",
        "completeness",
        "sources"
      ]
    },
    "CheckpointRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "stage": {
          "enum": [
            "before_planner",
            "before_retrieval",
            "before_selector",
            "before_render",
            "before_return",
            "tool",
            "resource"
          ]
        },
        "knowledge_version": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "schema_version",
        "stage",
        "knowledge_version"
      ]
    },
    "CheckpointResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "authorized": {
          "const": true
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "knowledge_version": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "execution_id",
        "authorized",
        "policy_identity",
        "deadline_at_ms",
        "knowledge_version"
      ]
    },
    "EvidenceUseRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        },
        "knowledge_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "chunk_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Uuid"
          },
          "minItems": 1,
          "maxItems": 10
        }
      },
      "required": [
        "merchant_id",
        "snapshot_id",
        "knowledge_version",
        "chunk_ids"
      ]
    },
    "EvidenceUseResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 1,
          "maxItems": 10
        }
      },
      "required": [
        "execution_id",
        "merchant_id",
        "sources"
      ]
    },
    "ReleaseRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "owner_fence": {
          "$ref": "#/$defs/Uuid"
        },
        "provider_terminal": {
          "type": "boolean"
        },
        "state": {
          "enum": [
            "completed",
            "cancelled",
            "failed",
            "draining"
          ]
        },
        "outstanding_operations": {
          "type": "integer",
          "minimum": 0,
          "maximum": 3
        }
      },
      "required": [
        "owner_fence",
        "provider_terminal",
        "state",
        "outstanding_operations"
      ]
    },
    "ReleaseResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "capacity_released": {
          "type": "boolean"
        },
        "state": {
          "enum": [
            "completed",
            "cancelled",
            "failed",
            "draining"
          ]
        }
      },
      "required": [
        "execution_id",
        "capacity_released",
        "state"
      ]
    },
    "Error": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "error": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "code": {
              "enum": [
                "CONTRACT_UNSUPPORTED",
                "INVALID_REQUEST",
                "UNAUTHORIZED",
                "SCOPE_FORBIDDEN",
                "OPERATION_FORBIDDEN",
                "POLICY_CHANGED",
                "STALE_KNOWLEDGE",
                "EXECUTION_EXPIRED",
                "EXECUTION_REVOKED",
                "CAPACITY_EXCEEDED",
                "INDEX_CAPACITY_EXCEEDED",
                "INVALID_READONLY_QUERY",
                "INCOMPLETE_FACTS",
                "MODEL_UNAVAILABLE",
                "DEADLINE_EXCEEDED",
                "INVALID_MODEL_OUTPUT",
                "INVALID_AI_RESPONSE",
                "DEPENDENCY_UNAVAILABLE",
                "INTERNAL_FAILURE"
              ]
            },
            "request_id": {
              "anyOf": [
                {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 128
                },
                {
                  "type": "null"
                }
              ]
            },
            "execution_id": {
              "anyOf": [
                {
                  "$ref": "#/$defs/Uuid"
                },
                {
                  "type": "null"
                }
              ]
            },
            "retryable": {
              "const": false
            }
          },
          "required": [
            "code",
            "request_id",
            "execution_id",
            "retryable"
          ]
        }
      },
      "required": [
        "schema_version",
        "error"
      ]
    }
  }
}
```



Entry schemas: ChatRequest/ChatResponse; ScopeQuery (VersionRequest); SnapshotRequest; QueryRequest; CheckpointRequest/Response; EvidenceUseRequest/Response; ReleaseRequest/Response; Error. GET parameters are URL-encoded fields from the entry object. Header contract and cross-field rules are normative too.


### Cross-field validation and effects

- All identity/header/profile merchant IDs match execution; canonical request digest matches persisted inbound text/IDs/channel/profile/route/budgets. No model-supplied route or policy can increase permissions.
- ai_profile equals current Backend profile; bot_name/language/tone/rules/features are derived compatibility projections, never a second settings authority.
- policy_denied equals policy.denied; vector_sync_allowed=false; backend_retrieval=true even for the separately authorized general class, meaning primary local orchestrator rather than legacy inline.
- Response execution/request/merchant/customer/conversation/message/channel match request. decision, handover_required, clarification_required and confidence.decision agree; answer score=1, clarify/handover=0; acceptance_gate is not probability.
- merchant factual answer requires nonempty verified claims/sources and current source receipts; greeting/general have response_class deterministic/general_knowledge and no merchant claims. Actions must be [].
- Backend reconstructs source-backed output with shared pure binding/render/presentation rules and compares reply.text exactly; no post-validation free text may be appended. General output follows §18 rather than pretending to have source proof.
- POST chat makes no merchant data writes from AI, but local compute/RAM/cache changes occur. Backend alone records execution/audit/decision. A network retry may repeat resource use; automatic retry is forbidden. Duplicate logical event returns existing state, not a second inference/send.
- generation.provider=ollama, used_external_provider=false, inference_location=local และ model ต้องตรง configured/observed local model identity; model_call_count นับ generation เท่านั้น ไม่รวม embeddings หรือสมมติว่ามี callเมื่อถูกskip
- Error envelope applies to REST and callbacks. Codes are bounded enums; no raw SQL/prompts/errors/secrets returned. HTTP400=invalid request/SQL syntax only; policy/auth/lifecycle failures never masquerade as compiler400 and trigger repair.

### Sanitized contract examples

ตัวอย่างทั้งหมดเป็นข้อมูลสมมติ ใช้ UUID/hash/revision และเวลาเพื่อแสดงรูปแบบเท่านั้น ไม่ใช่ request ที่ใช้งานได้ ไม่ใช่ค่าจาก DB หรือผล runtime; Backend ต้องคำนวณ digest และออก execution จริงก่อนจึงจะยอมรับ ห้ามใช้ hash ตัวอย่างเป็นหลักฐาน

Private headers: `Authorization: Bearer <redacted-service-token>`, `X-Request-Id: example-only-request-01`, `X-Merchant-Id: 00000000-0000-4000-8000-000000000001`, `X-AI-Execution-Id: 00000000-0000-4000-8000-000000000006`, `X-AI-Execution-Capability: <redacted-one-execution-capability>`, `X-AI-Owner-Fence: <backend-issued-fence>`, `X-AI-Worker-Id: <trusted-worker-id>` โดยชื่อในวงเล็บเป็นคำอธิบาย ไม่ใช่ credential ที่ valid

POST /mcp/chat — greeting ผ่าน primary QA entry, ออกจาก pipeline แบบ deterministic:

```json
{
  "schema_version": "chatto.local.v1",
  "request_id": "example-only-request-01",
  "merchant_id": "00000000-0000-4000-8000-000000000001",
  "channel": "line",
  "channel_id": "00000000-0000-4000-8000-000000000002",
  "conversation_id": "00000000-0000-4000-8000-000000000003",
  "customer": {
    "id": "00000000-0000-4000-8000-000000000004",
    "display_name": "ลูกค้าตัวอย่าง"
  },
  "message": {
    "id": "00000000-0000-4000-8000-000000000005",
    "text": "สวัสดี",
    "timestamp": "2026-11-28T03:00:00.000Z"
  },
  "ai_options": {
    "backend_retrieval": true,
    "language": "th",
    "top_k": 5,
    "response_class": "merchant_qa"
  },
  "execution": {
    "id": "00000000-0000-4000-8000-000000000006",
    "deadline_at_ms": 1795834814000,
    "decision_deadline_at_ms": 1795834815000,
    "delivery_deadline_at_ms": 1795834820000,
    "activation_epoch": "2026-11-28T02:00:00.000Z",
    "credential_revision": 1,
    "policy_identity": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "request_digest": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  },
  "policy": {
    "identity": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "mode": "conservative-v1",
    "denied": false,
    "allowed_operations": [
      "knowledge.version",
      "knowledge.snapshot",
      "knowledge.query",
      "evidence.use",
      "execution.checkpoint"
    ],
    "disabled_capabilities": [],
    "allows_product_evidence": true,
    "allows_knowledge_evidence": true,
    "allows_history": true,
    "general_knowledge_allowed": false
  },
  "ai_context": {
    "policy_denied": false,
    "vector_sync_allowed": false,
    "merchant_settings": {
      "merchant_id": "00000000-0000-4000-8000-000000000001",
      "store_name": "ร้านตัวอย่าง",
      "bot_name": "ผู้ช่วยร้านตัวอย่าง",
      "default_language": "th",
      "ai_tone": "polite",
      "rules": [],
      "enabled_features": {
        "product_qa": true,
        "recommendation": true,
        "checkout": false,
        "memory": true,
        "human_handover": true
      },
      "ai_profile": {
        "assistantName": "ผู้ช่วยร้านตัวอย่าง",
        "pronoun": "",
        "tone": "polite",
        "language": "th",
        "useEmoji": false,
        "responseLength": "medium",
        "capabilities": {
          "recommendProducts": true,
          "checkStock": true,
          "compareProducts": true,
          "answerFaq": true,
          "showPrices": true,
          "rememberCustomerInterest": true,
          "showPromotions": true,
          "recommendRelatedProducts": true
        },
        "rules": [],
        "fallbackBehavior": "notify_and_handoff"
      }
    },
    "conversation_history": []
  }
}
```

HTTP200 — รูปแบบ greeting ที่เสนอ; ข้อความจริงต้องตรงกับ finite presentation template ของ profile และผ่าน Backend validator:

```json
{
  "schema_version": "chatto.local.v1",
  "execution_id": "00000000-0000-4000-8000-000000000006",
  "request_id": "example-only-request-01",
  "merchant_id": "00000000-0000-4000-8000-000000000001",
  "customer_id": "00000000-0000-4000-8000-000000000004",
  "conversation_id": "00000000-0000-4000-8000-000000000003",
  "message_id": "00000000-0000-4000-8000-000000000005",
  "channel_id": "00000000-0000-4000-8000-000000000002",
  "response_class": "deterministic",
  "intent": "greeting",
  "decision": "answer",
  "reason_code": "GREETING",
  "reply": {
    "text": "สวัสดีค่ะ มีเรื่องใดให้ช่วยสอบถามเกี่ยวกับร้านบ้างคะ",
    "confidence": 1
  },
  "confidence": {
    "semantics": "acceptance_gate",
    "score": 1,
    "threshold": 0.65,
    "level": "high",
    "decision": "answer",
    "reasons": [
      "DETERMINISTIC_GREETING"
    ],
    "signals": {
      "intent": 1,
      "evidence": 0,
      "source_count": 0
    }
  },
  "guardrails": [
    {
      "allowed": true,
      "severity": "low",
      "stage": "input",
      "reasons": [
        "SAFE_INPUT"
      ],
      "requires_handover": false
    }
  ],
  "sources": [],
  "claims": [],
  "generation": {
    "provider": "ollama",
    "model": "Qwen3.5:9b",
    "used_external_provider": false,
    "inference_location": "local",
    "model_call_count": 0,
    "fallback_used": false,
    "fallback_reason": null,
    "latency_ms": 0,
    "timed_out": false,
    "stages": []
  },
  "actions": [],
  "handover_required": false,
  "clarification_required": false
}
```

GET /internal/ai/knowledge-version?merchant_id=00000000-0000-4000-8000-000000000001 — response ตัวอย่าง ภายใต้ execution ที่มี knowledge.version; view ID ใช้ร่วมกับ snapshot request:

```json
{
  "schema_version": "chatto.local.v1",
  "merchant_id": "00000000-0000-4000-8000-000000000001",
  "policy_identity": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "revision": "7",
  "version": "example-r7",
  "snapshot_id": "00000000-0000-4000-8000-000000000007",
  "updated_at": "2026-11-28T02:59:00.000Z"
}
```

POST /internal/ai/query — body ตัวอย่าง โดย service/capability headers เดียวกันและต้องมี knowledge.query:

```json
{
  "merchant_id": "00000000-0000-4000-8000-000000000001",
  "sql": "SELECT product_id, variant_id, name, sku, price, currency, available_qty FROM catalog WHERE sku = 'EXAMPLE-SKU' LIMIT 5"
}
```

การตอบข้อเท็จจริงต้องมี QueryResponse rows/completeness และ Backend-issued receipts ตาม schema ไม่อนุญาตให้ใช้ receipt สมมติ ตัวอย่าง semantic case: stock=10 และ reserved=NULL ให้ available=NULL; หากต้องตอบจำนวนพร้อมขาย ให้ clarify/handover แทนการอ้าง 10 หน่วย

PD04 illustration: authored label `นโยบายที่ร้านระบุ:` อาจวางหน้า exact claim `Returns are accepted within 7 days with an intact seal.` ได้ โดย claim.quote ยังเป็น English ตรง span เดิม ต้องมี receipt จริงของ owned ACTIVE source และไม่ตัดเงื่อนไข intact seal ไม่อ้างคำแปลว่าเป็น source quote

HTTP403 — callback ที่ลองเปลี่ยน merchant หรือ scope:

```json
{
  "schema_version": "chatto.local.v1",
  "error": {
    "code": "SCOPE_FORBIDDEN",
    "request_id": "example-only-request-01",
    "execution_id": "00000000-0000-4000-8000-000000000006",
    "retryable": false
  }
}
```

General Knowledge ใช้ ChatRequest schema เดียวกันแต่ Backend ต้องออก execution ใหม่ที่ response_class=general_knowledge, fallbackBehavior=general_knowledge, general_knowledge_allowed=true และ allowed_operations เฉพาะ execution.checkpoint/general.generate; history=[] และไม่ใส่ merchant facts/custom rules ใน model context แค่เปลี่ยน field โดย AI หรือ client ไม่ทำให้ route ได้รับอนุญาต Response ไม่มี merchant sources/claims และผ่าน restricted general validator ตาม §18


## 11. Knowledge Callback Specification

ทุก callback ต้องมี INTERNAL_SERVICE_TOKEN + execution/capability/request/merchant/owner-fence/worker ID headers ตาม private transport โดยไม่ส่งถึง browser/model Merchant query/body เป็น cross-check เท่านั้น Backend resolve tenant จาก AiExecution และตรวจ P ownership/live policy; AI ไม่มี DB access Data/checkpoint/evidence timeout≤min(10s,remaining work budget); SQL มี boundsเพิ่มตาม §16 Ownership release เป็น control operation≤2s แม้หมด work budgetแล้ว โดยไม่ให้ data/decision permission Client abort ขอ cancellation แต่ไม่ถือว่าธุรกรรม/compute หยุดแล้ว

| Endpoint | Request schema / allowed purpose | Response schema | Scope/revision/cache/errors |
|---|---|---|---|
| GET /internal/ai/knowledge-version?merchant_id=UUID | VersionRequest query; chat/MCP read with knowledge.version | VersionResponse | current revision string + policy identity; never grants cache use on its own; 401/403/409/410/429/503 |
| GET /internal/ai/knowledge-snapshot?merchant_id=UUID&snapshot_id=UUID | SnapshotRequest query; knowledge.snapshot | SnapshotResponse | one RepeatableRead transaction reads revision/products/variants/KB; fresh snapshot_id/content digest receipt; all active/scoped; no partial corpus silently served |
| POST /internal/ai/query | QueryRequest: merchant_id/sql; knowledge.query | QueryResponse | policy AST gate then original compiler; bound tenant; live numeric facts/certainty/completeness; source receipt |
| POST /internal/ai/executions/{id}/checkpoint | CheckpointRequest | CheckpointResponse | before planner, cached evidence use, selector/render/final return; validates scope/policy/revisions; no merchant content supplied by caller becomes trusted |
| POST /internal/ai/executions/{id}/evidence | EvidenceUseRequest | EvidenceUseResponse | validate selected RAM chunk IDs against authorized snapshot/current revision via deterministic reconstruction; register bounded source receipts; shared algorithms unchanged |
| POST /internal/ai/executions/{id}/release | ReleaseRequest | ReleaseResponse | bound owner/fence reports terminal/draining state; accepts after expiry/revocation only to close ownership; no merchant data/new work/permission extension; retain capacity without terminal proof |

สาม endpoint แรกคง original M route names (E06,E13) ส่วน checkpoint/evidence/release เป็น PROPOSED responsibilities เพิ่ม เพราะสาม retrieval calls เดิมไม่พอ authorize cached RAM use/provider lifecycle อยู่ใน existing API ไม่เพิ่ม services LINE สร้าง scope ผ่าน internal Backend method; MCP gateway ใช้ authority เดียวหลัง session/member check ไม่เปิด arbitrary public execution-create endpoint

Version call สร้าง execution-owned snapshot view ID ที่ revision ปัจจุบันแบบ O(1); cold snapshot ต้องส่ง ID นี้ และปฏิเสธเมื่อ revision เปลี่ยนก่อนอ่าน Warm cache ใช้ corpus เดิมได้เมื่อ revision/embedding identity ตรง แต่ต้องขอ view/receipt ใหม่ของ execution ปัจจุบัน Backend evidence-use สร้าง chunk จาก owned active DB source ที่ view revision ด้วย pure chunker เดียวกัน ไม่ reuse receipt จาก execution เก่า

Snapshot จำกัด≤1000 active products, ≤500 active variants/product, ≤1000 active KB items, serialized payload≤5 MiB และสุดท้าย≤5000 chunks ตาม M เมื่อเกิน limitใดให้ INDEX_CAPACITY_EXCEEDED ไม่ส่ง corpus ที่ตัดเงียบแล้วอ้าง complete ตรวจ streaming/payload bounds ระหว่างอ่าน ไม่ buffer ไม่จำกัดก่อน Limit เป็น proposed guardrail ไม่ใช่ capacity guarantee

อ่าน revision กับ active data ใน transaction เดียวและ recheck lifecycle/policy ก่อนreturn Snapshot receipt ยืนยัน evidence ณ revision หนึ่ง ไม่ใช่สิทธิ์ถาวร ถ้า revision เปลี่ยนก่อน use/final decision/send ให้ STALE_KNOWLEDGE ห้ามใช้ stale cache ตอบหรือ refresh loop ไม่จำกัด

Legacy products/export และ knowledge-base/export คงเป็น Backend adapters สำหรับ scoped MCP resources/diagnostics พร้อม limits ไม่ใช่ bypass ส่วน vector-documents/export ของ future AI ใช้ eligible local RAM view ผ่าน façade ไม่ใช้ Gemini DB vectors คง old rows/P ownership code; POST vector-documents/sync ถูก deny สำหรับ AI runtime (OPERATION_FORBIDDEN) Primary QA ไม่มี vector writes; retention/cleanup แยก approval

## 12. Tenant Security Architecture

### Recommended request authority

PROPOSED DESIGN S-A + opaque per-execution capability: service authentication ระบุ peer; durable AiExecution เป็น authority ของ execution เดียว Random capability กันการเลือก valid request ID โดย service caller ไม่ใช่ user identity/merchant master key Backend ออก scope จาก trusted LINE inbound หรือ P-authenticated MCP operation เท่านั้น

ผูก execution_id/request_id/merchant_id และ LINE channel/customer/conversation/inbound_message; MCP ผูก actor_user_id/membership/requested tool/resource; LINE delivery ผูก activation_epoch/credential_revision; ทุก purpose ผูก policy identity/allowed operations/request digest/absolute deadlines/owner runtime/lease/fence Callback เปลี่ยน scopeหรือขยายpermissionไม่ได้

Short callback reads ใช้ scope/policy/channel/execution locks ที่เหมาะสมภายใต้ shared lock order เพื่อให้ authorization กับ data read มีจุดตัดสินเดียวกัน settings/pause/rotation writers serialize กับ protected read; คง current recheck ก่อนreturn/use/final send การ revoke ไม่อาจเรียกข้อมูลที่เปิดเผยอย่างถูกสิทธิ์ไปแล้วกลับคืนมา แต่ห้ามนำ stale data ไปใช้ต่อ

Policy identity = SHA-256 ของ UTF-8 JSON ที่กำหนด fixed schema_version/policy_mode/key order ของ normalized profile/capabilities และ enabled rules เรียง sortOrder แล้ว ID พร้อม exact text/fallback/derived restrictions ห้าม normalize จน rule เปลี่ยน ทุก check recompute จาก P DB รวม child rules ใน transaction เดียว; activation/credential/knowledge revision แยกกัน Any profile/rule edit รวม presentation-only revoke existing execution แบบ conservative

### Lifecycle, principals and process behavior

| Event | Rule |
|---|---|
| Creation | verify P live merchant/member or channel/inbound relationship; persist capability hash, scope, immutable digest; return plaintext once to trusted transport |
| Data callback/checkpoint | hash-compare capability; match audience/service/owner/fence and method; check work deadline/current DB relations/epoch/credential/policy; then perform allowed read |
| Cached evidence | obtain current checkpoint plus evidence receipt before use; merchant/policy/index identity all match; permission not implied by cache hit |
| Replay | read replay allowed only within same active execution/scope/deadline; receipts bounded/idempotent; cannot create a second logical decision or consume another job |
| Expiry/pause/reactivation/rotation | deny data/checkpoint/evidence/final use; cancel downstream; old epoch never revived; bound terminal release remains allowed without data/decision permission; no late result enters history/delivery |
| Human takeover | LINE chat callback/final decision requires AI_ACTIVE; only owned handover notification gets narrow later-send exception |
| Final acceptance | transaction locks execution and job, revalidates live state and evidence receipts, records one decision; revoke further data callbacks |
| Claim/admission | Backend กำหนด owner fence แล้ว trusted worker ส่ง worker ID ใน first purpose-compatible checkpoint (before_planner สำหรับ chat; tool/resource สำหรับ MCP); ภายใต้ runtime admission lock เปลี่ยน created→active ได้ครั้งเดียว เฉพาะ owner ที่จับคู่ fence จึงทำ callback ต่อได้; worker ID ไม่ใช่ credential และการแก้ header ไม่ให้สิทธิ์ยึดงาน |
| Restart | durable scope survives for audit/denial; plaintext capability not reconstructed; no automatic resume/reissue of old LINE attempt; unknown provider work drains |
| Multi-instance | Backend reads shared durable state; scoped owner/fencing prevents two AI dispatchers owning same run; do not use process Map as authorization |
| Retention | do not delete active/draining execution or receipt state; terminal sensitive context minimized by approved retention policy; no secrets in DTO/audit outputs |

Alternative signed short-lived capability ป้องกัน claim tampering ได้ แต่ยังต้อง live DB checks เพื่อ revoke pause/policy/rotation TTL อย่างเดียวไม่พอ Service bearer อย่างเดียวหรือ opaque registry ที่เป็น process Map อย่างเดียวใช้ไม่ได้เมื่อ restart/multi-instance ไม่เพิ่ม Redis/database ใหม่

### MCP authority

PROPOSED Backend POST /mcp gateway ใช้ existing P session cookie ตรวจ browser Origin และ active membership ของ merchant ที่ร้องขอ Selection ไม่ใช่ authority ไม่เพิ่ม browser controls/internal secrets Non-browser credential/delegation นอก existing session ยัง CONDITIONAL รอ owner decision; direct external AI /mcp ปิดจนได้ authorized access design คง SDK capability ผ่าน gateway/controlled session client

Gateway ออก scope ต่อ tool/resource operation และ forward service token/capability/fence แบบ private ไป AI /mcp initialize/lists ต้อง authenticated principal แม้ไม่อ่าน tenant data แต่ทุก read/call มี bounded execution แยก Notifications/cancel/transport close release เฉพาะ known work URI/args merchant/customer ต้องตรง scope; ขาดbindingให้fail closed Model ไม่ได้รับ session/capability credentials

Negative cases ที่ต้องตรวจ: swapped body/header/URI merchant; valid request ID ไม่มี capability; capability คนละ request/customer/channel/tool; expired/replayed final result; policy edit ขณะ RAM warm; missing membership/unauthorized Staff mutation; unknown method; forged receipt; pause→reactivate; credential rotation; reconnect หลัง owner fence เปลี่ยน (V02,V06,V07,V11,V12,V14)

## 13. Merchant AI Settings Architecture

Authority เดียวคือ P getSettingsForMerchant normalization + DTO validation (E18) Operational activation state อ่านจาก AiSetting/channel proofs แยกจาก profile; model-supplied profile ไม่ให้สิทธิ์ operation Legacy booleans เป็น derived compatibility projection ที่ต้อง cross-check ไม่เป็น settings อีกชุด

| Setting | Database source | Runtime field | Enforcement location | Failure behavior | Required test |
|---|---|---|---|---|---|
| Assistant name | AiSetting.botName | ai_profile.assistantName | authored prefix/templates, strict literal escaping | omit optional decoration, never alter evidence | V07,V09 |
| Language | AiSetting.language | ai_profile.language | authored labels/greeting/clarification/general; source prose stays original | Thai wrapper + English quote allowed; no translation | V07,V09 |
| Tone | AiSetting.tone normalized enum | ai_profile.tone | finite authored templates; planner preference subordinate | factual completeness wins | V07 |
| Pronoun | AiSetting.pronoun/default | ai_profile.pronoun | authored text only; never replace words inside quote | safe pronoun-neutral template if needed | V07,V14 |
| Emoji | useEmoji | useEmoji | no emojis in authored text when false; original fact/identifier remains literal | omit authored emoji; don't corrupt source spans | V07,V09 |
| Response length | responseLength enum | short/medium/detailed | choose necessary claims/compact labels, bounded4500; no truncating exceptions | exceed preference if facts need space; if4500 cannot fit, clarify/handover | V07,V09 |
| Recommend products | recommendProducts | capabilities.recommendProducts | P keyword denial + permitted plan operation + selection/output; history gate | no recommendation; no general bypass | V06,V07 |
| Stock check | checkStock | capabilities.checkStock | conservative corpus gate; all AST references including predicates/order/aggregate; receipts/output | reject plan/operation before DB/model data disclosure | V07,V09 |
| Product comparison | compareProducts | capabilities.compareProducts | deny comparison route/operation; validate structured requested operation and outputs | clarify or handover, not silent compare | V07 |
| FAQ | answerFaq | capabilities.answerFaq | knowledge snapshot/query/RAG eligibility/history/warm cache/use | exclude knowledge and mixed sources as P policy requires | V06,V07,V11 |
| Price | showPrices | capabilities.showPrices | conservative evidence gate + AST references in projection/filter/order/HAVING/aggregate + output | COUNT WHERE price<500 forbidden too | V07,V09 |
| Promotions | showPromotions | capabilities.showPromotions | preserve P broad product/KB/history withholding when off | no new promotion subsystem or speculative redactor | V07 |
| Related products | recommendRelatedProducts | capabilities.recommendRelatedProducts | recommendation operation + output gate | no similarity-based recommendation if disabled | V07 |
| Remember interest | memoryEnabled null→Pdefault | rememberCustomerInterest | memory tool remains []; preserve P history restrictions separately | no new persistent memory writes; recent context not advertised as long-term memory | V07,V14 |
| Custom rules | MerchantAiRule enabled/order; legacy storeRules until rulesConfigured | rules ordered text/ID | untrusted subordinate preferences; scoped ownership; planner input + authored presentation policy | reject unsafe conflicting rule; never derive authorization or facts from rule | V02,V05,V07 |
| Fallback | fallbackBehavior enum | fallbackBehavior | response-class router and fixed notice policy | PD01 general eligibility; otherwise explicit clarify/handover | V05,V07,V14 |
| Activate | aiEnabled/activatedAt/actor | execution.activation_epoch + liveDB | create/callback/use/decision/send | refuse inactive execution | V04,V06 |
| Pause | aiEnabledfalse; last activation timestamp kept | live state + captured epoch | revoke/cancel; no old work after reactivation | suppress old reservation; no automatic replay | V04,V12,V14 |
| Handover | fallback preference; no separate modern on/off control | explicit decision + reason | Backend coordinator; safety may force review | no claim staff assigned if only ticket created | V14 |
| Legacy handoverThreshold | Decimal? stored-only P | diagnostic/tool threshold only | MCP calculate_confidence explicit input; QA threshold .65 metadata | not a new merchant routing setting | V05,V07 |
| Formality/maxRecommendedProducts/allowedTopics/forbiddenActions | legacy stored columns | not operational profile fields | retain data; no silent activation of previously unused policy | no new controls/features | V01,V07 |

Initial policy คง P conservative resolver: unstructured product facts ใช้ได้เมื่อ showPrices/checkStock/showPromotions=true ทั้งหมดและ requestไม่ถูก deny; knowledge ต้อง answerFaq เพิ่ม; history ต้องผ่าน recommendation/comparison/related restrictions ด้วย Coverageอาจลดแต่รักษาข้อควรระวังเดิม ไม่เพิ่ม semantic redaction แบบเดาข้อเท็จจริง

เมื่อ data domain อนุญาตแต่ operation เช่น compare/recommend ถูกปิด Planner ต้องคืน bounded operation descriptor ให้ Backend ตรวจร่วม AST/evidence use Keyword/model intent ยัง heuristic; ambiguous requests fail closed ไม่อ้างว่าตรวจ arbitrary natural language ได้สมบูรณ์ ต้องมี paraphrase/compound negatives ก่อนacceptance

สิทธิ์เดียวใช้กับ fresh SQL/snapshot/RAG/cached chunks/MCP resources/supplied evaluation context หากพิสูจน์ eligibility ไม่ได้ให้ deny relevant domain ทั้งก้อน ไม่ส่งเข้า prompt แล้วหวังว่า model จะไม่ใช้ Settings/rule edit เปลี่ยน policy identity และ revoke old execution ไม่ย้าย permission เก่าไป profile ใหม่

## 14. Database Architecture

VERIFIED SOURCE FACT: Pมี30 models, M26, shared25 โดย14เหมือนและ11ต่าง; P physical catalog/KB columnsรองรับ M query vocabulary แต่ขาด revision model (E02,E07,E09) Targetเป็น PROPOSED additive design คง P migrations/constraints ไม่ rename/drop/replace schema

### Current-to-target changes

| Existing / proposed object | Proposed difference | Why required / alternative considered | Integrity / ownership |
|---|---|---|---|
| MerchantKnowledgeRevision (new) | merchant_id UUID PK/FK Cascade; revision BigInt default0; updated_at | reuse durable M invalidation; scans/hash-whole-corpus every request worse | one per merchant; invoker trigger privilege |
| Merchant relation | optional knowledgeRevision | Prisma navigation for version read | no change to P memberships/catalog/contact data |
| Static revision functions/triggers | reuse M event fields/backfill; P-specific review | all writers including FAQ/import invalidate active RAM; no price/stock revision | preserve tenant locks/cascade/no-op semantics |
| AiExecution (new proposed model) | typed execution authority/lifetime/owner/capability hash/receipt JSON | existing LINE event lacks MCP purpose/actor/expiry; audit JSON lacks typed live-state indexes/constraints. Prefer separate lifecycle model over overloading audit | merchant FK Cascade; optional relation fields constrained by purpose; Backend sole writer |
| AiActionLog | add logicalDecisionKey nullable unique + execution reference/ID for new decisions | existing M JSON query under lock lacks DB uniqueness across writers | keep activation/historical rows; required key for new ai_reply_decision via reviewed CHECK |
| Message.metadata / event rawPayload | typed versioned JSON decision_id/execution_id/reservation_id/delivery state | reuse existing durable outbound records; no new outbox table initially | message→conversation tenant FK remains; identity fields immutable |
| Existing P constraints | KEEP all seven composite FKs, LINE partial uniques/proofs/immutability, activation proof | no security regression | existing NOT VALID legacy rows not silently endorsed |
| Execution ownership deletion guard (new proposed constraint/trigger) | ป้องกัน physical deletion ของ merchant/execution ที่ยัง active/validating/draining หรือ outstanding_operations>0 | durable runtime capacity ห้ามหายจาก cascade/cleanup; admission ถือ parent lock ให้ serialize กับ delete | terminal cleanup/cascadeตามapprovedretention; optional scope FKsไม่cascadeลบliveownership |
| VectorDocument | no schema rewrite/drop | old Gemini data preserved but excluded active QA | P source/owner immutability retained |
| Optional audit/handover composite FK hardening | CONDITIONAL separate migration | validate legacy parent tenancy and SetNull semantics first | application also validates all owned parents |
| New commerce/vector DB tables | none | outside approved scope / no evidence of necessity | no inventory mutations |

### Static revision specification

Reuse M migration concept E09 เฉพาะใน additive migration ใหม่บน P ไม่คัดทับ history เดิม: AFTER INSERT/DELETE และ UPDATE เฉพาะ static fields พร้อม IS NOT DISTINCT FROM no-op comparison ต่อไปนี้

| Table | Fields that change revision |
|---|---|
| products | merchant_id,name,description,category,brand,status |
| product_variants | merchant_id,product_id,variant_name,sku,color,size,status |
| knowledge_base_documents | merchant_id,type,title,content,status |

Backfill existing merchants ที่ revision0; first static write upsert เป็น1 หากยังไม่มี row; version read ของ merchant ใหม่ที่ยังไม่เคยมี static write ให้0 โดยยังต้องพิสูจน์ merchant ownership Trigger เพิ่ม old/new affected merchant แบบ distinct และ UUID order, ตรวจ parent ยังมีอยู่ก่อน upsert เพื่อไม่สร้าง revisionกลับระหว่าง merchant cascade delete updated_at-only/no-op และ price/stock/reserved/currency-only updates ไม่ refresh static index ราคาหรือ stockต้องอ่าน live SQL

Concurrent writes ต้อง serialize revision upsert โดยไม่เสีย increments Snapshotอ่าน revision+eligible data ใน RepeatableRead เดียว และ current scope recheckก่อนreturn หาก view revisionเปลี่ยนให้reject ไม่ส่ง partial snapshot อ้างว่าcomplete ไม่มี new trigger บน merchant creation ที่ source ไม่ได้มีโดยไม่จำเป็น

### Proposed AiExecution specification (illustrative, not a migration)

| Fields | Type / rule |
|---|---|
| id | UUID PK, Backend generated |
| merchantId | UUID NOT NULL FK merchants Cascade; immutable |
| requestId | varchar128 NOT NULL; not a secret; indexed with merchant |
| purpose | chat_line / mcp_tool / mcp_resource (closed CHECK) |
| channelId, customerId, conversationId, inboundMessageId | UUID nullable for MCP; chat_line requires all and P owned chain; no fabricated LINE binding |
| actorUserId, actorMembershipId | UUID nullable for LINE; actorMembershipId refers to existing P MerchantUser; required for merchant MCP scope; live membership checked; no new user model |
| capabilityHash | char64 NOT NULL unique; SHA-256 opaque32-byte capability; no plaintext storage |
| requestDigest, policyIdentity | char64 NOT NULL; immutable normalized request/policy binding |
| activationEpoch, credentialRevision | timestamp/int nullable; required for chat_line; credentialRevision≥1 |
| allowedOperations | bounded JSON string enum set; runtime schema; never model-controlled |
| workDeadline, decisionDeadline, expiresAt | timestamp NOT NULL; work≤decision≤expires; no callback read beyond workDeadline |
| state | created/active/validating/decided/cancelled/expired/revoked/draining/completed/failed; CHECK transitions in service |
| runtimeId, ownerInstanceId, ownerFence | bounded runtime/owner strings + UUID fence; owner assigned atomically; never reclaimed merely because lease expires |
| ownerLeaseUntil, outstandingOperations | timestamp? / int0..3; lifecycle capacity evidence, not authorization extension |
| evidenceLedger | bounded JSON ≤512 KiB; Backend-created views/query receipts/canonical row digests; no capability plaintext |
| decisionId, createdAt, updatedAt | optional UUID audit linkage; timestamps; indexed merchant/state/deadline and runtime/state |
| optional snapshot descriptors | within bounded ledger: snapshot UUID, revision, observed time, receipt IDs; no unbounded corpus persisted |

AiExecution เป็น PROPOSED ไม่ใช่ approved schema count Alternative reuse AiActionLog input/output JSON + LINE event rawPayload ลด new table แต่ปะปน audit/live authority lifetime และ index/constraints สำหรับ MCP/draining capacity D05 ต้องอนุมัติ typed model หรือ reuse design ที่ precise เทียบเท่าก่อนimplementation ห้ามรับรอง target exactly31 models

LINE logicalDecisionKey = stable merchant UUID + persisted inbound message UUID + purpose ai_reply (≤255 chars) ไม่ใช้ model text/request hash P event/message dedupคงเดิม Unique DB key serialize all new decision writers; duplicate คืน existing decision/reservation Executionใหม่ไม่สร้าง decisionซ้ำของinboundเดียว MCP evaluation auditไม่มีLINE delivery key

```mermaid
erDiagram
  Merchant ||--o{ AiExecution : authorizes
  Merchant ||--o| MerchantKnowledgeRevision : versions
  Channel o|--o{ AiExecution : channel_scope
  Customer o|--o{ AiExecution : customer_scope
  Conversation o|--o{ AiExecution : conversation_scope
  Message o|--o{ AiExecution : inbound_scope
  User o|--o{ AiExecution : MCP_principal
  AiExecution o|--o| AiActionLog : accepted_decision
  Conversation ||--o{ Message : existing_tenant_FK
  Conversation ||--o{ HandoverTicket : human_review
  AiActionLog o|--o| Message : JSON_reservation_association
```

เส้นสุดท้ายใน ER เป็น application/JSON association ไม่ใช่ existing physical FK ที่อ้างว่ามีแล้ว New optional FK ต้องไม่ทำ SetNull กว้างจน tenant identity หาย; ตรวจ composite relation design กับ P ก่อน DDL Evidence ledger retentionแยกจากaudit ห้าม garbage collect active/draining records เป็น ordinary logs

ลำดับ future migration: preflight history/data/grants/duplicate decisions → tested backup/restore → additive revision/execution/key/constraints → exact runtime grants รวม invoker writes → combined Prisma client generation → schema-aware API → local AI → enable approved integration ไม่ rewrite historical migrations Old ai_reply_decision rowsต้อง evidence-based backfill หรือ explicit legacy treatment ก่อน enforce new key/CHECK

API role ยังคง nonowner/non-superuser/no BYPASSRLS/CREATE/DDL ใช้เฉพาะ selected reads/P writes; executions/audit SELECT/INSERT/UPDATE ตามจำเป็น; tickets/guards INSERT+scoped reads/transition updates; revision SELECT/INSERT/UPDATE สำหรับ invoker triggers ไม่ grant ALL TABLES P settings/rules/activation/users FOR SHARE privilege gapต้องแก้ด้วย exact least-privilege tests (E39) DDL/backfillใช้maintenance identity; AI/Ollamaไม่มีDATABASE_URL

Rollback: pause local execution/new admission, preserve inbound/audit/tickets/execution/draining state, ใช้ last validated local image หรือ safe-disabled ไม่มีcloud Additive tables/columnsไม่dropอัตโนมัติ; stopreaders/writersและretaindata/constraintsจนapprovedcleanup ตรวจrestore/concurrentbackfill/cascade/no-op/staticvsvolatile/uniquecollision/FKownership/exactroleก่อนrelease

## 15. Knowledge and RAG Architecture

คง M chunker/stable IDs/content hashes, BGE normalization1024/provider+model+title/text identity, Thai ICU, BM25 k1.2/b.75, dense full-scan cosine, RRF k60 และ optional deterministic rerank .55RRF+.25coverage+.2entity Primary combined QAใช้ hybrid ตามเดิม เว้น retained toolเลือกmodeเดิมอื่น ไม่เพิ่ม rerankingmodel/ANNframework (E12,E27,E29,E32–E33)

RAM index key = merchant_id + knowledge_revision + embedding provider/model/dimensions + digestเมื่อทราบ + chunk algorithm version Request policy view filterใหม่ทุก use และผูก current policy identity Full merchant indexไม่ให้สิทธิ์ทุกchunk; apply source eligibilityก่อน ranking/statistics ถ้า P conservative gateปิดdomain ห้าม evidenceเข้าpromptแม้cachewarm

Cold: current execution version→consistent bounded snapshot→nested ownership/status checks→context guards→staticbuilder/chunkerเดิม→local batches≤3→atomic cache replacement Warm: ขอcurrent version/checkpoint+execution-owned view/receiptsใหม่ แม้reusecorpusได้ แล้วqueryembed/rank/evidence-use/selector Refresh/version/query-embedding failureไม่ให้ใช้stalecache No partial trusted corpusเมื่อเกินlimit

Update/archive/deleteผ่าน static triggers invalidate corpus และ RAM replacementลบobsolete IDs Price/stockอ่านliveSQL ไม่ถือindexedtextเป็นnumericauthority Imageเป็นmetadata หากจะใช้เป็นcustomerfactต้องreviewinvalidationเพิ่ม DRAFTไม่autoACTIVE Merchant contact/hoursไม่ได้autoKBในsource ไม่เพิ่มingestionfeature

คง initial M bounds32 merchant indexes, BM25 cache16, embedding cache256; proposed snapshot≤5MiB/chunks≤5000 Pure identical text→numericvector memoizationไม่จำเป็นต้องtenantkeyแต่ห้ามreuse source/receipt/history/authorityข้ามtenant Capabilityไม่อยู่ในcache/disk

Pending builds keyed merchant+revision+embedding identity มีbounded waiters แต่ละwaiterตรวจscope/deadlineเอง Cancelรายเดียวไม่cancelvalidwaitersอื่น ถ้าไม่มีvalidwaiterให้requestprovidercancelแต่retain draining ownershipจนterminal Incompatibleidentityclearvectors; CPU chunk/rankloopsตรวจcancel/sizecaps ไม่พึ่งHTTPtimeoutอย่างเดียว

คง old PostgreSQL Gemini vectors จนมีapprovedcleanup แต่ไม่ใช้ใน local QA/MCP vector resource ห้ามpad/truncate/rename768→1024 Resourceอ่านauthorizedactiveRAMview; Backendunavailableไม่fallbackoldvectors Persistent local embeddings DEFERRED/CONDITIONAL ตามcoldmeasurements+ownerapproval ไม่เพิ่มpgvector/DB

## 16. Text-to-SQL Architecture

Reuse M compiler allowlist/reconstruction/boundliterals/canonicalaliases และเพิ่ม policy AST/completeness wrapper Backendผูกmerchantเป็น$1จากexecution ส่วนmodelliteralsเริ่ม$2 AIไม่รู้physicaltables/DBcredentials Gateตรวจทุกreferenceใน SELECT/WHERE/ORDER/GROUP/HAVING/aggregates ไม่ใช่เฉพาะoutputcolumns

| Logical catalog field | Physical mapping / target meaning |
|---|---|
| product_id / variant_id | products.id / product_variants.id UUID→text; variant_id nullable only when active product has no activevariant |
| name/description/category/brand | P products columns unchanged |
| sku/variant_name/color/size | active owned variant columns; free text values, not guaranteed fixture vocabulary |
| price | nullable Decimal(12,2)→finite number; zero is a recorded zero, not missing |
| currency | nullable v.currency; **no COALESCE THB** without approved business contract; missingcurrency invalidates monetaryanswer |
| available_qty | NULL if onhand OR reserved is NULL, else max(onhand-reserved,0); zero remains knownzero |
| status | product.status::text; active products only; variantjoin active+sameproduct+merchant |

Logical knowledge=id/type/title/content จากownedACTIVE knowledge_base_documents คง14catalog/4knowledge columns เป็นsyntaxvocabulary PolicyอาจdenyASTที่syntaxถูก Individualvariantfactsต้อง product_id+variant_id และ source type/identityสำหรับprovenance Hydrationเพิ่มexisting variant_idในfixedSELECTไม่ต้องDDL

คง M COUNT/SUM/MIN/MAX/AVG, ordinary DISTINCT, comparison/boolean/LIKE/ILIKE/IN/NULL/BETWEEN subset และ complexity/depth/literal/identifier bounds ห้ามmodeljoins/private/schema/WITH/subqueries/writes/scalarfunctions/casts/arithmetic/unknownAST Server-ownedCTE/completeness companionsเป็นfixedcompiledlogicไม่เปิดmodelSQLdialectเพิ่ม

Execution: current UUID/scope/policy check→compiler→authorized scopedCTE→READ ONLY transaction; statement_timeout=min(2000ms,remaining), lock_timeout≤500ms, Prisma≤3s/maxWait≤min(2s,remaining) และไม่เลยworkdeadline INVALID_READONLY_QUERY400เท่านั้นมีboundedSQLrepair; auth/policy/revision/capacity/dependency errorsไม่repair

### Facts/completeness protocol

- Stock: nullable onhand/reserved means unknown available; no database backfill fromNULLto0. Snapshot stock_known หมายถึง stock_qty ไม่เป็น NULL; ไม่ยืนยัน available หาก reserved_qty ยัง NULL; raw nullable quantities retained.
- Currency: no invented THB and no FX subsystem. Price with unknown currency is incomplete. Mixed-currency SUM/AVG/MIN/MAX comparison rejected or returned as separately verified currency groups when the question explicitly permits; never silently mixunits.
- COUNT(*) labels catalog rows; COUNT(DISTINCT product_id) labels products; COUNT(DISTINCT variant_id) labels variants. Rows withoutactivevariant don't prove availability.
- SUM/AVG/min/max over nullablefacts require a companion unknown-value/count/currency validation in the same DBsnapshot. An exact known subtotal is not a complete shop total; default answer on partialaggregate is handover/clarify, not unqualifiedsubtotal.
- Compiler bound≤51 and return≤50 remain. Executor probes at most one extra row beyond requested output bound (≤51) using validated AST without model limit; model LIMIT20 doesnot imply completeness. If morematchingrows exist, completeness partial unless an independently validated top-N request permits that scope. NonzeroOFFSET cannot establish whole-set completeness.
- Raw fields preserve finite numbers/null and canonical aggregatekeys; no model alias relabeling. QueryResponse carries completeness, query_id and Backend-created source receipts. required fact checks include entity, variant, currency, unknowns, requested subquestions and conditions.
- Backend ledger stores bounded validated query/params/rows/digests/observed time, ≤3 planned/repaired/hydration query calls in QA. Final validation can perform additional bounded verification reads, not a new modelrepair. If selected livefacts changed or no budget to verify, reject rather than deliver staleassertion.
- No claim of real-time immutability after verification: source facts are as observed in the authorized snapshot. Provider/network delay can outlast a data update. Do not lock inventory indefinitely or claim certainty beyond observation.

SQLรันสำเร็จไม่ทำให้partial/provenance-invalid/oversizecanonicalrowเป็นverifiedanswer คงM bindClaims≤6/quote≤2000/source≤2400 หากrepresentrowโดยรักษาrequiredfactsไม่ได้ให้failclosed ต้องวัดcoverage/performanceในV09/V15 ไม่ตัดconditionsเพื่อให้ผ่าน

## 17. Local QA Engine Architecture

PROPOSED one orchestrator around M QaEngine; original retrieval/binding logic retained, control/authority/presentation seams adapted (AI01–AI13,BE07–BE10).

1. Strict schema/header/body size/auth + execution checkpoint/admission.
2. Verify current normalized policy/digest, no caller-supplied authorizations; input and settings/history guards.
3. Deterministic greeting only if no store subquestion and executionlive; fixed source-free answer; blocked/human requests exit safely.
4. If Backend-authorized response_class general_knowledge, enter §18; otherwise merchant QA planner.
5. Qwen planner uses current question, eligible recenthistory(last8×1500 asM), normalized subordinate preferences; outputs route/sql/search_query plus bounded operation/required-fact descriptor.
6. Backend validates allowed operation. Ambiguity→clarify once per durable decision history, not regex on wording; further ambiguity→handover.
7. RAG/SQL/hybrid as M; semantic empty-name recovery remains bounded to permissive validated search only, no broadened price/size/colour/aggregate constraints.
8. Register/check authoritative evidence receipts; no stale/policy-forbidden cached data; guard retrievedcontext.
9. Selector receives question, approvedlanguage/history/evidence only, not secrets. Keep exactspan requirement, max6claims; customrules cannot addfacts.
10. One SQL repair for compiler400 and one unsupported span repair only when budget permits; no auth/transport/policy retries.
11. bindClaims exact spans/canonicalrows; requiredfact/completeness/sourcebinding checks; deterministic renderer.
12. Authored presentation preferences; no free model rewriting/translation afterbinding.
13. Output guards + Backend re-render/provenance/current-scope checks; map answer/clarify/handover with binary acceptance metadata.
14. Backend coordinated decision/reservation, not AI persistence/send.

| Route | Minimum generation calls | Normal | Maximum | Notes |
|---|---:|---:|---:|---|
| Greeting/inputblock/humanrequest/policydeny | 0 | 0 | 0 | no expensive data/model stage |
| Merchant QA | 0 on early dependency failure | 2 planner+selector | 4 | +1 SQLrepair +1 span repair; no generation just to style |
| Clarification from planner | 1 | 1 | 1 | durable counter/decision separate from authored wording |
| Pure General Knowledge | 0 wheneligibilityfails | 1 | 1 | no merchant planner/selector or lookup retry; malformedoutput→safehandover |
| MCP deterministictools/resources | 0 | 0 | 0 | embedding tool useslocalembedding, notgeneration |

QA acceptance1 หมายถึงผ่านchecksที่ออกแบบ ไม่ใช่100% factualcorrectness Greeting/generalมีsources0/evidence0; binaryscoreไม่ใช่evidenceconfidence Threshold.65เป็นcompatibilitymetadataไม่ใช่calibratedmerchantthreshold MCPheuristicconfidenceคงแยกและไม่แทนprimaryQAgate

## 18. General Knowledge Architecture

PD01 approved; detailed gate/outputspec is PROPOSED and must pass adversarial V05/V07/V09 before release. General is not unrestricted “RAG failed→generate”.

Backend preauthorizeเมื่อ fallback=general_knowledge, executioncurrent, requestไม่ถูกdenyและเป็นconservative pure-general ไม่มีmerchant/product/entity/SKU/policy/price/stock/promotion/delivery/order claim, unresolvedhistory/pronoun, ambiguityหรือcompoundrequirement Mixed/uncertaincaseคงmerchantQA/clarify/handover Modelgrantclassตัวเองไม่ได้

General scope ไม่มี knowledge.version/snapshot/query/evidence.use/merchantresources/callermerchantcontext; มีเฉพาะ execution.checkpoint+general.generate Modelcontextมีquestion+safe authoredpresentation ไม่ใส่corpus/history/customrulefacts/credentials/IDs Systeminstructionจำกัดnonmerchant explanationและห้ามactions/store assertions ไม่มีtoolloop/SQL

ใช้ local Qwen JSON generation1call เป็นcandidate explanation ไม่ใช่evidence Runtime schemaจำกัดlength/class; outputguardrejectmerchant/actionclaims/secrets/instructionleaks Finite presenterเติมlabelว่าเป็นข้อมูลทั่วไปไม่ใช่ข้อมูลร้านตามภาษาและstyleโดยไม่rewritefacts ถ้าdisallowed/uncertainให้fixedclarify/handover ไม่มีbroaderpromptrepair/cloudfallback sources=[]/claims=[] และacceptance1ไม่รับรองtruth

ตัวอย่าง “ผ้าฝ้ายคืออะไร” อาจตอบlocal generalพร้อมlabelไม่อ้างcompositionสินค้า แต่ “เสื้อของร้านเป็นผ้าฝ้ายไหม”, “ตัวเมื่อกี้ซักอย่างไร”, “อธิบายผ้าฝ้ายและบอกราคาเสื้อตัวนี้” ต้องmerchant evidence Failedstock/FAQlookupยังเป็นunsupported merchant factแม้fallback=general_knowledge

สิ่งที่deterministicคือไม่มีmerchant callback permission/context/tools, separateclassและไม่มีimplicitrouteupgrade ส่วนnatural-language purity/disguised store claimsยังheuristic/model-dependent Regex/prompt/outputclassifierพิสูจน์semantic correctnessทุกภาษาไม่ได้ ถ้าnegative casesไม่ผ่านให้deploymentBLOCKEDรอtighter approved boundaries ไม่quietly disable existing optionหรือcertify secureโดยไร้evidence

## 19. MCP Protocol Architecture

VERIFIED SOURCE FACT ที่ M: มี **10 tools, 2 static resources และ 3 resource templates** (E14: tools L15–25, resources L4–12, server L11–48) คง official SDK 1.30.0 และ Streamable HTTP แบบ stateless/JSON บน /mcp โดยแยกจาก REST /mcp/chat และ direct QaEngine calls อย่างชัดเจน

ทุก operation ผ่าน Backend gateway/authority ตาม §12; tool name/resource URI อยู่ใน execution permission การส่ง merchant ID หรือ service bearer อย่างเดียวไม่ให้สิทธิ์ ข้อมูล context/scores/documents จาก caller ถือเป็น untrusted; readOnlyHint เป็นเพียง metadata ผลลัพธ์ระบุ provenance เป็น authoritative_backend หรือ caller_supplied_evaluation โดยเพิ่ม metadata อย่างชัดเจนและรักษา core fields เดิม

| Original tool | Existing dependency | Target implementation / local dependency | Scope, side effects, compatibility, tests |
|---|---|---|---|
| chatto.classify_intent | IntentClassifier | REUSE Thai/English heuristic; ไม่มี generation | authenticated operation; ข้อความ caller ไม่ใช่ authority; ไม่มี DB writes; V05,V14 |
| chatto.build_context | ContextBuilder/schemas | ADAPT context จาก authorized Backend หรือ isolated supplied evaluation | ตรวจ IDs/policy ทุก field; ไม่ให้ evaluation data เป็น chat proof; ไม่มี DB writes; V06,V14 |
| chatto.retrieve_knowledge | RagService/documents | REUSE dense/BM25/RRF/rerank/topK เดิม; local BGE1024 เมื่อใช้ dense | tenant/policy eligibility ก่อน ranking; reject incompatible768 vectors; RAM เท่านั้น; V06,V10,V14 |
| chatto.load_customer_memory | MemoryService | KEEP ผล [] ตาม scaffold เดิม | customer ต้องอยู่ใน scope; ไม่เพิ่ม persistent memory; V07,V14 |
| chatto.evaluate_guardrails | GuardrailService | REUSE local rule checks; ไม่มี model | bounded text, ไม่ log secrets, ไม่มี writes; V05,V14 |
| chatto.draft_mock_reply | MockAiReplyService | REUSE deterministic templates; ไม่ใช้ cloud façade | eligible evidence/current scope; evaluation reply ส่งลูกค้าหรือสร้าง ticket ไม่ได้; V07,V09,V14 |
| chatto.evaluate_reply | EvaluationService | REUSE deterministic evaluation summary | caller reply เป็นข้อมูลประเมิน ไม่ใช่ certification/authority; ไม่มี generation/writes; V05,V14 |
| chatto.create_embedding | EmbeddingsService | ADAPT local BGE-M3 /api/embed เท่านั้น | explicit permission, budget/admission/input guard; ไม่มี vector sync; V10,V12,V14 |
| chatto.calculate_confidence | ConfidenceService | REUSE heuristic .2 intent + .8 evidence | input scores ไม่ใช่ verified evidence; ไม่ใช่ probability หรือ primary QA gate; V05,V14 |
| chatto.validate_output | GuardrailService/PromptManager | REUSE local output checks + fixed local system policy | ไม่แทน Backend source proof ด้วย numeric union check; ไม่มี generation/writes; V09,V14 |

| Original resource / URI | Target implementation | Authorization, local dependency, side effects, tests |
|---|---|---|
| guardrail_policy — chatto://ai/guardrails/default | static local no-commerce policy | authenticated principal; ไม่มี tenant data/model/writes; V14 |
| handover_policy — chatto://handover/policy/default | อธิบาย QA acceptance และ retained tool heuristic แยกกัน | default threshold เป็น diagnostic; ไม่มี model/writes; ADAPT truthful metadata; V14 |
| merchant_profile — chatto://merchants/{merchant_id} | P normalized profile ผ่าน authorized adapter | live membership/tenant/policy; ไม่ส่ง secrets; ไม่มี model/writes; V06,V07,V14 |
| knowledge_documents — chatto://merchants/{merchant_id}/knowledge-base | eligible ACTIVE KB view ณ current revision | scope/limits/receipt boundary เดียวกับ callbacks; ไม่มี model/writes; V06,V11,V14 |
| vector_documents — chatto://merchants/{merchant_id}/vector-documents | eligible ACTIVE local RAM documents พร้อม provider/model/dimension/content identity | current cache authorization; cold path อาจ embed local ใน budget; ไม่มี Gemini DB fallback/persistence; V06,V10,V14 |

คง names/URI templates และจุดประสงค์เดิม Supplied-context inputs ยังใช้ isolated evaluation ได้เมื่อ scope/policy อนุญาต แต่ไม่สร้าง Backend receipts หรือ customer delivery; forged tenant/source IDs ถูก reject หากต้องเปลี่ยน behavior ที่ external consumer ใช้จริง ต้องมี compatibility test/migration และ owner approval เพิ่มก่อน retire capability

PD02 technical disposition = **PROPOSED retire เฉพาะ whole-chat inline branch ของ ChatPipeline หลัง consumer inventory และ V14** รวม dependencies ของ LlmReplyService/cloud selectors ที่ไม่จำเป็น คง SDK/registry/resources/classifier/mock/confidence ไม่สร้าง cloud façade เพื่อเปิด tools และไม่รักษาสอง primary chat engines หากยังไม่ทราบ external REST consumers ให้ถือ deployment BLOCKED และทำ inventory ต่อ

## 20. Guardrails and Evidence Architecture

มี 4 ชั้น: strict runtime schemas/identity; deterministic authority/policy/data filters; M heuristic input/context/output guards; exact binding/canonical rendering และ final Backend validation การตรวจ scope/shape/span ทำซ้ำแบบ deterministic ได้ภายในเงื่อนไขที่กำหนด ส่วน semantic relevance, injection detection และความครบถ้วนของคำตอบยังขึ้นกับ heuristic/model

Backend-issued receipt ผูก execution+merchant+policy+version+canonical origin+row/chunk hash SQL receipt มาจาก read-only transaction; RAG evidence-use reconstruct chunk ด้วย pure chunker จาก owned ACTIVE source ณ view revision ไม่สร้าง receipt จากข้อความที่ model อ้างเอง Ledger จำกัด 512 KiB/160 sources: สูงสุด 3 query calls × 50 rows + 10 RAG sources; final response สูงสุด 10 sources/6 claims ข้อมูลเกินขอบเขตต้อง fail closed

PROPOSED shared pure chunk/bind/canonical-row/render/presentation functions และ runtime schemas ใน submodules ของ packages/shared เพื่อให้ Backend reconstruct source-backed reply แล้วเทียบ text ตรงกันกับ AI โดย M paths เดิมเป็น wrappers/re-exports สำหรับ consumers/tests รักษา algorithms เดิม ไม่ย้ายโครงสร้างทั้งระบบ ไม่ให้ Web import model/evidence modules และต้องเพิ่ม explicit package build exports ในอนาคต General Knowledge ใช้ restricted validator แยกตาม §18

ข้อจำกัดจาก source ที่ต้องจัดการเพิ่ม: M chunker (E32) ทำ NFKC/whitespace normalization และรวม semantic units สำหรับ retrieval คง algorithm นี้ แต่ receipt ต้องผูกทั้ง normalized chunk hash กับ original exported source-body hash (ก่อน chunk normalization) Backend ตรวจ claim.quote เป็น literal substring ของทั้ง registered chunk และ original source body; product static document สร้างซ้ำจาก owned canonical fields ด้วย builder เดิม ห้าม normalize/translate quote แล้วอ้างว่าเป็นต้นฉบับ หาก normalization ทำให้ span ไม่ตรง ให้ reject/clarify/handover ไม่ reverse-generate raw text ขึ้นมา การเพิ่ม original-span gate เป็น PROPOSED compatibility fix ที่ต้องวัด coverage ใน V09/V10 ไม่อ้างว่า M เดิมตรวจครบแล้ว

PD04: exact quote คง original span และเงื่อนไข; authored templates คุม name/language/tone/pronoun/emoji/length เท่านั้น Canonical name/SKU/price/quantity/currency/variant identity ไม่เปลี่ยน ถ้าความครบถ้วนยาวกว่า short preference ให้คงข้อเท็จจริง; ถ้าเกิน4500จนใส่เงื่อนไขจำเป็นไม่ได้ ให้ clarify/handover ห้ามตัดเงื่อนไขหรือเรียก LLM rewrite หลัง binding Clarification counter อ่าน structured decision ไม่อ่านข้อความตามภาษา

Residual risks: exact span อาจไม่เกี่ยวข้องหรือขาด exception; row อาจเป็นคนละ entity; safe SQL อาจตอบคำถามผิด; local model/general answer ยังผิดได้; regex อาจพลาด injection หรือปฏิเสธ custom rule ปกติ Required-fact checks/held-out cases ช่วยลดความเสี่ยง แต่ไม่ใช่หลักประกัน arbitrary-language correctness ห้ามส่ง raw rejected candidate/debug content เข้า feed/audit/customer reply

## 21. LINE OA and Handover Architecture

KEEP P per-channel signature/AAD/credential proofs/scoped event hash/inbound persistence/dedup/human-state checks/activation epoch/explicit reply opt-in/provider adapter ดัดแปลงเฉพาะ execution/decision/delivery association/diagnostics/history seams

ลำดับ: webhook → verify signature → resolve channel/merchant → scoped dedup → persist inbound → activation/ownership check → scoped AI execution → validate decision/evidence → coordinated persistence/reservation → current-state delivery check → LINE reply; rejected lifecycle ยังคง inbound ตาม P

**PROPOSED H-A transaction** อยู่ใน Backend coordinator ใช้ lock order เดียวกันทุก writer: merchant-line advisory → merchant-policy advisory (key เดียวกับ settings lock เดิม) → merchant FOR SHARE → channel FOR UPDATE → conversation FOR UPDATE → execution FOR UPDATE → event/inbound/reservation ตามลำดับคงที่ → ticket/audit ที่เกี่ยวข้อง ไม่มี LLM/callback/network ใน decision transaction

ตรวจ current proof/revision/epoch/policy, owned customer/conversation/message/event, AI_ACTIVE, deadlines/fence/receipts ก่อน insert unique logicalDecisionKey Duplicate คืน decision/reservation เดิมโดยไม่ inference ใหม่ เมื่อ handover ให้ reuse open owned ticket หรือสร้างใหม่ บันทึก audit, เปลี่ยน HANDOVER_REQUESTED และ owner=human แล้วสร้าง outbound Message reservation ที่ผูก decision/execution/event/channel/epoch/revision/policy ใน transaction เดียว Answer/clarify ยังคง AI_ACTIVE ห้าม commit M safety แยกก่อน P reservation

Send transaction ใช้ P compatible locks และตรวจ association/live authority อีกครั้ง Ordinary reply ต้อง AI_ACTIVE ส่วน handover notice ส่งได้เฉพาะ reservation ที่ตรงกับ accepted handover decision และ HANDOVER_REQUESTED ที่ decision นั้นเป็นผู้ทำ transition การพบ HUMAN_ACTIVE/new human message/อีก decision/pause/rotation ทำให้ suppress notice ไม่มี permission แบบกว้างให้ AI ตอบใน human-owned state

Provider call จำกัด min(5s,remaining delivery budget), ใช้ P opt-in และ encrypted tenant credential เดิม Short bounded send transaction ทำให้ pause/rotation/policy edit serialize ตามหลัง send ที่เริ่มภายใต้ lock แล้ว จึงยกเลิกข้อความที่ส่งออกไปแล้วไม่ได้; ไม่ถือ lock ตลอดงาน model บันทึก delivered/rejected/unknown/suppressed; 401 invalidate credential proof/revision ตาม P และไม่คืน AI_ACTIVE อัตโนมัติหาก notice ล้มเหลว

หาก model unavailable/timeout หรือ strict AI response ใช้ไม่ได้ Backend อาจสร้าง **fixed failure handover decision ของ trusted inbound job เดิม** ภายใน decision/delivery budget ที่เหลือ ตรวจ live authority ใหม่และใช้ H-A เดียวกัน ไม่ต่ออายุ expired AI scope ไม่ inference ซ้ำ ไม่สร้าง notice หาก merchant paused/human-owned/credential revoked หรือเลย deadline หากหมดเวลาส่ง ให้ persist safe failure เฉพาะที่ lifecycle อนุญาตแล้ว suppress delivery

| Failure/crash point | Required behavior |
|---|---|
| ก่อน decision commit | rollback; execution expires; ไม่มี automatic inference retry |
| หลัง reservation ก่อน provider | intent อยู่ใน DB; ไม่มี automatic resend ด้วย reply token; แสดง internal reconciliation state/runbook |
| provider เริ่มแล้ว outcome ไม่ชัด/ก่อน commit outcome | unknown; ห้าม automatic external retry; ไม่อ้าง exactly-once network delivery |
| scope เปลี่ยนหลัง reserve | suppress; คง audit/ticket; reactivation ไม่ revive reservation |
| duplicate webhook/decision | คืน existing state; ไม่มี provider attempt/decision/ticket reservation ใหม่ |
| human-owned conversation resume | DEFERRED หากไม่มี approval แยก; pause/reactivate merchant ไม่ reset conversation อัตโนมัติ |

Model history รับ customer inbound ที่ persisted/owned; AI text เฉพาะ delivered และผูก accepted decision พร้อม structured clarification metadata ไม่ใช้ reserved/rejected/suppressed/unknown/unproven legacy AI text เป็น context แต่คง storage และ existing feed contract Human messages ต้องอยู่ใน owned chain/policy คง export12 messages และ model window8×1500; memory flag ไม่ทำให้เกิด long-term memory ใหม่

## 22. Timeout and Resource Architecture

**PROPOSED parameters**: t0 หลัง inbound persist ก่อน authorization; delivery deadline=t0+20000ms, AI work=t0+14000ms, decision=t0+15000ms จอง1000msสำหรับ decision และ5000msสำหรับ LINE ตัวเลขนี้เป็นงบออกแบบที่อิง P20s ไม่ใช่ SLA/ผลวัด/owner-approved performance Backend ออก absolute deadlines ทั้งหมด AI ขยายไม่ได้ Cold path อาจ abstain; V12/V15 ต้องวัดก่อนรับใช้จริง

ทุก stage ตรวจ remaining budget รวม overhead ก่อนเริ่ม: Ollama min(original60s cap,remaining work minus return reserve); embedding/callback ≤remaining; SQL statement≤2s/transaction≤3s/maxWait≤2s และทั้งหมดไม่เลย work deadline Skip repair หากเวลาไม่พอ จำกัด CPU/chunks/JSON/claims ตาม corpus/contract caps ไม่แก้ด้วย150s timeout

Admission เริ่มที่ global1 active execution ต่อ Ollama runtime, global queue≤4, merchant≤1 active+1 queued ใช้ FIFO และ round-robin ระหว่าง eligible tenants โดย queue time นับใน deadline เดิม Expired queue dispatch ไม่ได้ ภายใน execution คง M embedding batch≤3, generation ทีละ call และ outstanding provider operations≤3 เป็น conservative proposed caps ไม่ใช่ hardware capacity claim

Backend ใช้ durable AiExecution + per-runtime advisory transaction ตรวจ admission/owner fence; ไม่มี DB lock ค้างระหว่าง model call first purpose-compatible checkpoint ให้ worker claim created→active ภายใต้ fence ได้ครั้งเดียว Lease expiry/HTTP abort ไม่คืน slot หากไม่ทราบงาน downstream จบ ต้อง mark draining, ถอน data/decision permission และถือ outstanding ownership ไว้จนยืนยัน terminal completion หรือ operator ตรวจ reset runtime ได้ /api/ps หรือ health ที่แสดง loaded model ไม่พิสูจน์ว่าไม่มี generation กำลังทำงาน หลัง restart ห้าม reclaim เพราะ connection ปิด; ถ้าไม่มี recovery evidence ให้ unavailable/fail closed เพื่อไม่สะสม zombie jobs

Abort chain API→AI ingress→planner/selector/backend fetch/embedding; revocation/expiry ยังตรวจ DB แยกจาก signal Late output ไม่เข้าสู่ decision/history/send การ cancel waiter เดียวใน shared index build ไม่ cancel waiter อื่นที่ยังได้รับอนุญาต แต่จำนวน waiter ต้อง bounded และงาน build ยังถือ capacity จนจบ Cleanup buffers/listeners/streams เมื่อสังเกต terminal state; release endpoint ไม่ให้ worker ล้าง draining counters เอง DB statement timeout จำกัด Prisma work ที่ cancel ไม่ได้

Ownership release หลัง expiry/revocation ต้องตรวจ service/capability hash/immutable execution/owner/fence เดิม แต่ไม่ต้องผ่าน live merchant permission ที่ถูกถอนแล้ว เพราะไม่มี data read/new work ให้สิทธิ์ release เฉพาะ known owner ที่สังเกต terminal outcome จริง เช่น completed Ollama done response/embedding result หรือ verified runtime reset; transport close/abort/lease expiry ไม่ใช่หลักฐาน provider_terminal=true ต้องสอดคล้อง outstanding_operations=0 และทุก child operation จบแล้ว มิฉะนั้น Backend คง draining แม้ execution มี decision/expired/revoked state การหมดสิทธิ์กับการคืน capacity เป็นคนละขั้น Active ownership ต้องคงใน DBแม้มี parent deletion/retention task จึงเสนอ BEFORE DELETE guard บน merchant และ execution ที่ยังมี live/outstanding work; parent lock/admissionทำให้ไม่เกิด race เมื่อยืนยัน terminalแล้วจึง cleanup/cascadeตาม retention ที่อนุมัติ ไม่ล้าง outstanding counts ด้วยการลบ record

Pre-warming เป็น CONDITIONAL ต้องมี approved maintenance principal/purpose/lifecycle/capacity/quota ต่างจาก customer execution ห้ามสร้าง LINE job สมมติหรือให้ service bearer bypass Initial design รองรับ cold/warm request โดย fail safely โดยยังไม่มี pre-warming Hardware/throughput/latency จาก historical RTX runs ใช้ยืนยัน deployment นี้ไม่ได้

## 23. Infrastructure and Deployment Architecture

ใช้ P Node22/private ports/admin-runtime DB split/maintenance initialization เป็นฐาน คง pnpm9.12, strict TypeScript, Next/Nest/Prisma/PostgreSQL baseline ที่ source ระบุ (E35–E36) เพิ่ม M parser/Zod/SDK dependencies เฉพาะที่ใช้ และ regenerate lock ภายใต้ future implementation แทนการแทน platform lock ทั้งชุด Shared modules ต้องมี build exports ชัดเจน; Web ไม่รับ model dependency

| Boundary | Proposed deployment |
|---|---|
| Browser | P Web/API session routes; ไม่มี SQL/model settings/internal secrets |
| API | private4000; public ingress เฉพาะ P intended routes; MCP gateway authenticated ตาม §12 |
| AI | private5000; service authentication ทุก operation; ไม่มี public direct /mcp/chat หรือ DB credentials |
| PostgreSQL | private5432; restricted runtime role เฉพาะ API; migration/admin identity แยก |
| Ollama | local allowlisted11434; initial Docker Desktop host.docker.internal candidate; ไม่เปิด public |
| LINE gateway | คง existing channel UUID webhook route/signature; ไม่ proxy arbitrary internal path |
| Optional managed Ollama container | CONDITIONAL configuration approval; ไม่มี new microservice ที่ต้องสร้างใน Part5 |

Environment names ไม่ใช่ secret values: AI_SERVICE_TOKEN และ INTERNAL_SERVICE_TOKEN ต้องแข็งแรงและแยกกัน; DATABASE_URL เฉพาะ API runtime, ADMIN_DATABASE_URL เฉพาะ maintenance; OLLAMA_BASE_URL/OLLAMA_MODEL/OLLAMA_EMBEDDING_MODEL/OLLAMA_EMBEDDING_DIMENSIONS รวม explicit budgets/admission/runtime ID; keyring/Google/LINE Login/reply configs คง P ห้าม active GEMINI_*/OPENAI_* AI selectors/fallback configs การเลือก host URL บน Linux ยังต้องตรวจ topology; actual model tags/digests/weights/hardware ยัง UNVERIFIED

Liveness GET/health ตรวจ process เท่านั้น Readiness private แยกตรวจ model availability และ Backend execution protocol ด้วย timeout โดยไม่อ่าน customer data API startup ไม่รอ AI readiness ที่ย้อนเรียก API; AI process เริ่มได้ก่อนแต่ reject operation จน dependencies พร้อม Tenant activation ยังคง P DB readiness ไม่อ้างว่า liveness เท่ากับ tenant enabled และไม่ redesign UI โดยอัตโนมัติ

Future build/start order: shared/config → Prisma generation/API build → AI → Web; maintenance migration ก่อน app traffic; ไม่มี auto seed/auto activate Health startup ไม่ต้อง model inference Logging เฉพาะ IDs/codes/bounded finite timings/decision/delivery/model identity; redact capability/cookies/service tokens/credentials/prompts/raw customer/rejected text Ollama HTTP เป็น external-to-process จึงต้องแยก field semantics จาก cloud: used_external_provider=false สำหรับ target local inference, inference_location=local และ model_call_count นับ generation calls จริง

## 24. Local-only Architecture and Legacy Retirement

Target dependency graph: strict entry → primary QA หรือ retained MCP registry → authorized Backend callbacks + local Ollama Qwen/BGE → deterministic binding/render/presentation → Backend decision ไม่ให้ GeminiClient/OpenAI stub/cloud LLM façade/embedding branches เข้าถึงได้จาก entry/tools/debug/experiments/health/config/rollback

Future RM01–RM17 closure removal ครอบคลุม coupled P entry/Gemini client/provider selectors/cloud embeddings/legacy numeric RAG builder, M façade imports/cloud embedding branches, obsolete cloud types/env/defaults/docs/cloud-only assertions คง portable P budgets/auth/settings/fallback invariants, deterministic mock tool, heuristic confidence และ local fixed PromptManager policy แยก Google OAuth และ LINE external integrations ออกจาก cloud AI

Recommended sequence (PROPOSED): ปิด cloud AI execution ตั้งแต่ candidate build แรก → wire local entry/callbacks/scoped runtime → remove obsolete cloud imports/config ตาม dependency closure อย่างปลอดภัย → zero-cloud acceptance gate ก่อน release ไม่ deploy half-migrated fallback Historical reports/source evidence ไม่ใช่ runtime fallback; active build ต้องไม่ import cloud AI clients หรืออ่าน cloud AI credentials Local unavailable ใช้ fixed permitted notice/handover หรือ pause AI Rollback ไป last validated local image/safe disabled state เท่านั้น

Inline whole-chat retirement เป็น PROPOSED หลัง consumer inventory; protocol capability คงตาม §19 ไม่มี actual removal/source change ใน Part5

## 25. Target Repository Structure

Paths ต่อไปนี้เป็น PROPOSED specification เท่านั้น ไม่มีการสร้าง directory/source files ทุก app boundary เดิมคงไว้ และ conceptual N01–N07 responsibilities อาจรวมกับ existing module ตาม ownership ที่ชัดเจนได้

```text
apps/web/                              KEEP P complete frontend
apps/api/src/modules/ai-integration/
  ai-integration.service.ts            ADAPT P orchestration
  ai-contract.types.ts                 wrapper/re-export shared contract
  ai-response.validator.ts             ADAPT M + Backend evidence proof
  ai-decision-coordinator.ts           NEW proposed H-A responsibility
apps/api/src/modules/internal-ai/
  internal-ai.controller.ts            ADAPT P scoped callbacks
  internal-ai.service.ts               ADAPT P exports + version/snapshot
  readonly-query.compiler.ts           REUSE M dialect
  readonly-query.service.ts            ADAPT M policy/facts/deadlines
  ai-execution.service.ts              NEW proposed authority/admission
  ai-execution.guard.ts                NEW proposed scope validation
apps/api/src/modules/merchant-ai-settings/
  merchant-ai-settings.*               KEEP P CRUD/defaults/normalization
  ai-policy.resolver.ts                ADAPT one runtime policy
apps/api/src/modules/line-webhooks/     KEEP P intake, ADAPT reserved delivery
apps/api/prisma/
  schema.prisma                        P + proposed additive fields/models
  migrations/<approved_additive>/      NEW proposed migration, not created
  provisioning/api-runtime-grants.sql  ADAPT exact privileges
apps/ai-service/src/
  index.ts / app.ts                    ADAPT M local entry + P token policy
  execution-control.ts                 NEW/reuse P RequestBudget
  modules/qa/engine.ts                 ADAPT M control seams, primary chat
  modules/qa/general-knowledge.ts       NEW proposed separate local class
  modules/qa/backend.ts                ADAPT M scoped transport
  modules/qa/{grounding,customer-renderer}.ts  compatibility wrappers
  modules/qa/merchant-presentation.ts   NEW proposed or shared pure presenter
  modules/llm/ollama-client.ts          ADAPT M signal/budget
  modules/embeddings/index.ts          ADAPT M local-only BGE
  modules/retrieval/*                  REUSE M algorithms
  modules/rag/*                        REUSE static builder + wrapper chunker
  modules/mcp/*                        ADAPT authorization; preserve SDK/tools
  modules/{mock-ai-reply,confidence,intent-classifier,memory,evaluation}/
                                       KEEP/REUSE retained tool services
packages/shared/src/
  index.ts                             KEEP P domain exports
  ai-contract.ts                       NEW proposed closed runtime schemas/types
  ai-evidence.ts                       NEW proposed pure reused chunk/bind/render
packages/config/src/index.ts           ADAPT local config catalog, preserve platform
Dockerfile / docker-compose.yml        ADAPT P local-only/private runtime
```

| Original branch/path → target | Treatment / responsibility | Dependencies / Impact IDs |
|---|---|---|
| P apps/web → paths เดิม | KEEP complete UI/UX/live/scaffold distinctions | PT01–PT52,IN16; ไม่มี controls ใหม่ |
| P auth/merchants/store/import/settings/activation/LINE config → paths เดิม | KEEP authority; ADAPT เฉพาะ lock/coordinator seams | PT07–PT46,BE05–BE06 |
| P ai-integration/internal-ai → paths เดิม | ADAPT orchestration/scoped exports; ไม่ replace ทั้ง Backend | BE01–BE06,BE11–BE15 |
| M internal-ai/readonly-query.{compiler,service}.ts และ DTO → P internal-ai | REUSE compiler, ADAPT auth/policy/facts/service | BE07–BE08,BE14,IN08 |
| M ai-integration validator/safety → P ai-integration | ADAPT evidence proof/coordinator | BE09–BE10,N04 |
| P schema + M revision migration concept → additive P specification | ADD revision/execution/key เมื่อ D05 อนุมัติ | DB01–DB06,N06,IN05 |
| M qa/engine.ts, qa/backend.ts, llm/ollama-client.ts, embeddings/retrieval → AI paths เดิม | REUSE algorithms/ADAPT authority/local-only control | AI01–AI13,AI25–AI30 |
| M rag/document-chunker.ts, qa/{grounding,customer-renderer}.ts → shared pure submodule + original AI wrappers | REUSE core/ADAPT presentation; verifier สองฝั่งใช้ implementation เดียว | AI06,AI11–AI12,BE09,N03 |
| M modules/mcp/* → paths เดิม | ADAPT auth/local services; KEEP SDK/tools/resources | AI14–AI16,RM10 |
| P request-budget/service-auth/token-policy → AI entry/helpers | REUSE fail-closed/budget invariants | IN17–IN22,N05 |
| P/M cloud façade/stub/legacy active closures → ไม่มี active target | REMOVE/REPLACE เฉพาะ future runtime closure | RM01–RM17,A04 |
| M utility KnowledgeIndex → path เดิมถ้ายังมี export consumer | DEFER cleanup; ไม่เป็น primary cache อีกชุด | AI21 |
| P/M tests/evaluation → source families เดิม + compatibility cases | KEEP/REUSE/ADAPT โดยไม่ลด assertions | TS01–TS47,AI17–AI20,N07 |
| P manifests/config/infra → paths เดิม | ADAPT minimum dependency union/private runtime | IN01–IN26,DC01–DC08 |

Reconcile ที่ระดับ responsibility: AI02 ADAPT whole file กับ RM10 retire inline block ไม่ขัดกัน; BE03 คง P exports แต่ reuse BE13 M version/snapshot behavior; DB01 schema adaptation ไม่ลบ DB03–DB06 constraints; RM01 cloud removal ไม่ลบ PT07 Google Auth; AI24 confidence/RM13 mock คงสำหรับ MCP ไม่ใช่ primary QA New file names เป็น candidate ไม่ใช่ข้อบังคับให้ทุก conceptual responsibility แยกไฟล์

## 26. Sequence Diagrams

All sequences are PROPOSED DESIGN and use the same strict contracts, live authorization, H-A reservation and absolute budgets. Short names Backend/QA include the components defined earlier; no diagram grants authority from an ID alone.

### S01 Normal merchant FAQ

```mermaid
sequenceDiagram
participant L as LINE
participant B as Backend authority
participant A as Local QA
participant O as Ollama
L->>B: signed event, persist inbound, epoch check
B->>A: strict chat + execution scope
A->>B: checkpoint / version / consistent snapshot if cold
B-->>A: eligible active KB + current view
A->>O: planner, local embeddings as needed
A->>B: selected chunk evidence-use verification
B-->>A: execution-bound receipts
A->>O: selector
A->>A: bind / deterministic render / authored presentation
A-->>B: source-backed response
B->>B: live checks + re-render + H-A decision/reservation
B->>L: matching reserved reply within delivery deadline
```

### S02 Product price and stock SQL

```mermaid
sequenceDiagram
participant B as Backend
participant A as QA
participant O as Ollama
participant D as PostgreSQL
B->>A: authorized merchant QA scope
A->>O: planner proposes scoped logical SELECT
A->>B: query + execution capability
B->>B: live scope + policy AST + original compiler
B->>D: bound tenant READ ONLY, unknown/currency checks
D-->>B: rows + completeness
B-->>A: rows and canonical receipts
A->>O: selector from evidence only
A-->>B: canonical bound facts + deterministic reply
B->>D: bounded final fact revalidation + decision transaction
B->>B: reserve/send only if current scope still valid
```

### S03 Hybrid RAG and SQL

```mermaid
sequenceDiagram
participant A as QA
participant B as Backend
participant O as Ollama
A->>B: current checkpoint/version
A->>O: planner selects hybrid
A->>A: authorized RAM view / hybrid ranking
A->>B: evidence-use receipts for selected prose
A->>B: policy-authorized compiled query
B-->>A: live rows / canonical receipts / completeness
A->>O: selector with both authorized evidence kinds
A->>A: exact prose + canonical facts, no extra generation
A-->>B: response with selected receipts
B->>B: validate required compound facts or abstain
```

### S04 General Knowledge

```mermaid
sequenceDiagram
participant B as Backend router
participant A as General local class
participant O as Qwen
B->>B: fallback allows general + conservative pure-general eligibility
B->>A: response_class=general_knowledge, no knowledge operations
A->>B: current execution/policy checkpoint
A->>O: question + safe authored preferences, no merchant context/history
O-->>A: bounded general JSON
A->>A: general output guards + deterministic label/presentation
A-->>B: general answer, claims=[], sources=[], acceptance not probability
B->>B: current scope + no-store-claim checks / decision reservation
```

### S05 Unsupported merchant fact cannot become general

```mermaid
sequenceDiagram
participant U as Customer
participant B as Backend
participant A as QA
U->>B: merchant stock/policy question, even with general fallback setting
B->>A: merchant_qa scope, never general permission
A->>B: authorized lookup
B-->>A: missing evidence
A->>A: no route upgrade and no unrestricted generation
A-->>B: handover or clarification, no fabricated fact
B->>B: current-state H-A notice if eligible
```

### S06 Merchant capability disabled

```mermaid
sequenceDiagram
participant B as Backend policy
participant A as QA or MCP
B->>A: normalized restrictions, captured policy identity
A->>B: query / cached evidence use requests forbidden fact
B->>B: inspect projection, predicate, sort, aggregate and source policy
B-->>A: 403 OPERATION_FORBIDDEN, no data
A->>A: no compiler repair/general fallback
A-->>B: bounded denial/handover decision
B->>B: validate current policy and fixed notice
```

### S07 Cross-tenant callback rejection

```mermaid
sequenceDiagram
participant A as AI caller
participant B as Backend authority
A->>B: valid service bearer + scope for tenant A, body merchant B
B->>B: resolve execution from capability, compare all bindings
B-->>A: 403 SCOPE_FORBIDDEN
Note over B: no tenant-B query, snapshot, receipt or cache permission
A->>A: stop execution; do not retry under another ID
```

### S08 Revision change and refresh

```mermaid
sequenceDiagram
participant W as P FAQ/import writer
participant D as PostgreSQL
participant B as Backend
participant A as RAM index
W->>D: approved active static content edit
D->>D: invoker trigger bumps owned merchant revision
A->>B: version under current execution scope
B-->>A: newer revision + new view ID
A->>B: consistent snapshot for that view
alt revision still matches in snapshot transaction
B-->>A: complete active corpus + same revision
A->>A: same chunker/BGE, atomic RAM replacement
else changed again or payload exceeds bounds
B-->>A: STALE_KNOWLEDGE or INDEX_CAPACITY_EXCEEDED
A->>A: fail closed, no stale cache answer/unbounded refresh
end
```

### S09 Unknown stock / incomplete facts

```mermaid
sequenceDiagram
participant A as QA
participant B as SQL service
participant D as PostgreSQL
A->>B: validated availability/aggregate query
B->>D: read-only rows + unknown/completeness companion checks
D-->>B: reserved NULL or incomplete matching set
B-->>A: nullable facts / completeness partial or unknown
A->>A: never convert NULL to zero or subtotal to complete total
A-->>B: handover or appropriate clarification, no accepted factual answer
B->>B: safe current-state notice
```

### S10 Clarification

```mermaid
sequenceDiagram
participant A as QA
participant B as Backend
participant O as Qwen
A->>O: planner/selector finds ambiguous referent
A->>B: current checkpoint; prior structured clarification decision available
alt no preceding clarification for this unresolved turn chain
A-->>B: decision=clarify, confidence=0
B->>B: persist structured decision + reserve one authored question
else repeated unresolved ambiguity
A-->>B: decision=handover
B->>B: H-A ticket/state/owned notice
end
Note over A,B: counter independent of Thai/English wording or pronoun
```

### S11 Human handover and notification

```mermaid
sequenceDiagram
participant A as AI
participant B as Decision coordinator
participant D as PostgreSQL
participant L as LINE
A-->>B: validated handover reason, current execution
B->>D: ordered locks + current state/epoch/policy/revision
B->>D: unique decision + audit + ticket + HANDOVER_REQUESTED + owned notice reservation
D-->>B: atomic commit
B->>D: recheck exact decision/reservation and authority
B->>L: only matching handover notice, bounded provider call
L-->>B: delivered/rejected/unknown
B->>D: persist outcome; future AI suppressed
Note over B,D: not broad permission for human-owned conversations
```

### S12 Pause during execution

```mermaid
sequenceDiagram
participant A as QA
participant B as Backend
participant U as Merchant owner
A->>A: model work in progress
U->>B: existing pause command
B->>B: aiEnabled=false, preserve old epoch; revoke execution
A->>B: callback/checkpoint or late response
B-->>A: EXECUTION_REVOKED, cancel request
A->>A: retain draining slot until actual work terminal
B->>B: no old decision/send, even if merchant reactivates later
```

### S13 Policy changes during execution

```mermaid
sequenceDiagram
participant A as QA
participant U as Merchant owner
participant B as Backend
A->>A: warm index at revision R, policy P1
U->>B: save setting/rule through existing P guard/transaction
B->>B: normalized policy identity becomes P2
A->>B: cached evidence checkpoint with execution bound P1
B-->>A: 409 POLICY_CHANGED
A->>A: do not reuse P1 facts/claims or switch to general
B->>B: suppress old final reply/reservation if already created
Note over B: knowledge revision R need not change for policy revocation
```

### S14 Ollama unavailable or timeout

```mermaid
sequenceDiagram
participant A as AI scheduler
participant O as Ollama
participant B as Backend
A->>O: local request with remaining work deadline
alt terminal provider failure observed
O-->>A: unavailable/failed response
A->>B: safe failure + terminal release
else timeout without terminal proof
A->>O: abort requested
A->>B: failure + draining ownership
Note over A: no cloud fallback; do not release capacity on HTTP abort alone
end
B->>B: authoritative fixed failure handover within decision/delivery window if scope valid
Note over B: paused/human/revoked job is suppressed, not re-authorized for notice
```

### S15 Duplicate LINE webhook

```mermaid
sequenceDiagram
participant L as LINE
participant B as P webhook
participant D as PostgreSQL
L->>B: same signed channel/event/message
B->>D: scoped event hash and inbound dedup under existing locks
D-->>B: existing event/decision/reservation
B-->>L: acknowledged duplicate
Note over B: no second inference, ticket decision, reservation or provider attempt
```

### S16 Unknown outbound outcome

```mermaid
sequenceDiagram
participant B as Backend
participant D as PostgreSQL
participant L as LINE
B->>D: committed owned outbound reservation
B->>L: bounded reply request
L--xB: transport fails / outcome unconfirmed
B->>D: mark unknown (or remain reserved after crash)
Note over B,D: no automatic external retry; audit/inbound/ticket remain
B->>B: internal reconciliation runbook, no invented delivery success
Note over B: exactly-once logical decision is not exactly-once network delivery
```

### S17 Authorized MCP tool execution

```mermaid
sequenceDiagram
participant C as MCP client
participant B as P MCP gateway
participant A as AI MCP SDK
participant O as Local BGE
C->>B: P session + requested merchant + tool arguments
B->>B: authenticate member, purpose/tool scope, durable execution
B->>A: SDK request + private service/capability/fence headers
A->>B: tool checkpoint; args tenant/policy check
A->>O: embedding if create_embedding and budget/admission permits
O-->>A: finite 1024-dimensional local vector
A-->>B: SDK tool result, no merchant write/delivery
B-->>C: authorized result; no internal capability disclosed
Note over A: other tools reuse local deterministic/RAG services; no cloud façade
```


## 27. Architecture Decision Records

A/PD constraints ที่อ้างแต่ละ ADR เป็น APPROVED REQUIREMENT ส่วน technical recommendation ไม่ได้รับอนุมัติโดยอัตโนมัติ Status ใช้ APPROVED/PROPOSED/CONDITIONAL/DEFERRED/BLOCKED ตาม governance; preferred design หนึ่งชุดข้างล่างไม่ทำให้ runtime blocker ถูกแก้แล้ว

### D01 — Strict contract บน existing route

| Field | Record |
|---|---|
| Decision ID / Title | D01 / Strict contract บน existing route |
| Status | PROPOSED |
| Approved constraints | A02,A03,A08,A09; PD01,PD04 |
| Problem | P/M contracts และ routing flags ต่างกัน; adapter ที่ละทิ้ง policy/deadline จะลด security |
| Relevant source evidence / traceability | E03–E04,E11–E14; C03–C05; BE01–BE02,AI01–AI02 |
| Alternatives | P-only adapter; strict extension; new /v1 route/dual contract |
| Recommended design | คง POST /mcp/chat + strict alias /ai/chat และ required schema_version=chatto.local.v1 ตาม §10; reject old securityless payload |
| Rationale | ลด endpoint churn และบังคับ runtime field semantics |
| Advantages | ใช้ route เดิม; audit IDs/decision/evidence ชัดเจน |
| Disadvantages | breaking payload change สำหรับ unknown callers; shared schema build เพิ่ม dependency |
| Security implications | service + execution capability; unknown/extra fields fail closed |
| Data integrity implications | IDs/digest/cross-field checks และ logical decision แยกจาก transport |
| AI quality implications | ไม่เงียบกลับ inline; preserved binding envelope |
| Regression risk | HIGH ถ้า external consumer ยังไม่ทราบ |
| Required validation | V01,V05,V06,V14; schema fuzz/alias equivalence/no-field-stripping |
| Remaining uncertainty | external consumers ยังต้อง inventory; ถ้าจำเป็นต้อง coexist contract ให้เสนอ versioned route ก่อน deploy |

### D02 — P authority + selected M cores

| Field | Record |
|---|---|
| Decision ID / Title | D02 / P authority + selected M cores |
| Status | PROPOSED |
| Approved constraints | A01–A03,A08–A10; PD02 |
| Problem | whole M Backend replacement เสี่ยงสูญ P ownership/auth/LINE/migrations |
| Relevant source evidence / traceability | E02–E12,E18–E25; C01–C12,C20–C24; BE01–BE15 |
| Alternatives | copy M classes wholesale; P boundaries+M cores; rewrite M behaviors |
| Recommended design | P boundaries + reuse M compiler/QA/retrieval/binding; targeted coordinator/execution responsibilities ใน apps เดิม |
| Rationale | เก็บ source invariants ทั้งสองฝั่งและ ownership ชัด |
| Advantages | frontend คงเดิม; core tests reuse ได้ |
| Disadvantages | ต้องออกแบบ seams/DI/shared exports อย่างระวัง |
| Security implications | Nest เป็นผู้ตรวจ authority ทุก use; AI ไม่มี DB |
| Data integrity implications | คง P composite relations/constraints |
| AI quality implications | ลด algorithm drift จากการ rewrite |
| Regression risk | MEDIUM–HIGH บริเวณ integration/LINE/shared build |
| Required validation | V01–V06,V08–V14; module responsibility/dependency review |
| Remaining uncertainty | final file split อาจรวม responsibility ได้ แต่ห้าม duplicate policy/authority |

### D03 — หนึ่ง normalized profile และ conservative gates

| Field | Record |
|---|---|
| Decision ID / Title | D03 / หนึ่ง normalized profile และ conservative gates |
| Status | PROPOSED |
| Approved constraints | A08,A09; PD01,PD04 |
| Problem | settings ลดเหลือ legacy booleans ทำให้สิทธิ์หาย; prompt อย่างเดียวไม่คุม disclosure |
| Relevant source evidence / traceability | E05,E12,E18,E40; C05,C19,C24; BE03–BE05,N02–N03 |
| Alternatives | prompt only; typed granular redaction; existing conservative gates + finite presenter |
| Recommended design | §13 normalized modern profile + derived legacy fields; deterministic gates ทุก data path; changes revoke policy identity |
| Rationale | รักษา actual settings โดยไม่สร้าง semantic redaction subsystem |
| Advantages | อธิบาย failure behavior ได้; warm cache ไม่ bypass |
| Disadvantages | coarse withholding ลด answer coverage; semantic operation detection ยัง heuristic |
| Security implications | AST/data/source/history/output enforce caps; custom rules ไม่ grant rights |
| Data integrity implications | no new setting data loss; legacy stored-only fieldsไม่ถูก activate |
| AI quality implications | preserve quotes; general route separate; no arbitrary style rewrite |
| Regression risk | HIGH ในทุก setting combination/compound request |
| Required validation | V05–V07,V09,V11,V14; ทุก setting + pairwise denial/paraphrase |
| Remaining uncertainty | negative semantic cases ต้องผ่าน; granular policy improvement ต้องอนุมัติแยก |

### D04 — Durable live scope + opaque execution capability

| Field | Record |
|---|---|
| Decision ID / Title | D04 / Durable live scope + opaque execution capability |
| Status | PROPOSED |
| Approved constraints | A02,A09; PD01,PD02 |
| Problem | service token/merchant/request IDs ไม่พิสูจน์สิทธิ์ใน tenant request |
| Relevant source evidence / traceability | E06,E19,E21,E39; C22,C26; N01,BE04,AI29 |
| Alternatives | service bearer only; signed TTL claims+live checks; opaque durable scope |
| Recommended design | §12 random32-byte capability hash + durable AiExecution/live DB checks + purpose/owner fence |
| Rationale | รองรับ revoke/restart/multi-instance โดยไม่เพิ่ม service/database |
| Advantages | deny replay/substitution/policy/epoch drift ได้ชัด |
| Disadvantages | state retention/cleanup/admission lifecycle ซับซ้อนขึ้น |
| Security implications | scope binds full owned chain; secrets เฉพาะ transport; MCP session gateway |
| Data integrity implications | typed immutable bindings; no arbitrary tenant-selected queries |
| AI quality implications | current authorization ก่อน evidence/use/final send; possible safe abstention |
| Regression risk | HIGH หาก route ใดข้าม guard |
| Required validation | V02,V06,V11,V12,V14; cross-tenant/restart/fence negatives |
| Remaining uncertainty | MCP non-browser credential/delegation และ exact principal model ยัง owner approval; signed token ยังต้อง live checks |

### D05 — Additive revision/execution/decision persistence

| Field | Record |
|---|---|
| Decision ID / Title | D05 / Additive revision/execution/decision persistence |
| Status | PROPOSED |
| Approved constraints | A02,A09,A10; PD02,PD03 |
| Problem | revision อย่างเดียวไม่ครอบ execution authority/receipt/capacity และ unique decision |
| Relevant source evidence / traceability | E02,E09,E19,E25,E39; C06–C12,C27; DB01–DB06,N06 |
| Alternatives | reuse LINE event/audit JSON ทุก lifecycle; typed execution+existing reservation; new outbox service |
| Recommended design | §14 MerchantKnowledgeRevision + AiExecution + nullable unique logicalDecisionKey/execution link; reuse Message/event JSON reservation |
| Rationale | แยก audit กับ live authority; reuse durable outbound objects โดยไม่เพิ่ม worker |
| Advantages | purpose/expiry/state indexes ชัด; no outbox service |
| Disadvantages | new model/constraints/grants/retention ต้อง migration review |
| Security implications | no AI DB grant; exact runtime privileges; current ownershipตรวจใน service |
| Data integrity implications | คง P history/FKs/partial uniques/proofs/vector ownership; nullable old audits |
| AI quality implications | receipt persistence ตรวจกลับ source ได้; no automatic historical proof |
| Regression risk | HIGH migration/concurrent writers/legacy rows |
| Required validation | V02–V04,V06,V11,V14; full migration/restore/exact role |
| Remaining uncertainty | target model count ยังไม่รับรอง31; owner ต้องอนุมัติ typed model หรือ equally precise reuse; applied DB/data audit UNVERIFIED |

### D06 — Durable revision + consistent bounded snapshot

| Field | Record |
|---|---|
| Decision ID / Title | D06 / Durable revision + consistent bounded snapshot |
| Status | PROPOSED |
| Approved constraints | A02,A06,A09; PD03 |
| Problem | revision read แยก snapshot อาจ cache corpus ผิด version |
| Relevant source evidence / traceability | E05,E09,E12; C06,C07,C18; BE13,DB02,AI01 |
| Alternatives | triggers+RepeatableRead; double-version retry; full corpus hash every read |
| Recommended design | reuse M revision triggers/backfill concept; version-owned view + snapshot revision/data transaction; reject stale use |
| Rationale | ครอบ writers และทำ version/corpus association ชัดเจน |
| Advantages | warm version read เบา; archive/delete invalidate |
| Disadvantages | trigger privilege/write lock cost; stale churnทำให้ abstain |
| Security implications | policy identity แยกจาก knowledge revision; scopeทุก endpoint |
| Data integrity implications | backfill/new merchant/cascade/no-opต้องถูกต้อง; no rollback history |
| AI quality implications | static knowledge stable; live numericfactsอ่าน SQL |
| Regression risk | HIGH หาก snapshot mixing/trigger column coverageผิด |
| Required validation | V03,V06,V10,V11; concurrent update/archive/delete/newmerchant/exact grants |
| Remaining uncertainty | trigger performance/actual role privileges ต้องวัด; image invalidation หากจะใช้เป็น customer fact อยู่นอก initial scope |

### D07 — Existing local RAM index

| Field | Record |
|---|---|
| Decision ID / Title | D07 / Existing local RAM index |
| Status | PROPOSED |
| Approved constraints | A05,A06,A09; PD03 |
| Problem | M RAM vs P Gemini DB vectors identity/storage ต่างกัน |
| Relevant source evidence / traceability | E12,E27,E29,E32–E33; C13–C18; AI06–AI10,RM07 |
| Alternatives | RAM first; persisted local primary; persistent cache+RAM |
| Recommended design | §15 RAM first คง algorithms/BGE1024; exact index identity/current policy view; exclude old vectors |
| Rationale | ตรง approved initial baseline และลด storage migration |
| Advantages | reuse Thai/BM25/dense/RRF/rerank; no new DB |
| Disadvantages | cold cost/restart rebuild/eviction; capacity capลดcoverage |
| Security implications | tenant/revision/embedding identity; source eligibilityก่อน statistics/ranking/use |
| Data integrity implications | preserve old records; no Gemini768 mixing/sync write |
| AI quality implications | no algorithm substitution; stale index fail closed |
| Regression risk | MEDIUM–HIGH retrieval identity/cache/cancellation |
| Required validation | V06,V10–V12,V15; oldvector rejection, cold/warm/eviction |
| Remaining uncertainty | actual memory/corpus costs unmeasured; persistence/prewarming CONDITIONAL approval+evidence |

### D08 — Explicit unknown/currency/count/completeness semantics

| Field | Record |
|---|---|
| Decision ID / Title | D08 / Explicit unknown/currency/count/completeness semantics |
| Status | PROPOSED |
| Approved constraints | A02,A03,A11; PD03,PD04 |
| Problem | safe SQL อาจทำ unknown→zero/default currency หรือ partial aggregate→whole total |
| Relevant source evidence / traceability | E07–E08,E12,E34; C09,C15,C17,C20; BE07–BE08,AI11–AI12 |
| Alternatives | preserve current unsafe coalescing; change domain contract; explicit uncertainty + companions |
| Recommended design | §16 keep compiler, nullable available/currency, entity/variant provenance, complete/partial/unknown facts |
| Rationale | รักษาข้อมูลจริงโดยไม่เติม business default |
| Advantages | known zero ต่างจาก unknown; count units/currencies ชัด |
| Disadvantages | additional validation reads; safe abstentionมากขึ้น; numeric precisionต้องตรวจ |
| Security implications | policy AST ทุก reference; no arbitraryphysicalSQL |
| Data integrity implications | no zero/currency backfill; bounded read-only companions |
| AI quality implications | exact rowbindingไม่เท่ากับcorrectanswer; requiredfact gateเพิ่ม |
| Regression risk | HIGH factual coverage/aggregation/entity regression |
| Required validation | V08–V09,V15; NULL,zero,reserved,currency,mixed variants,LIMIT/offset gold |
| Remaining uncertainty | owner ต้องยืนยัน domain semantics/currency; decimal conversion และ live fact recheck costต้องวัด |

### D09 — QA acceptance แยกจาก MCP heuristic confidence

| Field | Record |
|---|---|
| Decision ID / Title | D09 / QA acceptance แยกจาก MCP heuristic confidence |
| Status | PROPOSED |
| Approved constraints | A03,A07,A08,A11; PD02 |
| Problem | QA binary1 ถูกตีความเป็น100% probability หรือใช้ legacy thresholdผิด |
| Relevant source evidence / traceability | E11,E24,E31; C19,C24,C25; BE02,BE09,AI24 |
| Alternatives | retain heuristic as primary; binary acceptance labeled; new calibrated score |
| Recommended design | §10/17 binary acceptance_gate; .65 compatibility metadata; MCP .2I+.8E tool heuristicคงแยก |
| Rationale | รักษาความหมายต้นฉบับโดยไม่อ้าง calibration |
| Advantages | consumerเห็น decision/reasons; no fake accuracy |
| Disadvantages | existing dashboards may assume probability; no new calibrationmodel |
| Security implications | confidenceไม่ให้authority/permission |
| Data integrity implications | audit labelsไม่ปะปน old/new score |
| AI quality implications | no 100% correctness claim; source validationมาก่อนscore |
| Regression risk | MEDIUM consumer/diagnostic semantics |
| Required validation | V05,V07,V09,V13–V15; no field dropping/score disagreement |
| Remaining uncertainty | external/UI consumers threshold expectations ต้องinventory; no frontend redesign implied |

### D10 — Preserve evidence binding + finite presentation

| Field | Record |
|---|---|
| Decision ID / Title | D10 / Preserve evidence binding + finite presentation |
| Status | PROPOSED |
| Approved constraints | A03,A08,A11; PD01,PD04 |
| Problem | free style rewrite/translation ทำให้ claims ไม่ตรง span/identity/conditions |
| Relevant source evidence / traceability | E12,E18,E30,E34; C05,C20,C24; AI11–AI12,N03,BE09 |
| Alternatives | freeform post-LLM styler; reused bind/render+finite presenter; source translation subsystem |
| Recommended design | §20 shared pure verifier/render + original quotes + finite authored templates; general validatorแยก |
| Rationale | คง factual substrate และ settings ในขอบที่ตรวจได้ |
| Advantages | Thai wrapper+English quoteได้; deterministic replay; no extra generation |
| Disadvantages | language preferenceไม่เปลี่ยน quoted source; long factsอาจhandover |
| Security implications | input/context/output guardsยังจำเป็นแต่ไม่รับรองsemantic completeness |
| Data integrity implications | Backend receipt/hash/owned source proof; no model-created receipts |
| AI quality implications | exact spans/canonical facts/necessaryconditionsมาก่อนbrevity |
| Regression risk | HIGH rendering/clarification/reference regressions |
| Required validation | V05,V07,V09,V14–V15; style matrix/byte comparison/unsupported claim tests |
| Remaining uncertainty | relevance/exception omission/general semantic purityยัง residual; shared extractionต้องidentity tests |

### D11 — H-A coordinated decision + owned notification

| Field | Record |
|---|---|
| Decision ID / Title | D11 / H-A coordinated decision + owned notification |
| Status | PROPOSED |
| Approved constraints | A02,A09,A10; PD01,PD04 |
| Problem | M safety transition ก่อน P ownedJob checkทำให้ legitimate noticeถูกblocked |
| Relevant source evidence / traceability | E19,E21,E25; C20–C24; BE06,BE10,N04 |
| Alternatives | H-A atomic transition+ownedreservation; H-B send before state; H-C new outbox/worker |
| Recommended design | §21 one Backend transaction with unique logical decision/audit/ticket/state/reservation; exact narrow send exception |
| Rationale | stop AI ownershipก่อนnoticeโดยไม่เปิดhuman-state replyทั่วไป |
| Advantages | duplicate/crash associationชัด; reuseexisting tables |
| Disadvantages | all writersต้องlockorderเดียว; unknowndeliveryต้องrunbook |
| Security implications | live epoch/policy/credential/state beforecommit/send; no broad exception |
| Data integrity implications | atomic audit/ticket/reservation; DBuniquekey; no exactly-once network claim |
| AI quality implications | clarify/handover semantics structured; undeliveredAIไม่เข้าประวัติ |
| Regression risk | HIGH locking/provider/crash/lifecycle |
| Required validation | V04,V06,V12,V14; existing ticket/duplicate/401/human takeover/each crash point |
| Remaining uncertainty | unknown outcome ไม่มี auto resend; human resume/console enhancement DEFERRED; runtime proofยังไม่มี |

### D12 — Absolute budgets + bounded lifecycle capacity

| Field | Record |
|---|---|
| Decision ID / Title | D12 / Absolute budgets + bounded lifecycle capacity |
| Status | PROPOSED |
| Approved constraints | A03,A05,A06,A09; PD01 |
| Problem | 20s/60s/150s mismatch; HTTPabortไม่ยืนยัน downstreamหยุด |
| Relevant source evidence / traceability | E04,E12,E26–E28; C04,C23,C31; IN17,N05,AI01–AI04 |
| Alternatives | T-A propagatedbudget; T-B prewarm; T-C async UX; timeout150s only |
| Recommended design | §22 T-A initial14/15/20s work/decision/delivery; queue/fairness/fence/draining; T-Bconditional |
| Rationale | จำกัด lateanswer/resourcegrowth ขณะคง P lifecycle |
| Advantages | explicit failure classification/reserveddelivery/calllimits |
| Disadvantages | coldcoverageอาจลด; uncertaindownstreamทำให้runtimeunavailableจนrecovery |
| Security implications | expired executionไม่มี data/use/send permissionแม้ยังdraining |
| Data integrity implications | no lateaudit/sourceacceptance; preserveinbound/state |
| AI quality implications | skip repairเมื่อbudgetไม่พอ; quality/performanceต้องวัดร่วม |
| Regression risk | HIGH cancellation/sharedwork/scheduler |
| Required validation | V04,V11–V13,V15; fakeclock/realproviderterminal/concurrenttenant/coldwarm |
| Remaining uncertainty | 1active/4queue/14-15-20sเป็นproposedไม่ใช่SLA; clock sync/hardware/recovery procedureต้องvalidate |

### D13 — Cloud off first, remove dependency closure

| Field | Record |
|---|---|
| Decision ID / Title | D13 / Cloud off first, remove dependency closure |
| Status | PROPOSED |
| Approved constraints | A04,A05,A11; PD02 |
| Problem | coupled imports/config/toolsอาจเหลือ reachable cloud path หรือทำplatformเสียเมื่อcutกว้าง |
| Relevant source evidence / traceability | E10,E26–E27,E35–E36; C13,C29; RM01–RM17 |
| Alternatives | uncoordinated earlydelete; staged replacement with cloud runtime off; keepcloudfallback |
| Recommended design | §24 disable cloud executionตั้งแต่candidateแรก; replaceclosure/removeobsoleteconfig; zero-cloudgate; localaionlyrollback |
| Rationale | ลบความเสี่ยง hidden fallback พร้อมรักษา platform imports |
| Advantages | local-onlyทุกentry/tool/error; Googleauthคง |
| Disadvantages | ต้องตรวจ transitive closure/manifests/testsครบ |
| Security implications | no cloud credentials/SDKclients reachable; egressprobe controlledfuture |
| Data integrity implications | preserve historical rows/reports; no destructive vector cleanup |
| AI quality implications | preserve portable tests/gold; no fallback masking failure |
| Regression risk | HIGH danglingimports/config/scripts |
| Required validation | V01,V05,V10,V13–V15; source/import/configscan+instrumented network assertion: 0 cloud AI calls |
| Remaining uncertainty | hidden external consumers/deploymentenv unknown; exactremovalstep Part6เท่านั้น |

### D14 — Retire whole-chat inline หลัง consumer closure

| Field | Record |
|---|---|
| Decision ID / Title | D14 / Retire whole-chat inline หลัง consumer closure |
| Status | CONDITIONAL |
| Approved constraints | A03,A07,A10,A11; PD02 |
| Problem | inlinechat/SDK/tools/façadeสัมพันธ์กัน แต่ protocolไม่ใช่inlineengine |
| Relevant source evidence / traceability | E10–E14,E31; C32,C19; AI02,AI14–AI16,RM10 |
| Alternatives | keepsecondprimary; retire whole-chat orchestration, retain local tools; retirecapability |
| Recommended design | preferred retireinline whole-chat branch; preserve all10tools/5resources through scopedlocalservices |
| Rationale | ลดสองprimaryenginesโดยไม่สูญ MCP capability |
| Advantages | closureเล็กลง; heuristic/mocktoolยังใช้ได้ |
| Disadvantages | external client behaviorอาจต้องmigration |
| Security implications | no tool/cloud bypass; evaluation contextไม่ส่งลูกค้า |
| Data integrity implications | no mocktoolwrites/ticketcreation |
| AI quality implications | do not mistake deterministicmock/confidence for primaryQA |
| Regression risk | HIGH unknown consumer compatibility |
| Required validation | V01,V05,V14; inventory tools/resources/REST aliases/importcallers |
| Remaining uncertainty | retirementยังBLOCKEDจนconsumerinventoryครบ; capabilityretirementต้องownerapprovalแยก |

### D15 — Keep MCP SDK; authorized Backend gateway

| Field | Record |
|---|---|
| Decision ID / Title | D15 / Keep MCP SDK; authorized Backend gateway |
| Status | CONDITIONAL |
| Approved constraints | A07,A09; PD02 |
| Problem | AI direct MCPรับ tenantจากclientภายใต้servicebearerไม่พอ; authclientinventoryไม่มี |
| Relevant source evidence / traceability | E14,E15,E39; C26,C32; AI14–AI16,N01,IN14 |
| Alternatives | QA-only REST; directanonymousMCP; P-auth gatewayในexistingAPI |
| Recommended design | keepSDK/stateless Streamable HTTP/names/URIs; §12 session-auth gateway + per-operation durable scope |
| Rationale | รักษา protocol ที่อนุมัติและauthorityเดิม |
| Advantages | ไม่มีserviceใหม่; tools/resourcesใช้ policyเดียว |
| Disadvantages | P sessionสำหรับnonbrowserclientอาจไม่สะดวก; authdelegationต้องตัดสิน |
| Security implications | Origin+membership/currentprincipal; no directexternalAIport; no browser capability exposure |
| Data integrity implications | MCPไม่มีfakeLINErecord; purpose bindingsแยก |
| AI quality implications | localBGE/retrieval/deterministictoolsคง; no LLMcloudfaçade |
| Regression risk | MEDIUM–HIGH SDKtransport/auth/resultmetadata |
| Required validation | V02,V06,V10,V12,V14; initialize/list/call/read/cancel/URI/authnegatives |
| Remaining uncertainty | protocol preservation APPROVED; gateway credential details PROPOSED; nonbrowserclientauth BLOCKEDจนownerเลือก |

### D16 — Preserve Phase2 limitations / no product expansion

| Field | Record |
|---|---|
| Decision ID / Title | D16 / Preserve Phase2 limitations / no product expansion |
| Status | APPROVED |
| Approved constraints | A01,A02,A10; PD03,PD04 |
| Problem | integrationอาจถูกใช้เป็นเหตุทำpublishing/payment/console/storeKBใหม่ |
| Relevant source evidence / traceability | E17,E20,E23,E38; C16,C17,C22; PT18–PT23,PT32–PT36 |
| Alternatives | preserve existing scope; complete incomplete features now |
| Recommended design | คง frontend/lifecycleเดิม; importDRAFT; retrieveACTIVE; controlled fixtures; incompletefeaturesคงข้อจำกัด |
| Rationale | ตรงexplicit approved constraints; technical newfeature designs DEFERRED |
| Advantages | ลดplatformregression; ไม่อ้างAIทำscaffoldให้สมบูรณ์ |
| Disadvantages | newimportไม่ตอบได้ทันที; storeinfo/human resume limitationsยังอยู่ |
| Security implications | no mutationcommerce/new public surfaces |
| Data integrity implications | no auto activation/publishing; existingcatalogstate preserved |
| AI quality implications | coveragelimitationsต้องรายงานในeval |
| Regression risk | LOW sourcechange แต่MEDIUMcoverage expectation |
| Required validation | V02–V04,V07,V09; DRAFTexclusion/livevsscaﬀoldUI |
| Remaining uncertainty | หากต้องเพิ่มfeaturesต้องscopeapprovalแยก; D16APPROVEDเฉพาะpreservationscopeไม่อนุมัติimplementationรายละเอียด |

### D17 — P deployment foundation + future acceptance gates

| Field | Record |
|---|---|
| Decision ID / Title | D17 / P deployment foundation + future acceptance gates |
| Status | CONDITIONAL |
| Approved constraints | A01,A02,A04–A07,A09–A11; PD01–PD04 |
| Problem | sourcebuildconfigไม่ได้พิสูจน์modelavailability/grants/hardware/current quality |
| Relevant source evidence / traceability | E35–E42; C27–C31; IN01–IN26,TS01–TS47,N07 |
| Alternatives | PprivateNode22+hostOllama; alternative local deployment; newservice |
| Recommended design | §23 Pcontainer/network/adminruntimesplit + localreadiness; complete V01–V15 beforeacceptance |
| Rationale | ตรงplatformfoundationและไม่เพิ่มinfrastructureโดยไม่มีเหตุ |
| Advantages | separateliveness/readiness/activation; minimal dependency union |
| Disadvantages | platform-specificOllamaURL; maintenance/testdata preparation |
| Security implications | privateports/exactrole/strongseparatetokens/redactedlogs |
| Data integrity implications | migrationspreserved; backups/restore/drainingstate |
| AI quality implications | recorddigest/fixtures/gold; current evaluation including abstentions |
| Regression risk | HIGH unverifiedruntime/dependency/quality |
| Required validation | V01–V15; controlled isolated environment; noexecutioninPart5 |
| Remaining uncertainty | actualhardware/models/digests/ports/appliedDB/cloudzeroproofยังUNVERIFIED; performance/quality gatesTBDหลังbaseline |


## 28. Testing and Acceptance Criteria

นี่คือ **future validation specification ไม่ใช่ผลรันทดสอบ** Part5 ไม่รัน unit tests/build/migration/inference และไม่ติดต่อ LINE/Ollama/DB คง P regression + M AI evaluation datasets/held-out answers เดิม การปรับ harness/auth/fixtures ไม่ให้เปลี่ยน expected truth เพื่อให้ผ่าน Historical benchmark ใช้เป็น provenance เท่านั้น

| Group | Test level / ownership | Required scenarios | Measurable acceptance / limit | Traceability |
|---|---|---|---|---|
| V01 | Build/import/config — unit/static + controlled build | คง P/M portable scripts/assertions; strict TS, shared exports, Prisma generate, minimum dependency union/frozen lock ในอนาคต | 0 reachable cloud AI imports/config/fallback; 0 AI cloud network calls ใน instrumented matrix ทุก REST/MCP/error/rollback path; security field ไม่ strip; no browser model dependency | D01,D02,D13,D17; RM01–RM17,IN01–IN14 |
| V02 | Auth/session/membership — HTTP/DB integration | Google/LINE Login/session expiry/revoke/Origin/Owner/Staff/multi-merchant และ unchanged Web consumers | ทุก unauthorized request ถูก deny; cross-tenant read/write=0; old session/member revoked ไม่มี MCP operation; ไม่ถือ missing auth test file เป็น coverage | D02,D04,D15,D16; PT07–PT19 |
| V03 | Onboarding/catalog — regression + DB exact-role | store/FAQ/catalog preview/confirm/worker limits; ACTIVE controlled fixtures; full P migrations+revision triggers | imports ยัง DRAFT; ไม่มี auto publish/activation; archived/DRAFT ไม่ออก snapshot; trigger ไม่ทำให้ authorized writes พัง; existing UI fields/errors คงความหมาย | D05,D06,D16; PT15–PT23,DB02 |
| V04 | LINE/activation/feed — controlled E2E | valid/invalid signature, channel proof/rotation, inbound persist, dedup, pause/reactivate, Latest Messages, explicit reply opt-in | signed owned inbound persist เท่านั้น; stale epoch/revision send=0; duplicate inference/decision/provider attempt=0; unknown deliveryไม่ถูกแสดงว่า success; feedไม่ถูก redesign | D04,D11,D12; PT27–PT36,BE06 |
| V05 | QA/guards/confidence/General — unit+contract+adversarial | M QA/safety/behavior + P portable greetings/fallback; malformed JSON, input/context injection, caller-generated instructions | greeting/block0 generation; normal QA2/max4; general max1; general merchant callbacks0; failed lookup/compound/history referentไม่ upgrade; acceptance1ไม่ถูกใช้เป็น100% probability | D01,D03,D09,D10; AI01–AI05,BE09 |
| V06 | Tenant/callback/vector — HTTP/DB/cache negatives | swap body/header/URI IDs, same UUID across scope, capability/fence substitution, request ID only, forged receipts, replay/restart | unauthorized content disclosure=0 ใน declared cases ทุก callback/resource/tool; expired/revoked scope denyแม้warm cache; P vector ownership/source immutabilityคง; no AI DB connectivity | D04,D05,D07,D15; N01–N02,DB03,BE03–BE08 |
| V07 | Every merchant setting — saved UI→DB→runtime→output | ทุกแถว §13 รวม enabled/order/legacy rules, eight capabilities, fallback, style, activation; denial pairwise/paraphrases/compound/history/warm cache/MCP | save/read defaultsไม่หาย; any denied AST/source/history/output neverใช้; edits revoke old identity; PD01 generalแยก; PD04 exact quote/identity/currency/conditionsไม่เปลี่ยน | D03,D09,D10; PT24–PT26,BE03–BE05,AI33 |
| V08 | SQL compiler/executor — unit+DB | reuse M allowlist gold; private/schema/join/write/WITH/subquery/function/cast/alias/literal fuzz; policy referencesทุก clause | compiler grammarไม่ขยาย; bound tenant parameter; read-only DB; output≤50/probe≤51; statement≤configured bound; syntax400เท่านั้นrepairได้; auth errorsไม่repair | D04,D08; BE07–BE08 |
| V09 | Factual correctness — gold + binding + required-fact | unknown/zero stock/price/reserved, currency unknown/mixed, product/variant count, nullable aggregates, partial LIMIT/OFFSET, long conditions, wrong entity, source language | finite facts/identityสัมพันธ์ถูก; NULLไม่กลาย0; no invented THB/FX; partial totalไม่กลายwhole total; unsupported claim reject; exact spans/canonical rowsตรง receipt; missing requiredfactไม่accept | D08,D10; BE07,AI11–AI12 |
| V10 | Retrieval/Thai/embedding — deterministic math+local integration | M chunking/stable IDs/ThaiICU/BM25/dense/RRF/rerank; local embed normalization/dimension/model identity; archive/delete | unchanged algorithm fixtures; BGE vector1024 finite; Gemini768 rejected; no cross-merchant/policy source use; no stale identity fallback; retrieval quality metricsเทียบheld-out baseline | D06,D07; AI03,AI06–AI10 |
| V11 | Revision/cache/grants — concurrent DB+cache integration | full P migration chain; insert/update/no-op/delete/cascade/backfill/newmerchant/staticvsnumeric; snapshot races; policy edit; eviction/pending waiters | revision/dataอ่าน consistent; stale view reject; receiptของexecutionเก่าใช้ไม่ได้; exact restricted roleมีเฉพาะnecessary grants; capacity/snapshot capไม่ให้partial corpusเงียบ | D04–D07; DB01–DB06,IN05 |
| V12 | Deadline/cancel/admission — unit clocks+controlled providers/load | expire beforeevery stage, queue/fairness, four generation paths, SQL/provider cancellation, shared waiters, restart/fence/draining | no dispatch/accepted late resultเลยdeadline; active/queue/pertenant/outstanding≤caps; abort withoutterminalไม่คืนslot; one-waiter cancelไม่ทำลายothers; no new cloud/150s workaround | D04,D12; BE01,AI01–AI04,IN17,N05 |
| V13 | Diagnostics/readiness — unit+integration | actual attempted/skipped/timedout/cancelled local stages; missing Ollama/models/API; start order; logs/health | no secrets/raw rejected content; generation fieldsไม่หาย; live≠ready≠tenantactive; no circular startup; model tags/digest/configบันทึกจริงก่อนacceptance | D09,D12,D13,D17; BE06,AI26,IN06–IN11 |
| V14 | H-A + MCP — DB concurrency/crash + SDK contract | ทุก crash point §21; duplicates/existing ticket/clarification counter/human takeover/401/policyrotation; initialize/list/call/read/cancel/all10tools5resources | one logical decision key/reservation; matching notice only; human-owned ordinary reply0; unknown resend0; all MCP capabilities retained+authorized/local-only; supplied evaluationไม่กลายchatproof | D01,D04,D11,D14,D15; BE06,BE09–BE10,AI14–AI16,N04 |
| V15 | Current quality/performance — controlled eval/benchmark | retain datasets/held-out expected answers+grading provenance; same digest/runtime/fixture/grants; cold/warm/indexsize/churn/queue/tenantload; include failure/abstention | all deterministic security/fact invariants pass; report accuracy/coverage/abstention/latency/RAM/termination; no assertion weakening; quality/latency/throughput thresholds TBD pending measured baseline+owner approval | D07–D12,D17; AI17–AI20,TS01–TS47,N07 |

เกณฑ์0 leakage/unsupported delivery/duplicate logical decision เป็นข้อกำหนดของ declared test matrix ไม่ใช่คำรับรองทุกภาษา/ทุกproduction trace ตัวเลข bounded caps เป็น proposed architecture configuration ที่ต้องตรวจจริง ส่วน end-to-end latency percentiles/throughput/answer coverage/quality change ที่ยอมรับได้ยัง **TBD** ห้ามสร้างค่าเปอร์เซ็นต์หรือ SLA เอง

Future acceptance evidence ต้องระบุ exact commit, migration chain, restricted role/grants, dataset revision, fixtures ที่ ACTIVE/owned, model tag+digest/dimension, runtime/hardware, cold/warm status, offered load, sample counts และ failures/abstentions แยกจาก successful latency พร้อม comparator ของ original M/P ที่เงื่อนไขเหมาะสม ไม่ใช้ historical dirty snapshot เป็น current result

หากต้องปรับ original assertion เพราะ contract/fact semantics ที่อนุมัติเปลี่ยน ให้เก็บ old gold/provenance และเพิ่ม explicit compatibility expectation; ห้ามลบ portable tenant/RAG/grounding tests ตาม cloud extractor ไปด้วย ไม่มี new frontend controls/publishing/payment/inventory write หรือ agent console เพื่อให้ E2E ผ่าน

## 29. Compatibility and Risk Traceability

Architecture disposition เป็นการออกแบบวิธีจัดการ ไม่ใช่หลักฐานว่า runtime blocker ถูกแก้ ทุก ID เดิมคงไว้ และใช้ Part4 เป็น impact baseline; A/PD approvals ใน Part5 ไม่เปลี่ยน historical source facts

### C01–C32 dispositions

| Finding | Target disposition | Architecture / ADR | Required validation | Part4 Impact IDs |
|---|---|---|---|---|
| C01 | P Google/LINE session authority คงเดิม; M mock authไม่port | §8,§12; D02,D04,D15 | V02,V06 | PT07,PT08,PT09,PT10,PT11,PT12,IN20 |
| C02 | P complete Web/merchant/onboarding คง; live/scaffoldแยก | §8,§25; D02,D16 | V02–V04,V07 | PT01,PT02,PT03,PT12,PT15,PT18,PT20,PT26 |
| C03 | strict route extension+required backend_retrieval; one QA primary | §9–§10,§17; D01,D02 | V01,V05 | BE01,BE02,AI01,AI02,AI25,AI28 |
| C04 | absolute20s baseline + propagatedremaining/draining | §22; D12 | V12,V15 | BE01,AI01,AI03,AI04,AI29,IN17,N05 |
| C05 | full normalized profile + policy/data/history/output gates | §10,§13,§18,§20; D03,D10 | V06–V07,V09 | PT24,PT26,PT41,BE03,BE04,BE05,AI01,AI12,AI28,N01,N02,N03 |
| C06 | additive revision/execution persistence ไม่copyM schema | §11,§14; D05,D06 | V03,V11 | DB01,DB02,BE03,AI01,N06,IN05 |
| C07 | P scoped callbacks + M version/snapshot/query behavior | §9,§11–§12; D02,D04,D06 | V06,V11 | BE03,BE04,BE11,BE13,BE14,AI29 |
| C08 | reuse M compiler + P authority/policy wrapper | §16; D02,D08 | V06,V08 | BE07,BE08,BE11,IN08,AI13 |
| C09 | preserve nullable facts/canonical identity/DDL columns | §14,§16; D05,D08 | V08–V09 | DB01,DB03,BE07,BE08,AI12 |
| C10 | keep P migrations/composite/channel/activation constraints | §14; D05 | V02–V04,V11 | DB01,DB02,DB03,DB04,DB05,DB06,IN23 |
| C11 | P vector source/owner invariants keep; runtime sync denied | §11,§14; D05 | V06,V11 | DB03,DB04,BE03,BE10 |
| C12 | no M global ID upsert or legacy Gemini vector fallback | §11,§15,§19; D04,D07 | V06,V10 | BE03,DB03,RM08,RM09 |
| C13 | Qwen/Ollama local-only façade closure; no cloud selector | §17,§23–§24; D13 | V01,V05,V13 | AI03,RM04,IN06 |
| C14 | BGE1024 exact identity; exclude Gemini768 | §15; D07 | V10 | AI06,AI07,AI10,RM07 |
| C15 | price/stock live SQL with explicit unknown/completeness | §16,§20; D08 | V09 | BE02,BE03,BE07,AI12,AI27,RM15 |
| C16 | DRAFT import retained/ACTIVE-only AI/fixtures; coverage limitation | §8,§15,§30; D16 | V03,V09 | PT20,PT22,BE03,AI07 |
| C17 | Store informationยังไม่autoKB; no publishing/ingestionfeature | §8,§15; D16 | V03,V09 | PT18,PT13,BE03,AI07 |
| C18 | RAM/revision/embedding/policy view/current receipts | §11,§15; D06,D07 | V06,V10–V12 | AI01,AI03,AI06,AI08,AI09,AI10,AI21 |
| C19 | binary QA acceptance≠MCP heuristic≠probability | §10,§17,§19; D09 | V05,V13–V15 | AI01,AI02,AI24,BE02,BE09 |
| C20 | Backend deep evidence/required-fact validation + coordinateddecision | §20–§21; D10,D11 | V09,V14 | BE09,BE10,AI25,AI28,N04 |
| C21 | H-A atomic ticket/state/owned notice reservation | §21; D11 | V04,V14 | BE06,BE10,N04,PT32 |
| C22 | P per-channel proof/signature/keyring preserved; no global LINE env | §8,§21,§23; D02,D17 | V04,V14 | PT27,PT28,PT29,PT30,PT31,PT35,IN02,IN15 |
| C23 | narrow matching-notice send; ordinary human-owned reply suppressed | §21; D11,D12 | V04,V12,V14 | BE06,BE10,N04,PT35 |
| C24 | history uses delivered proof; durable clarification + safe metadata | §13,§20–§21; D03,D09,D11 | V07,V09,V14 | BE03,BE06,AI01,AI12 |
| C25 | local generation/decision/delivery diagnostics preserve privacy | §10,§23; D09,D17 | V13 | BE06,BE02,AI02,RM14,IN09 |
| C26 | service+durable execution/purpose/current membership gateway | §10–§12,§19; D04,D15 | V02,V06,V14 | IN18,IN19,IN20,IN21,IN22,AI25,AI29,N01 |
| C27 | exact runtime grants + invoker revision triggers/new lifecycle writes | §14,§23; D05,D06,D17 | V03,V11,V14 | IN05,DB01,DB02,BE10,IN23 |
| C28 | P Node/dependencies/private deployment union; no wholesalelockreplace | §23,§25; D17 | V01,V13 | IN01,IN02,IN07,IN08,IN10,IN11,IN12,IN14,IN16 |
| C29 | cloud off/removeclosure/zero-cloudgate/localrollback | §24; D13 | V01,V05,V13 | RM01,RM02,RM03,RM04,RM05,RM14,AI03,IN03,IN04,IN09 |
| C30 | retain tests/gold; controlled current evaluation includes abstention | §28; D17 | V01–V15 | TS01,TS47,N07,AI17,AI18,AI19,AI20 |
| C31 | liveness/readiness/activation distinct; bounded model availability | §22–§23; D12,D17 | V12–V13,V15 | PT33,AI26,IN02,IN06,N05 |
| C32 | MCP SDK10tools/5resources retained; inlinechat retirement conditional | §19,§24; D14,D15 | V14 | AI02,AI14,AI15,AI16,RM05,RM10,IN14 |

### B01–B11 blockers

| Blocker | Severity | Proposed solution | Architecture | Remaining condition | Related Impact IDs |
|---|---|---|---|---|---|
| B01 | CRITICAL | full profile/operation gates + execution capability/live authority ทุก data use | D03,D04; §12–§13,§16,§20 | ยังต้อง V06/V07 negative matrix; no prompt-only enforcement | BE03,BE04,BE05,BE07,AI01,N01,N02 |
| B02 | CRITICAL | P additive revision/execution/decision/grants + consistent snapshot | D05,D06; §11,§14 | schema/constraint/grant approval+exact-role/concurrency validation ยังไม่ผ่าน runtime | DB01,DB02,BE03,BE04,BE07,BE08,IN05,N06 |
| B03 | CRITICAL | H-A single transaction + narrow notice association | D11; §21 | all writers lock order/crash/provider tests V14 ยัง required | BE06,BE09,BE10,N04 |
| B04 | CRITICAL | retain P ownership/FKs/channelproof/vector immutability; deny unused sync | D02,D04,D05; §11–§14,§21 | legacy data/applied constraints/exact grants ยังต้อง audit | DB03,DB04,PT27,PT31,PT35,BE03,N01 |
| B05 | HIGH | absolutebudget/queue/cancel/fence/draining; no150s fix | D12; §22 | cold model performance/terminal proof/recovery procedure ยัง unverified V12/V15 | BE01,AI01,AI03,AI04,AI29,IN17,N05 |
| B06 | HIGH | explicit NULL/currency/count/partial semantics + receipts | D08; §16,§20 | owner domain confirmation + V09 gold/performance required | BE03,BE07,BE08,AI11,AI12 |
| B07 | HIGH | preserve all settings; separate general class; finite presentation | D03,D09,D10; §13,§18,§20 | PD01/PD04 approvedแล้ว; detailed semantic gates/style testsยัง proposed/unverified | PT24,PT26,PT41,BE05,AI01,AI12,AI33,N03 |
| B08 | HIGH | approved RAM first + exactBGEidentity/current authorized view | D07,D13; §15,§24 | coldcapacity/identity/digest/currentretrieval testsยัง required; persistence deferred | AI03,AI06,AI07,AI08,DB01,DB02,RM04 |
| B09 | MEDIUM | minimum dependency union/P runtime/exact privileges/private readiness | D17; §14,§23 | future build/roles/deployment evidence required; no packages installed | IN01,IN02,IN05,IN06,IN07,IN08,IN10 |
| B10 | MEDIUM | provider-neutral local metadata + structured decision/history | D09,D11; §10,§21,§23 | diagnostic consumer assumptions + V13/V14 required | BE06,BE09,AI02,RM14,IN09 |
| B11 | MEDIUM | V01–V15 retain original tests/gold + new integrations | D17; §28 | ไม่มี current passes; all future acceptance gates remain open | N07,AI17,AI18,AI19,AI20 |

### R01–R20 risk treatment

Severity/likelihood ของ Part4 ยังคงใช้ ไม่มีการลด rating เพราะมี diagram; column สุดท้ายคือ residual risk/required evidence

| Risk | Concern | Mitigation design | Residual / validation |
|---|---|---|---|
| R01 | policy disclosure | §13,§16,§20 deterministic gates; deny unavailable proof | free text/semantic operation bypass ยัง heuristic; V06,V07 |
| R02 | service token mistaken for authority | §12 opaque full-scope live authorization | misconfigured/bypass route; V02,V06,V14 |
| R03 | global vector upsert reassigns ownership | §11 deny sync; preserve P immutability | legacy data remains pending audit; V06 |
| R04 | handover transition blocks valid notice | §21 H-A + exact reservation exception | crash/unknown provider outcome remains; V14 |
| R05 | schema replacement loses P security | §14 additive only + full migration chain | legacy NOT VALID rows need inspection; V02–V04,V11 |
| R06 | runtime grants/trigger writes fail | §14 exact least-privilege grants/invoker tests | actual DB grants unknown; V03,V11,V14 |
| R07 | timeout leaves late work | §22 deadline/fence/draining/admission | unknown downstream may require runtime reset/unavailability; V12,V15 |
| R08 | NULL/partial sums yield false certainty | §16 explicit unknown + completeness companions | domain/currency approval + cost not measured; V09 |
| R09 | wrong entity/count/mixedcurrency/partial answer | §16/§20 identity+requiredfacts+limits | semantic completeness not proven for arbitrary questions; V09,V15 |
| R10 | embedding identity mismatch | §15 exact local provider/model/dim/digest key | model alias mutability/digest still unverified; V10 |
| R11 | snapshot race/policy cache contamination | §11/§15 consistent views/new execution receipts | revision churn/cold cost; V06,V11 |
| R12 | settings/style damage evidence or fallback | §13/§18/§20 finite presentation/structured decision | general purity/injection detection remain heuristic; V05,V07,V09 |
| R13 | weak source validator/unproven AI history | §20 receipt proof; §21 delivered-only model history | old rows remain stored but not authoritative context; V09,V13,V14 |
| R14 | duplicates/deadlocks/wrong resume | §21 lock order/unique key/owned reservation | all writers must conform; network exactly-once unavailable; V04,V14 |
| R15 | local metadata/readiness misleading | §23 separate readiness/actual generation fields | model/hardware/current topology unverified; V13 |
| R16 | dangling imports/cloud/dependency regression | §24 closure cleanup + zero-cloud gate | hidden consumers/config assumptions; V01,V05,V13 |
| R17 | historical quality/performance treated as current | §28 provenance-controlled fresh baseline | fixture bias/abstention/hardware variability; V15 |
| R18 | MCP capability lost with inline retirement | §19 all tools/resources/SDK preserved | consumer/auth compatibility remains blocking; V14 |
| R19 | DRAFT/scaffold/storeKB coverage gaps | §8/§15 preserve honest scope+ACTIVEfixtures | coverage remains limited; no publishing feature; V03,V09 |
| R20 | production LINE/recovery/network unknown | §21 controlled crash/outcome validation | external provider outcomes/real credentials unverified; V04,V14 |

### File-level Impact Register bridge

ตารางนี้ map ทุก211 responsibility entries ของ Part4 ไป target blueprint; source path เป็น pinned P/M ไม่ใช่สิ่งที่แก้ใน workspace ช่อง treatment เป็น final design disposition ของ responsibility นั้น ไม่ใช่คำสั่งสร้าง/ลบไฟล์ทันที KEEP/REUSE ยังต้อง regression; cloud REMOVE CANDIDATE จำกัด obsolete behavior เท่านั้น; source algorithm/shared wrappers และ closure exceptions อธิบาย §25

| Impact ID | Source branch / original path | Target treatment / location | Architecture | Required validation |
|---|---|---|---|---|
| PT01 | P / `apps/web/app/login/page.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT02 | P / `apps/web/app/merchants/page.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT03 | P / `apps/web/app/onboarding/[step]/page.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03,V07 |
| PT04 | P / `apps/web/app/dashboard/layout.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V04 |
| PT05 | P / `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT06 | P / `apps/web/next.config.mjs` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT07 | P / `apps/api/src/auth/google-auth.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT08 | P / `apps/api/src/auth/line-auth.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT09 | P / `apps/api/src/auth/auth.controller.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT10 | P / `apps/api/src/auth/auth-session.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT11 | P / `apps/api/src/auth/auth-http.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02 |
| PT12 | P / `apps/api/src/modules/merchants.module.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V03 |
| PT13 | P / `apps/api/src/modules/store-information/store-information.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V03 |
| PT14 | P / `apps/web/app/dashboard/providers.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V04 |
| PT15 | P / `apps/api/src/modules/onboarding/onboarding.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03 |
| PT16 | P / `apps/api/src/modules/onboarding/onboarding.controller.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V03 |
| PT17 | P / `apps/api/src/modules/onboarding/onboarding-status.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03 |
| PT18 | P / `apps/api/src/modules/store-information/store-information.controller.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V03 |
| PT19 | P / `apps/api/src/modules/store-information/store-information.dto.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03 |
| PT20 | P / `apps/api/src/modules/catalog-imports/catalog-imports.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03,V11 |
| PT21 | P / `apps/api/src/modules/catalog-imports/catalog-imports.controller.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03 |
| PT22 | P / `apps/api/src/modules/catalog-imports/catalog-parser.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03 |
| PT23 | P / `apps/api/src/modules/catalog-imports/catalog-parser.worker.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03 |
| PT24 | P / `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V07 |
| PT25 | P / `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V07 |
| PT26 | P / `apps/web/components/onboarding/ai-context-sections.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V07 |
| PT27 | P / `apps/api/src/modules/merchant-line/merchant-line.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT28 | P / `apps/api/src/modules/merchant-line/merchant-line.controller.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT29 | P / `apps/api/src/modules/merchant-line/merchant-line.guard.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V04 |
| PT30 | P / `apps/api/src/modules/merchant-line/line-provider.adapter.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04,V14 |
| PT31 | P / `apps/api/src/security/credential-cipher.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04,V06 |
| PT32 | P / `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04,V14 |
| PT33 | P / `apps/api/src/modules/merchant-activation/activation-readiness.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04,V06 |
| PT34 | P / `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V04 |
| PT35 | P / `apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04,V06,V14 |
| PT36 | P / `apps/api/src/modules/conversations/conversations.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V04 |
| PT37 | P / `apps/api/src/modules/conversations/conversations.controller.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V04 |
| PT38 | P / `apps/web/lib/api.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V04 |
| PT39 | P / `apps/web/hooks/useLatestMessages.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT40 | P / `apps/web/components/onboarding/ai-context-settings.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V07 |
| PT41 | P / `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V07,V11 |
| PT42 | P / `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V07 |
| PT43 | P / `apps/api/src/modules/merchant-line/merchant-line.dto.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT44 | P / `apps/api/src/modules/merchant-line/merchant-line.module.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V01,V04 |
| PT45 | P / `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT46 | P / `apps/api/src/modules/merchant-activation/activation.dto.ts` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT47 | P / `apps/web/app/dashboard/settings/page.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V07 |
| PT48 | P / `apps/web/app/merchants/new/create-merchant-form.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V02,V03 |
| PT49 | P / `apps/web/components/onboarding/store-information-form.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V03 |
| PT50 | P / `apps/web/components/onboarding/line-connection-form.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT51 | P / `apps/web/components/onboarding/activation-page.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| PT52 | P / `apps/web/components/dashboard/LiveMessagesFeed.tsx` | KEEP; P path เดิม; KEEP platform, targeted lock/history seams ตาม §21 | §8,§12–§14,§21 | V04 |
| BE01 | P / `apps/api/src/modules/ai-integration/ai-integration.service.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V05,V06,V07,V12,V14 |
| BE02 | P / `apps/api/src/modules/ai-integration/ai-contract.types.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V01,V05,V07,V13 |
| BE03 | P / `apps/api/src/modules/internal-ai/internal-ai.service.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V06,V07,V09,V11 |
| BE04 | P / `apps/api/src/modules/internal-ai/internal-ai.controller.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V06,V08,V11,V12 |
| BE05 | P / `apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V06,V07,V09 |
| BE06 | P / `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V04,V06,V12,V13,V14 |
| BE07 | M / `apps/api/src/modules/internal-ai/readonly-query.service.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V06,V08,V09,V12 |
| BE08 | M / `apps/api/src/modules/internal-ai/readonly-query.compiler.ts` | REUSE; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V08,V09 |
| BE09 | M / `apps/api/src/modules/ai-integration/ai-response.validator.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V05,V06,V09,V13,V14 |
| BE10 | M / `apps/api/src/modules/ai-integration/ai-safety.service.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V06,V14 |
| BE11 | P / `apps/api/src/modules/internal-ai/internal-ai.module.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V01,V06,V08 |
| BE12 | P / `apps/api/src/modules/ai-integration/ai-integration.module.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V01,V14 |
| BE13 | M / `apps/api/src/modules/internal-ai/internal-ai.service.ts` | REUSE; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V06,V07,V11 |
| BE14 | M / `apps/api/src/modules/internal-ai/internal-ai.controller.ts` | ADAPT; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V06,V08,V11 |
| BE15 | P+M / `apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts` | KEEP; apps/api responsible boundary ตาม §25 | §9–§14,§16,§20–§21 | V04,V05 |
| DB01 | P / `apps/api/prisma/schema.prisma` | ADAPT; P schema/migrations/constraints + approved additive delta เท่านั้น | §14 | V01,V06,V11 |
| DB02 | M / `apps/api/prisma/migrations/20261003133000_static_knowledge_revision/migration.sql` | ADAPT; P schema/migrations/constraints + approved additive delta เท่านั้น | §14 | V03,V11 |
| DB03 | P / `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql` | KEEP; P schema/migrations/constraints + approved additive delta เท่านั้น | §14 | V06,V11 |
| DB04 | P / `apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql` | KEEP; P schema/migrations/constraints + approved additive delta เท่านั้น | §14 | V04,V06 |
| DB05 | P / `apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql` | KEEP; P schema/migrations/constraints + approved additive delta เท่านั้น | §14 | V04,V14 |
| DB06 | P+M / `apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql` | KEEP; P schema/migrations/constraints + approved additive delta เท่านั้น | §14 | V11 |
| AI01 | M / `apps/ai-service/src/modules/qa/engine.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V06,V07,V09,V11,V12 |
| AI02 | M / `apps/ai-service/src/modules/chat-pipeline.ts` | ADAPT; retire inline branch CONDITIONAL; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V01,V05,V07,V14 |
| AI03 | M / `apps/ai-service/src/modules/embeddings/index.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V10,V11,V12 |
| AI04 | M / `apps/ai-service/src/modules/llm/ollama-client.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V12,V15 |
| AI05 | M / `apps/ai-service/src/modules/guardrails/index.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V06,V07,V09 |
| AI06 | M / `apps/ai-service/src/modules/rag/document-chunker.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V10,V11 |
| AI07 | M / `apps/ai-service/src/modules/rag/vector-document.builder.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V09,V10 |
| AI08 | M / `apps/ai-service/src/modules/retrieval/index.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V06,V10,V15 |
| AI09 | M / `apps/ai-service/src/modules/retrieval/bm25.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V10 |
| AI10 | M / `apps/ai-service/src/modules/mcp/context.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V06,V10,V11 |
| AI11 | M / `apps/ai-service/src/modules/qa/grounding.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V09,V10 |
| AI12 | M / `apps/ai-service/src/modules/qa/customer-renderer.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V07,V09,V14 |
| AI13 | M / `apps/ai-service/src/modules/qa/fallback.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V08,V09 |
| AI14 | M / `apps/ai-service/src/modules/mcp/server.ts` | ADAPT/KEEP all protocol capabilities; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V14 |
| AI15 | M / `apps/ai-service/src/modules/mcp/tools.ts` | ADAPT/KEEP all protocol capabilities; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V01,V14 |
| AI16 | M / `apps/ai-service/src/modules/mcp/resources.ts` | ADAPT/KEEP all protocol capabilities; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V06,V14 |
| AI17 | M / `apps/ai-service/src/experiments/qa/dataset.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V15 |
| AI18 | M / `apps/ai-service/src/experiments/qa/grading.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V15 |
| AI19 | M / `apps/ai-service/src/experiments/qa/run.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V11,V15 |
| AI20 | M / `apps/ai-service/src/experiments/qa/load.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V12,V15 |
| AI21 | M / `apps/ai-service/src/modules/retrieval/knowledge-index.ts` | DEFER; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V10,V11ifused |
| AI22 | M / `apps/ai-service/src/modules/intent-classifier/index.ts` | DEFER; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V14ifused |
| AI23 | M / `apps/ai-service/src/modules/memory/index.ts` | DEFER; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V07 |
| AI24 | M / `apps/ai-service/src/modules/confidence/index.ts` | UNDECIDED; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V07,V13 |
| AI25 | M / `apps/ai-service/src/app.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V01,V05,V06,V12,V14 |
| AI26 | M / `apps/ai-service/src/index.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V01,V13 |
| AI27 | M / `apps/ai-service/src/types/ai-contract.types.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V01,V05,V07 |
| AI28 | M / `apps/ai-service/src/modules/mcp/schemas.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05,V06,V07 |
| AI29 | M / `apps/ai-service/src/modules/qa/backend.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V06,V11,V12 |
| AI30 | M / `apps/ai-service/src/modules/rag/index.ts` | REUSE; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V10,V15 |
| AI31 | M / `apps/ai-service/src/modules/evaluation/index.ts` | DEFER; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V05ifused |
| AI32 | M / `apps/ai-service/src/modules/context-builder/index.ts` | DEFER; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V14ifused |
| RM01 | P+M / `apps/ai-service/src/modules/llm/gemini-client.ts` | REMOVE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V01,V05 |
| RM02 | P+M / `apps/ai-service/src/modules/llm/index.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V01,V05,V13 |
| RM03 | P / `apps/ai-service/src/modules/openai-client/index.ts` | REMOVE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V01,V05 |
| RM04 | P / `apps/ai-service/src/modules/embeddings/index.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V10,V11,V12 |
| RM05 | P / `apps/ai-service/src/index.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V01,V05,V12,V14 |
| RM06 | P / `apps/ai-service/src/modules/rag/index.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V05,V10,V15 |
| RM07 | P / `apps/ai-service/src/modules/rag/vector-document.builder.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V09,V10 |
| RM08 | P / `apps/ai-service/src/modules/vector-store/index.ts` | REMOVE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V06,V10 |
| RM09 | M / `apps/ai-service/src/modules/vector-store/index.ts` | UNDECIDED; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V05,V06,V10 |
| RM10 | M / `apps/ai-service/src/modules/chat-pipeline.ts` | ADAPT/REMOVE inline only; KEEP SDK capabilities; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V01,V05,V14 |
| RM11 | P / `apps/ai-service/src/modules/mock-ai-reply/index.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V05,V07,V09 |
| RM12 | P / `apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts` | DEFER; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V09 |
| RM13 | M / `apps/ai-service/src/modules/mock-ai-reply/index.ts` | REUSE deterministic MCP mock; retire cloud coupling; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V05,V14 |
| RM14 | P+M / `apps/ai-service/src/modules/llm/llm.types.ts` | ADAPT; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V01,V13 |
| IN01 | P / `Dockerfile` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V13 |
| IN02 | P / `docker-compose.yml` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V12,V13 |
| IN03 | P / `.env.example` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V13 |
| IN04 | P / `docs/deployment/runtime.env.example` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V13 |
| IN05 | P / `apps/api/prisma/provisioning/api-runtime-grants.sql` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V02,V03,V11,V14 |
| IN06 | M / `scripts/setup-local-models.ps1` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V13,V15 |
| IN07 | P / `apps/ai-service/package.json` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V14 |
| IN08 | P / `apps/api/package.json` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V08 |
| IN09 | P / `packages/config/src/index.ts` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V13 |
| IN10 | P / `pnpm-lock.yaml` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01 |
| IN11 | P / `package.json` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01 |
| IN12 | P+M / `tsconfig.base.json` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01 |
| IN13 | P / `packages/shared/src/index.ts` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01 |
| IN14 | M / `apps/ai-service/package.json` | REUSE; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V14 |
| IN15 | M / `docker-compose.yml` | DEFER; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V13 |
| IN16 | P / `apps/web/package.json` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V02 |
| IN17 | P / `apps/ai-service/src/request-budget.ts` | REUSE; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V12 |
| IN18 | P / `apps/ai-service/src/service-auth.ts` | REUSE; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V06,V13 |
| IN19 | P / `apps/ai-service/src/service-token-policy.ts` | REUSE; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V06 |
| IN20 | P / `apps/api/src/auth/internal-service.guard.ts` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V06 |
| IN21 | P / `apps/api/src/auth/service-token.ts` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V06 |
| IN22 | P / `apps/api/src/auth/service-token-policy.ts` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V06 |
| IN23 | P / `apps/api/src/prisma/prisma.service.ts` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V11 |
| IN24 | P / `apps/api/src/main.ts` | KEEP; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V02,V04 |
| IN25 | P / `apps/api/src/app.module.ts` | ADAPT; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V13 |
| N01 | CONCEPTUAL / `apps/api/src/modules/internal-ai/ai-execution-scope.guard.ts` | ADD; NEW conceptual responsibility; may merge existing module per §25 | §9–§14,§20–§25 | V06,V07,V12,V14 |
| N02 | CONCEPTUAL / `apps/api/src/modules/merchant-ai-settings/ai-runtime-policy.ts` | ADD; NEW conceptual responsibility; may merge existing module per §25 | §9–§14,§20–§25 | V06,V07,V09,V11 |
| N03 | CONCEPTUAL / `apps/ai-service/src/modules/qa/merchant-presentation.ts` | ADD; NEW conceptual responsibility; may merge existing module per §25 | §9–§14,§20–§25 | V07,V09,V14 |
| N04 | CONCEPTUAL / `apps/api/src/modules/ai-integration/ai-decision-coordinator.ts` | ADD; NEW conceptual responsibility; may merge existing module per §25 | §9–§14,§20–§25 | V04,V06,V14 |
| N05 | CONCEPTUAL / `apps/ai-service/src/execution-control.ts` | ADD; NEW conceptual responsibility; may merge existing module per §25 | §9–§14,§20–§25 | V12,V15 |
| N06 | CONCEPTUAL / `apps/api/prisma/migrations/<approved_new_revision_migration>/migration.sql` | ADD; NEW conceptual responsibility; may merge existing module per §25 | §9–§14,§20–§25 | V03,V11 |
| N07 | CONCEPTUAL / `apps/api/tests/local-ai-compatibility.test.cjs` | ADD; NEW conceptual responsibility; may merge existing module per §25 | §9–§14,§20–§25 | V02–V15 |
| TS01 | P / `apps/ai-service/scripts/ai-behavior.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V05,V10 |
| TS02 | P / `apps/ai-service/scripts/deadline-pipeline.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V12 |
| TS03 | P / `apps/ai-service/scripts/fallback-diagnostics.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V05,V09,V13 |
| TS04 | P / `apps/ai-service/scripts/merchant-policy.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V07,V09 |
| TS05 | P / `apps/ai-service/scripts/service-auth.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V06,V13 |
| TS06 | P / `apps/api/tests/catalog-parser.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V11 |
| TS07 | P / `apps/api/tests/deadline-pipeline.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V12 |
| TS08 | P / `apps/api/tests/generation-diagnostics.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V13 |
| TS09 | P / `apps/api/tests/latest-messages.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V04,V06 |
| TS10 | P / `apps/api/tests/merchant-activation-db.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V06,V14 |
| TS11 | P / `apps/api/tests/merchant-activation.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V06,V14 |
| TS12 | P / `apps/api/tests/merchant-ai-settings-db.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V07,V11 |
| TS13 | P / `apps/api/tests/merchant-ai-settings.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V07,V11 |
| TS14 | P / `apps/api/tests/merchant-line-configure.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V06,V14 |
| TS15 | P / `apps/api/tests/onboarding-db.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V11 |
| TS16 | P / `apps/api/tests/onboarding.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V11 |
| TS17 | P / `apps/api/tests/phase-b-db.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V06,V14 |
| TS18 | P / `apps/api/tests/phase-b.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V06,V14 |
| TS19 | P / `apps/api/tests/phase-cd-db.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V06,V14 |
| TS20 | P / `apps/api/tests/phase-cd.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V04,V06,V14 |
| TS21 | P / `apps/api/tests/store-information-db.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V11 |
| TS22 | P / `apps/api/tests/store-information.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V11 |
| TS23 | P / `apps/api/tests/tenant-security-db.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V04,V06 |
| TS24 | P / `apps/api/tests/tenant-security.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V04,V06 |
| TS25 | P / `apps/web/tests/ai-context-interactions.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS26 | P / `apps/web/tests/ai-context-ui.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS27 | P / `apps/web/tests/dashboard-interactions.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS28 | P / `apps/web/tests/dashboard-model.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS29 | P / `apps/web/tests/dashboard-owner-ui.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS30 | P / `apps/web/tests/latest-messages-api.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS31 | P / `apps/web/tests/latest-messages-ui.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS32 | P / `apps/web/tests/line-webhook-url.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS33 | P / `apps/web/tests/merchant-activation-api.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS34 | P / `apps/web/tests/merchant-line-api.test.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS35 | P / `apps/web/tests/onboarding-ui.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS36 | P / `apps/web/tests/responsive-ui.cjs` | KEEP; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V02,V03,V04,V07 |
| TS37 | M / `apps/ai-service/scripts/ai-behavior.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V05,V10 |
| TS38 | M / `apps/ai-service/scripts/customer-renderer.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V07,V09 |
| TS39 | M / `apps/ai-service/scripts/qa-engine.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V05,V07,V09,V11,V12 |
| TS40 | M / `apps/ai-service/scripts/qa-experiment.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V12,V15 |
| TS41 | M / `apps/ai-service/scripts/qa-grounding.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V07,V09 |
| TS42 | M / `apps/ai-service/scripts/qa-load.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V12,V15 |
| TS43 | M / `apps/ai-service/scripts/retrieval.test.cjs` | REUSE; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V06,V10,V11 |
| TS44 | M / `apps/ai-service/scripts/safety.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V05,V06,V07,V14 |
| TS45 | M / `apps/api/scripts/ai-safety.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V06,V14 |
| TS46 | M / `apps/api/scripts/readonly-query.test.cjs` | ADAPT; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V06,V08,V09,V11 |
| DC01 | P / `README.md` | ADAPT; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| DC02 | P / `docs/architecture/mcp-phase-2.md` | ADAPT; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| DC03 | P / `docs/architecture/repo-structure.md` | ADAPT; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| DC04 | M / `docs/architecture/qa-system.md` | ADAPT; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| DC05 | M / `docs/architecture/retrieval-index.md` | ADAPT; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| DC06 | M / `docs/experiments/qa-validation-final-20261005.md` | KEEP; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| DC07 | P / `docs/deployment/final-line-rollout.md` | ADAPT; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| DC08 | P / `docs/architecture/merchant-ai-activation.md` | ADAPT; future docs reflect actual implementation; historical evidence unchanged | §23–§25,§28 | V01,V13,V15; source-to-doc review |
| RM15 | P / `apps/ai-service/src/types/ai-contract.types.ts` | ADAPT; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V01,V05,V07,V12 |
| RM16 | P / `apps/ai-service/src/modules/prompt-manager/index.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V05,V07,V09 |
| RM17 | P / `apps/ai-service/src/modules/guardrails/index.ts` | REPLACE; replace/retire active closure; keep MCP mock/confidence/portable policy responsibilities | §19,§24–§25 | V05,V07,V09 |
| AI33 | P / `apps/ai-service/src/modules/merchant-policy/index.ts` | ADAPT; local AI path เดิม; pure binding shared เฉพาะที่ระบุ §20 | §15,§17–§20,§25 | V07,V09,V14 |
| IN26 | M / `packages/config/src/index.ts` | DEFER; P infra/config/dependency foundation; no wholesale M catalog | §10,§12,§22–§25 | V01,V13 |
| TS47 | P+M / `apps/ai-service/scripts/ai-behavior.test.cjs` | REMOVE CANDIDATE; preserve original test families/gold; retarget harness; cloud-only assertionsตามscope | §28 | V01,V05,V10 |

Completeness review: C32/B11/R20/D17/V15 และ211 impacts ครบ; tools10/resources5; all actual settings §13; required sequences17; no direct AI→DB/cloud AI/new product feature ใน target Design ใช้ source receipt ของ current execution ไม่ใช้ cached authority, H-A notice มี association เฉพาะ และ timeout ไม่คืน slot โดยถือ HTTP abort เป็น terminal proof Technical owner approvals และ runtime uncertainty ยังคงแยกใน §30

## 30. Remaining Decisions and Implementation Blockers

Part5 ให้ preferred technical blueprint ครบแล้ว แต่ **ไม่ได้อนุมัติ technical proposals แทนเจ้าของโครงการ และไม่ได้แก้ blockers ใน runtime** A01–A11/PD01–PD04 ไม่ต้องขออนุมัติซ้ำ ก่อน Part6 เจ้าของโครงการต้องพิจารณา technical package ต่อไปนี้พร้อมหลักฐานที่ขาด:

| Gate | Preferred candidate awaiting decision / evidence | Blocking scope |
|---|---|---|
| G01 Contract/consumer compatibility | D01 strict extension + discriminator; REST aliases/SDK consumers inventory; versioned-route alternative หาก coexist จำเป็น | ห้าม deploy breaking contract โดยไม่ทราบ consumers; cloud pathต้องไม่คงเป็นfallback |
| G02 Execution authority/storage | D04/D05 opaque scope + typed AiExecution + unique logical decision key; approve schema/grants/retention/recovery | design ของ capabilities/receipts/capacity ต้องตกลงก่อน coding/migration |
| G03 MCP principals | D15 P session gateway; approve non-browser credential/delegation approach และ external client compatibility | direct external AI /mcp ปิด; protocol preservationยังเป็นapprovedrequirement |
| G04 Policy/General/presentation | D03/D10 conservative gates/finite authored presenter + PD01 local general gate; approve residual-risk treatment | negative merchant-fact/compound/injection/style cases ต้องผ่านก่อนrelease; ถ้า purity gateไม่พอให้ tighter approved boundaries ไม่เปลี่ยนsettingเงียบ |
| G05 Facts/currency/completeness | D08 unknown reserved→unknown available; nullablecurrency; count/aggregate/partial semantics | owner domain confirmation + V09 required; no data backfill/defaultcurrency |
| G06 H-A locking/delivery | D11 exact reservation association, same lock orderทุกwriter, current-state send, unknown outcome runbook | V14 transaction/crash/provider proof ก่อนrelease; human resume/console DEFERRED |
| G07 Timing/capacity | D12 proposed14/15/20s,1active/4queued,per-tenant limits,owner fence/draining recovery | V12/V15 cold/warm/hardware/current provider cancellation proof; ไม่อ้างSLA |
| G08 Revision/RAM | D06/D07 triggers+consistent view+new execution receipts/local BGE key | full chain/exact runtime grants/concurrent writers/cascade/backfill/corpuslimit validation |
| G09 Inline retirement | D14 inventory external/internal consumers; keep10tools/5resources; identify legacy REST behavior | retirement CONDITIONAL; capability retirementเพิ่มเติมต้องapprovalเฉพาะ |
| G10 Deployment/acceptance | D17 Node/private network/local Ollama actual topology + frozen dependencies/shared exports + zero-cloud gate | model weights/tags/digests/config/hardware/applied DB/grants/LINE live integrationยังUNVERIFIED |
| G11 Quality/operational thresholds | current original-M/P comparator conditions and owner-approved quality/performance budgets | historical reportsใช้แทน current V15ไม่ได้; no invented acceptance percentages |

Required implementation preconditions: selected technical design approval, client inventory/principal approach, domain fact contract, complete migration/grant plan and isolated validation environment ใน Part6 จึงลงรายละเอียด implementation plan ได้; การอนุมัติ blueprint ไม่ทำให้ V01–V15 ผ่านเอง

Runtime unknowns: actual Ollama model availability/digest/1024 output/options/hardware suitability; provider terminal behavior after abort; clocks between API/AI; full static corpus/chunk sizes; actual PostgreSQL migration/legacy data/runtime grants; startup networking and SDK client behavior; held-out semantic purity/quality/coverage; production LINE credentials/delivery/network outcome recovery งานนี้ไม่ได้อ่าน private credentials/production DB หรือสร้างผลวัดใด

Scope still DEFERRED: publishing/auto-activation, commerce mutations/payment/order/subscription/inventory, new translation/redaction subsystem, persistent embedding storage/prewarming without measured justification+approved maintenance identity, human agent console/resume expansion, new microservice/vector database Technical failuresใช้ safe deterministic handling ไม่เปิดcloudfallback

Part5 จบที่เอกสารนี้ ไม่เริ่ม Part6 และไม่ implement source/schema/migrations

## 31. Source Evidence Register

Source aliases ในทุกตาราง resolve เป็น branch+exact commit ต่อไปนี้ ไม่ใช่ current dev/source จาก integration derivative:

| Alias | Original branch | Exact commit |
|---|---|---|
| P | feature/multi-tenant | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 |
| M | feature/mcp-confidence-guardrail | 604ffb6035f84efd9e74d935d5fab5b7f639c054 |

Line ranges เป็น original pinned blobs ไม่ใช่ proposed target files VERIFIED SOURCE FACT ใช้เฉพาะสิ่งที่ source แสดง; E41 เป็น HISTORICAL EVIDENCE; E42 เป็น static test declarations ไม่ใช่ผลรันทดสอบ A01–A11/PD01–PD04 คือ APPROVED REQUIREMENT จากคำขอ; target routes/fields/tables/locks/budgets ในรายงานคือ PROPOSED/CONDITIONAL DESIGN; model/hardware/DB/live-client/current evaluation ยัง UNVERIFIED

Source inspection ใช้ read-only rev-parse/ls-tree/show/diff ที่ pinned commits ไม่มี checkout/fetch และไม่อ่าน private .env/credentials Reports01–04 อ่านครบใน continuing study และยืนยัน SHA-256 ตาม §2/§32 Historical7d7fe… dirty snapshot และ previous integration implementation ไม่ใช่ target foundation

### Evidence → compatibility / impacts

Crosswalk ต่อไปนี้ใช้ร่วมกับ path/symbol/line table ถัดไป; ชื่อไฟล์เดียวกันมีหลาย responsibility จึงไม่ใช้ row count เป็น changed-file estimate

| Evidence | Related compatibility IDs | Related file-level Impact IDs |
|---|---|---|
| E01 | C01–C32 baseline/metadata context | baseline/source inventory; target mapping §29 |
| E02 | C06,C09–C10,C27 | DB01,N06 |
| E03 | C03,C15,C19,C25 | AI27,BE02,BE15,RM15 |
| E04 | C03–C04,C31 | BE01,BE12,N05 |
| E05 | C05–C08,C11–C12,C15–C17,C24 | BE03,BE11,BE13 |
| E06 | C05,C07,C26 | BE04,BE14,N01 |
| E07 | C05,C08–C09,C15 | BE07,N02 |
| E08 | C08–C09 | BE08 |
| E09 | C06,C09–C12,C27 | DB01–DB06,N06 |
| E10 | C03,C20,C26,C29,C31–C32 | AI25–AI26,DC02,RM05 |
| E11 | C03,C19,C25,C32 | AI02,RM10 |
| E12 | C03–C06,C18–C19,C24,C31 | AI01,DC04,N02,N05 |
| E13 | C04,C07,C26 | AI29 |
| E14 | C03,C05,C20,C32 | AI14–AI16,AI28 |
| E15 | C01–C02 | PT01,PT07–PT11 |
| E16 | C01–C02,C17 | PT02,PT12–PT13,PT48 |
| E17 | C02,C16–C17 | PT03,PT13,PT15–PT23,PT49 |
| E18 | C02,C05 | AI33,BE05,N02–N03,PT24–PT26,PT40–PT42 |
| E19 | C05,C20–C26 | BE06,DC07,N01,N04,PT27–PT30,PT35,PT43–PT44,PT50 |
| E20 | C02 | PT01–PT06,PT14,PT40,PT47–PT52 |
| E21 | C05,C21,C26,C31 | DC08,N01,PT05,PT32–PT34,PT45–PT46,PT51 |
| E22 | C01–C32 baseline/metadata context | baseline/source inventory; target mapping §29 |
| E23 | C01–C32 baseline/metadata context | PT36–PT39,PT52 |
| E24 | C19–C20 | BE09 |
| E25 | C11,C20–C21,C23–C25,C27 | BE06,BE10,N04 |
| E26 | C04,C25,C29,C31 | AI04,N05,RM01–RM03,RM14,RM16 |
| E27 | C04,C13,C18,C29 | AI03,RM04 |
| E28 | C04,C31 | IN17,N05 |
| E29 | C18 | AI08–AI09,AI21,DC05 |
| E30 | C01–C32 baseline/metadata context | AI05,RM17 |
| E31 | C19 | AI24 |
| E32 | C14,C18 | AI06,AI22–AI23,AI31–AI32 |
| E33 | C12,C14,C16–C18 | AI07,AI10,AI30,RM06–RM09 |
| E34 | C05,C08–C09,C15,C24 | AI11–AI13,N03,RM11–RM13 |
| E35 | C13,C22,C28–C29,C31 | DC01,DC07,IN01–IN04,IN06,IN15 |
| E36 | C08,C28,C32 | IN07–IN08,IN10–IN12,IN14,IN16 |
| E37 | C01–C32 baseline/metadata context | IN24–IN25 |
| E38 | C01–C32 baseline/metadata context | baseline/source inventory; target mapping §29 |
| E39 | C01,C05–C06,C10,C22,C26–C27 | IN05,IN18–IN23,N01,PT31 |
| E40 | C25,C29 | DC01–DC03,DC08,IN09,IN13,IN26 |
| E41 | C01–C32 baseline/metadata context | DC04–DC06 |
| E42 | C30 | AI17–AI20,N07,TS01–TS47 |

### Original file / symbol / line register

P/M range columns ชี้ branch/hash ตาม alias table บรรทัด “—” หมายถึงไม่มี selected counterpart ใน original branch ไม่ใช่ไฟล์ถูกลบในงานนี้ Whole-file ranges ใช้เมื่อ responsibility กระจายหลาย symbol; critical control-flow anchors แยกด้านท้าย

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
| E33 | `apps/ai-service/src/modules/rag/vector-document.builder.ts` | L1–103 | L1–94 | buildProductKnowledgeDocument/KBbuilder; numeric product builder |
| E33 | `apps/ai-service/src/modules/mcp/context.ts` | — | L1–69 | buildVectorDocumentsFromContext |
| E33 | `apps/ai-service/src/modules/vector-store/index.ts` | L1–76 | L1–70 | VectorStoreClient; syncDocuments |
| E34 | `apps/ai-service/src/modules/qa/grounding.ts` | — | L1–21 | bindClaims/renderCatalogRow |
| E34 | `apps/ai-service/src/modules/qa/customer-renderer.ts` | — | L1–90 | renderCustomerRow/renderCustomerAnswer |
| E34 | `apps/ai-service/src/modules/qa/fallback.ts` | — | L1–22 | permitsNameSearchFallback |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/index.ts` | L1–170 | L1–164 | MockAiReplyService |
| E34 | `apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts` | L1–77 | — | trusted catalog fallback |
| E35 | `Dockerfile` | L1–52 | L1–50 | buildstages |
| E35 | `docker-compose.yml` | L1–170 | L1–173 | AI/API/services/env; original local runtime configuration |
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
| E36 | `pnpm-lock.yaml` | L1–4208 | L1–3770 | resolved dependency graph |
| E36 | `tsconfig.base.json` | L1–11 | L1–11 | strictES2022 |
| E36 | `pnpm-workspace.yaml` | L1–3 | L1–3 | scripts/dependencies/importers/lock resolutions; strict compiler configuration |
| E37 | `apps/api/src/main.ts` | L1–39 | L1–38 | bootstrap/ValidationPipe |
| E37 | `apps/api/src/app.module.ts` | L1–90 | L1–75 | AppModule registrations |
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
| E39 | `apps/ai-service/src/service-token-policy.ts` | L1–18 | — | production credential policy |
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

### Critical control-flow anchors verified against pinned sources

| Source | Exact file / relevant symbol | Relevant lines | Claim boundary / traceability |
|---|---|---|---|
| P | apps/api/src/modules/line-webhooks/line-webhooks.service.ts — ownedJob / reservation / generation metadata | L139–188,L218–244 | P send checks conflict with independent M safety transition; C20–C25; BE06,N04 |
| P | apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts — locked channel use | L53–62 | preserve current credential/proof/lock authority; C22–C23; PT35,BE06 |
| P | apps/api/src/modules/merchant-activation/merchant-activation.service.ts — activation epoch | L49–51 | old epoch cannot revive after reactivation; C22–C23; PT33,BE06 |
| M | apps/api/src/modules/ai-integration/ai-safety.service.ts — transactional safety/dedup/transition | L23–75 | M direct safety composition is conflict source, not implemented H-A; C20–C24; BE10 |
| M | apps/ai-service/src/modules/chat-pipeline.ts — Backend QA return / inline branch | L24–44,L46–154 | separate QA acceptance vs legacy whole-chat path; C03,C19,C32; AI02,RM10 |
| M | apps/ai-service/src/modules/qa/engine.ts — prepare / plan / hydrate / repair / select / render | L58–81,L113–143,L175–237 | reused primary algorithm and bounded seam adaptations; C03,C15,C18–C20; AI01,AI11–AI12 |
| M | apps/api/src/modules/internal-ai/readonly-query.service.ts — scopedRelations / read-only transaction | L14–62 | scoped CTE plus proposed nullable/currency/policy fixes, not unchanged fact semantics; C08–C09,C15; BE07 |
| M | apps/api/src/modules/internal-ai/readonly-query.compiler.ts — compileReadonlyQuery | L1–177 | original dialect/limits preserved; policy/completeness wrappers proposed; C08–C09; BE08 |
| M | apps/api/src/modules/internal-ai/internal-ai.service.ts — exportKnowledgeVersion | L74–98 | revision endpoint reused; execution-owned views proposed; C06–C07; BE13 |
| M | apps/ai-service/src/modules/qa/backend.ts — BackendClient | L1–27 | callbacks originally service-fetch boundary; capability/deadline/receipt extensions proposed; C07,C26; AI29 |
| M | apps/ai-service/src/modules/mcp/tools.ts / resources.ts / server.ts — registries/SDK server | L15–25 / L4–12 / L11–48 |10 tools/5 resources remain distinct from inline chat; C32; AI14–AI16 |
| M | apps/ai-service/src/modules/embeddings/index.ts — model identity/batches/inflight | L76–96 | BGE identity/batch3 retained; zero-cloud/cancellation/admission adapted; C13–C14,C18; AI03 |
| P | apps/api/prisma/provisioning/api-runtime-grants.sql — runtime grant list | L1–18 | exact role gap/invoker privileges require future validation; C27; IN05,DB02 |
| P/M | apps/api/prisma/schema.prisma — complete original models/relations | P L1–742 / M L1–620 |30 P vs26 M; no assertion target exactly31; C09–C12; DB01 |
 
Evidence-to-target distinction: original source ไม่มี opaque execution capability, proposed AiExecution/receipt ledger, general class gate, H-A coordinator, complete policy AST/output proof หรือ14/15/20s admission design ครบชุดตามรายงานนี้ ทุกส่วนดังกล่าวเป็น technical specification รอ approval/implementation/validation ไม่มี runtime result ถูกอนุมานจาก line references

## 32. Final Read-only Verification

ตรวจหลังสร้างและทบทวนเอกสารแล้วด้วย read-only commands ที่ปิด optional Git locks เปรียบเทียบกับ baseline ที่เก็บก่อนงานใน memory ผลนี้ยืนยันการเปลี่ยนแปลงของงาน Part5 เท่านั้น ไม่ใช้ Git state ของ Part4 มาสวมเป็น baseline ปัจจุบัน

| Check | Before | After | Result |
|---|---|---|---|
| Branch | dev | dev | unchanged |
| HEAD | 8e7a82eae0c9605663dcd97252e715fb7b19459b | 8e7a82eae0c9605663dcd97252e715fb7b19459b | unchanged |
| Git refs | 12 complete ref-name/hash entries | 12 entries ตรงทุกค่า | unchanged |
| Git index | 389 stage/mode/blob/path entries | 389 entries ตรงทุกค่า | unchanged; no staging |
| Tracked diff | empty | empty | no application/schema/migration/config change |
| Staged diff | empty | empty | no index changes introduced |
| Existing report hashes | SHA-256 ทั้ง4ตาม §2 | ตรง baseline ทุกไฟล์ | unchanged |
| Untracked files | existing reports01–04 | existing01–04 + new05 เท่านั้น | only permitted output added |
| Output conflict | 05 ไม่มีตอนเริ่มและตรวจซ้ำก่อนสร้าง | สร้างโดยงานนี้ | no overwrite of existing work |

### Existing report hash comparison

| Report | Before SHA-256 | After SHA-256 | Result |
|---|---|---|---|
| 01_MULTI_TENANT_SOURCE_ANALYSIS.md | DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE | DCC8E3FF180D60D3A070E7664353BD1FBC2180025CC0D4189CAE53CA4AC220CE | identical |
| 02_MCP_SOURCE_ANALYSIS.md | B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160 | B581603CF9D5A9FFBEE3215F577ACA713F3E6AFB7163AEC185986C5AC6963160 | identical |
| 03_COMPATIBILITY_ANALYSIS.md | 57760072FD052CB8947AF7641FB3077833A6B07128813FEEA7F9A5D610F49DBE | 57760072FD052CB8947AF7641FB3077833A6B07128813FEEA7F9A5D610F49DBE | identical |
| 04_IMPACT_ANALYSIS.md | 99B6DB98FEC8DDAF9705DFF6D23159F509C4BDEBD7174191001BAA912BA1BECC | 99B6DB98FEC8DDAF9705DFF6D23159F509C4BDEBD7174191001BAA912BA1BECC | identical |

### Complete ref comparison

รวม codex-managed refs ทั้งหมด ไม่เลือกเปรียบเทียบเฉพาะ feature branches

| Ref | Before / after identical object hash |
|---|---|
| refs/codex/turn-diffs/captures/1795814602795/264afe4c-393e-41af-b163-981e2366b558/base | 29a8ad97345247bb30597773ea48fdd0a9c2c263 |
| refs/codex/turn-diffs/captures/1795814602795/6e41975a-6fdc-43f8-9988-5c2b9f60b16a/base | 29a8ad97345247bb30597773ea48fdd0a9c2c263 |
| refs/codex/turn-diffs/checkpoints/9def68d00fecef4232d71205000efb43/3bd84ea4016708db276dd96d0806f91d/1795813554227/9d30f343-b728-464b-abcf-6eab96bc3e1d | 29a8ad97345247bb30597773ea48fdd0a9c2c263 |
| refs/heads/dev | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/HEAD | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/dev | 8e7a82eae0c9605663dcd97252e715fb7b19459b |
| refs/remotes/origin/feature/ai-integration | 8759b6f543aaf9432385364cbd5787a47c857f5e |
| refs/remotes/origin/feature/line-integration | 429aa8095561e68067b793da151fc280f216a64e |
| refs/remotes/origin/feature/mcp-confidence-guardrail | 604ffb6035f84efd9e74d935d5fab5b7f639c054 |
| refs/remotes/origin/feature/multi-tenant | d936580c06f7af8ef27fc14da7c57a2edf5a28e7 |
| refs/remotes/origin/feture/Authen-google | ef80db2574b531ec2bc7aacb425b94f651ac36af |
| refs/remotes/origin/main | 386eeed2dcaccffddd07973b9a53fba5ddf69dfc |

Final git status --short --untracked-files=all:

```text
?? docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md
?? docs/rebuild-study/02_MCP_SOURCE_ANALYSIS.md
?? docs/rebuild-study/03_COMPATIBILITY_ANALYSIS.md
?? docs/rebuild-study/04_IMPACT_ANALYSIS.md
?? docs/rebuild-study/05_TARGET_ARCHITECTURE.md
```

Artifact review:32 sectionsตามโครงสร้าง,6 architecture flow diagrams+1 ER+17 sequence diagrams,17 ADRsพร้อมrequired fields,15 V groups,32 C/11 B/20 R dispositions,211 file-level bridges; JSON blocks6 parseได้และlocal schema refs resolveครบ, sanitized examplesตรวจshapeในmemory ไม่ใช่application/runtime validation Markdown tables/fencesตรวจความสม่ำเสมอ ไม่มีคำอ้างcurrent benchmark/test passes

ไม่มีการแก้ source/Prisma schema/migration/manifests/lockfiles/AGENTS/reports01–04 ไม่มี branch/ref/index mutation, checkout/fetch/worktree/reset/stash/clean/install/build/test/inference/model download/Docker/production access/private credential reads/temp helpers/commit/push การสร้างและแก้ไฟล์ทั้งหมดในงานนี้จำกัดอยู่ที่ **docs/rebuild-study/05_TARGET_ARCHITECTURE.md**

Technical decisionsยังมีสถานะตาม ADR/§30, actualruntimeยังUNVERIFIED เอกสารเสร็จไม่เท่ากับimplementation/acceptanceเสร็จ **หยุดที่ Part5; ไม่เริ่ม Part6**


