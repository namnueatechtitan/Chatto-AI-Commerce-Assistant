# Chatto Rebuild — Source Code Study
## Part 1: Multi-tenant Branch Deep Analysis

วันที่ตรวจ: **28 พฤศจิกายน 2026 (Asia/Bangkok)**  
Source branch: **feature/multi-tenant**  
Inspected ref: **refs/remotes/origin/feature/multi-tenant (remote-tracking ref ที่มีอยู่ในเครื่อง)**  
Source commit: **`d936580c06f7af8ef27fc14da7c57a2edf5a28e7`**  
Commit time ที่ Git บันทึก: `2026-10-08T21:53:20+07:00`  
Working Tree branch ขณะตรวจ: `dev` — ไม่ checkout หรือ switch branch

## 1. ขอบเขต วิธีตรวจ และระดับหลักฐาน

เอกสารนี้ศึกษาระบบที่ commit ข้างต้นเท่านั้น ไม่ใช่ผลตรวจ deployment ปัจจุบัน ไม่ใช่แบบสถาปัตยกรรมใหม่ และไม่ใช่การศึกษา `feature/mcp-confidence-guardrail` แม้ชื่อ MCP จะปรากฏใน source ของ Multi-tenant เอง ไม่มีการเปลี่ยน application code, schema, migration, Git index หรือ commit; ไฟล์ที่สร้างคือรายงานนี้เพียงไฟล์เดียว

ตรวจ ref ด้วย `git for-each-ref`, ตรวจไฟล์ด้วย `git ls-tree`, `git show <commit>:<path>` และค้นหาข้อความด้วย `git grep <commit>` ใช้ `-c safe.directory=...` เฉพาะคำสั่งเพื่ออ่าน repository ที่มีเจ้าของต่างจาก sandbox user โดยไม่แก้ global Git config ไม่ fetch จึง **ไม่ยืนยันว่า remote server ยังชี้ commit เดียวกัน ณ วันตรวจ** ไม่ใช้ Working Tree ของ dev เป็น implementation evidence

| Ref ที่เกี่ยวข้อง | ชนิด | Hash | ข้อสรุป |
| --- | --- | --- | --- |
| `refs/remotes/origin/feature/multi-tenant` | remote-tracking | `d936580c06f7af8ef27fc14da7c57a2edf5a28e7` | snapshot ที่ศึกษา |
| `refs/heads/feature/multi-tenant` | local | ไม่พบ | ไม่มี local/remote hash ให้เปรียบเทียบสำหรับ branch นี้ |
| `refs/heads/dev`, `refs/remotes/origin/dev` | local / remote-tracking | `8e7a82eae0c9605663dcd97252e715fb7b19459b` | ต่างจาก source commit; ไม่ใช้เป็น source of truth |
| `refs/remotes/origin/feature/mcp-confidence-guardrail` | remote-tracking | `604ffb6035f84efd9e74d935d5fab5b7f639c054` | บันทึก ref เท่านั้น ไม่อ่าน implementation |

ก่อนเริ่ม Working Tree สะอาดและ output path ยังไม่มี จึงไม่มี conflict กับรายงานเดิม ไม่อ่าน `.env`, private overlay, credential file, database, production service หรือ runtime process ไม่เรียก external APIs ไม่เปิดภาพ validation ที่อาจมีข้อมูลบุคคล และไม่ใช้ `.tmp` operational artifacts เป็นหลักฐาน runtime

ระดับที่ใช้ตลอดเอกสาร:

| ป้าย | ความหมาย |
| --- | --- |
| **VERIFIED** | ยืนยันจาก committed source/manifest/SQL ที่ระบุ ไม่ได้แปลว่าทดลอง runtime แล้ว |
| **INFERRED** | ผลที่อนุมานจาก control flow หรือ dependency; ระบุเหตุผล |
| **MOCK** | fixture, deterministic substitute หรือข้อมูลสาธิต |
| **SCAFFOLD** | มี interface/UI/route/model แต่ยังไม่มี domain operation จริง |
| **PARTIAL** | ทำงานบางส่วน แต่ขาดขั้นตอนที่จำเป็นของ workflow |
| **UNVERIFIED** | ไม่ทราบจาก static inspection เช่น applied migrations, grants จริง, live delivery |

### รูปแบบการอ้างอิง

**ทุก source reference ในรายงานนี้ รวมตารางและภาคผนวก ผูกกับ commit `d936580c06f7af8ef27fc14da7c57a2edf5a28e7` เสมอ** ใช้รูป `path:Lx-Ly — symbol` หรือ `[E##]` ที่ขยายเป็น path/symbol/line range ในหัวข้อ 19 เลขบรรทัดเป็น committed file ไม่ใช่ไฟล์ชื่อเดียวกันใน Working Tree ไม่มี claim ที่อาศัย README เพียงอย่างเดียวเพื่อยืนยัน implementation

## 2. ภาพรวมสิ่งที่ branch ทำได้จริง

**VERIFIED / PARTIAL:** ระบบเป็น pnpm monorepo สาม application: Next.js Web, NestJS API และ Express AI service; API ถือ database access และ tenant authorization ส่วน AI รับ context ผ่าน HTTP และส่ง embeddings กลับมาบันทึกผ่าน internal API ไม่มี direct Prisma dependency ใน AI service [E01–E04, E13–E15]

มี OAuth Google และ LINE, opaque database sessions, merchant membership, store/FAQ editing, bounded catalog import, encrypted merchant-specific LINE credentials, signed channel-specific webhook, inbound/outbound message persistence, saved merchant AI preferences และ activate/pause lifecycle จริงใน source ส่วน dashboard ยอดขาย/orders/graphs เป็น mock, หน้ารายการ products/FAQ/conversations และ handover เป็น scaffold หลาย resource API เป็น payload echo ไม่มี persistence [E05–E12, E16–E20, E30–E32]

AI เดิมมี Gemini generation และ Gemini embedding ที่เรียกผ่าน `fetch` จริง, deterministic fallback, live chunking และ in-process hybrid retrieval; OpenAI, memory, broad guardrails และ evaluation ยังเป็น stub/mock ส่วน MCP เป็น custom HTTP/JSON dispatch ใน application ไม่พบ MCP SDK หรือ local model runtime [E21–E29]

```mermaid
flowchart LR
  Browser[Merchant Browser] -->|same-origin /api rewrites + cookie| Web[Next.js :3000]
  Web -->|SSR fetch + forwarded session cookie| API[NestJS :4000]
  API -->|Prisma / SQL| DB[(PostgreSQL 16)]
  Google[Google OAuth] <--> API
  LoginLINE[LINE Login OAuth] <--> API
  LINE[LINE Messaging API] -->|raw-body HMAC + channel UUID| API
  API -->|Bearer AI_SERVICE_TOKEN /mcp/chat| AI[Express AI :5000]
  AI -->|Gemini generation / embeddings| Gemini[Google APIs]
  AI -->|Bearer INTERNAL_SERVICE_TOKEN /vector-documents/sync| API
  API -->|resolved per-channel access token / Reply API| LINE
```

Diagram แสดง source boundary ไม่ยืนยัน connectivity จริง Browser ไม่มี direct call ไป AI service และ LINE Login คนละ credential/use case กับ Messaging API channel

## 3. Repository และความรับผิดชอบของ directory

```text
/
├── apps/
│   ├── web/
│   │   ├── app/ (layout, home, globals.css)
│   │   │   ├── login/
│   │   │   ├── merchants/ ([merchantId], new)
│   │   │   ├── onboarding/ ([step], store, store-information, error/loading/not-found)
│   │   │   └── dashboard/ (conversations, faq, handover, products, settings, providers)
│   │   ├── components/ (auth, dashboard, onboarding, ui)
│   │   ├── hooks/ (readiness, activation, latest messages)
│   │   ├── lib/ (server readers, browser API clients, view models, mock data)
│   │   ├── data/ types/ tests/ images/ public/images/ public/templates/
│   │   └── next.config.mjs, tailwind.config.ts, postcss.config.mjs, tsconfig.json
│   ├── api/
│   │   ├── src/ (main.ts, app.module.ts)
│   │   │   ├── auth/ common/placeholders/ health/ prisma/ security/
│   │   │   └── modules/
│   │   │       ├── ai-integration/ internal-ai/ merchant-ai-settings/
│   │   │       ├── merchant-activation/ merchant-line/ line-webhooks/types/
│   │   │       ├── onboarding/ store-information/ catalog-imports/
│   │   │       ├── conversations/dto/
│   │   │       └── *.module.ts (resource modules และ composition)
│   │   ├── prisma/ (schema.prisma, seed.ts, migrations/, preflight/, provisioning/)
│   │   ├── scripts/ (Prisma wrappers, isolated DB test runners)
│   │   └── tests/helpers/
│   └── ai-service/
│       ├── src/ (index.ts, service-auth.ts, service-token-policy.ts, request-budget.ts)
│       │   ├── types/
│       │   └── modules/
│       │       ├── context-builder/ embeddings/ evaluation/ guardrails/
│       │       ├── intent-classifier/ llm/ memory/ merchant-policy/
│       │       ├── mock-ai-reply/ openai-client/ prompt-manager/
│       │       └── rag/ vector-store/
│       └── scripts/ (node:test suites)
├── packages/ (shared/src, config/src)
├── docs/ (api-contract, architecture, database, deployment, integrations,
│          sprint-plan, validation)
├── scripts/line-webhook-gateway.cjs
├── .tmp/ (tracked historical reports/patches; ไม่ใช้เป็น implementation)
├── Dockerfile, docker-compose.yml, .dockerignore, .env.example, .gitignore
└── package.json, pnpm-lock.yaml, pnpm-workspace.yaml, tsconfig.base.json, AGENTS.md
```

ภาคผนวก A ให้ complete tracked-file inventory ของ source snapshot รวมเอกสาร/tests/assets; tree ข้างต้นรวม directory ที่เกี่ยวข้องทั้งหมดโดยยุบไฟล์ย่อยเพื่ออ่านง่าย พบ root path แปลกที่ Git quote ว่า `"e 2 and LINE OA frontend\357\200\242"` ซึ่งไม่ถูกอ้างเป็น application entry point; ไม่อ่านเนื้อหา operational artifact ที่ไม่จำเป็น

| Directory | Responsibility / entry point | Dependencies / ความสัมพันธ์ |
| --- | --- | --- |
| `apps/web/app` | App Router; root layout + route `page.tsx` | React, Next, API readers; SSR authentication อยู่แต่ละ route/layout |
| `apps/web/components/onboarding` | form/state ของ store, import, LINE, context, activation | `lib/*-api`, React state; presentational branding/progress ไม่เขียน DB เอง |
| `apps/web/components/dashboard` | merchant shell, actual latest-message view และ preview widgets | Query hooks, Recharts, mock datasets; actual handover/send ยังไม่มี |
| `apps/web/components/ui` | Button/Badge/Card/DataTable/EmptyState/PageHeader/Progress/Sidebar | CVA, clsx/tailwind-merge; ไม่ใช่ backend policy |
| `apps/web/lib`, `hooks`, `types`, `data` | fetch contracts, formatting, tenant selection, polling, fixtures | API เป็น source of truth; mock ไม่ใช่ fallback แทน failed live feed |
| `apps/api/src` | `main.ts → AppModule` register controllers/providers | Nest Config, global validation/CORS/rawBody/Swagger |
| `apps/api/src/auth` | OAuth/session และ service bearer verification | Prisma, crypto, Google library, LINE OAuth HTTP |
| `apps/api/src/modules` | domain workflows + placeholder resources | PrismaService; Auth/StoreInformation policy reuse; AI/LINE adapters |
| `apps/api/src/security` | authenticated encryption ของ LINE fields | Node crypto + environment keyring; merchant/channel/field AAD |
| `apps/api/prisma` | schema, migration history, seed, preflight/grant SQL | PostgreSQL; scripts แยก maintenance กับ runtime |
| `apps/ai-service/src` | `index.ts` Express routing และ orchestration | modules เป็น plain classes/functions; global service instances |
| `apps/ai-service/src/modules` | classification, chunk/embedding/retrieval, prompt/generation/fallback | Gemini HTTP, callback internal API; ไม่มี DB client |
| `packages/shared` | domain enums/interfaces, old `AiResponse` shape | ยังไม่ใช่ single shared AI transport contract; services มี copies ของตน |
| `packages/config` | env key/example/default-port exports | ไม่พบ import ใช้ใน application source; build/transpile configuration ยังอ้างชื่อ package |
| `scripts` | webhook-only loopback gateway :4001 | Node HTTP proxy :4000; ไม่ใช่ default Compose service |
| `docs` | architecture/contracts/plans/deployment/validation history | ประกอบบริบทเท่านั้น; runtime claims ยังต้องพิสูจน์ |
| tests/scripts ของแต่ละ app | static-inspected unit/HTTP/DB/browser harnesses | compiled `dist`, Next build, Chrome/CDP, Docker ตาม suite; ไม่ execute ในงานนี้ |

หลักฐานโครงสร้าง: `git ls-tree -r` ที่ commit นี้, `AppModule:L42-L90`, `main.ts:L11-L36`, manifests และ source inventory ในภาคผนวก A [E01–E04]

## 4. Technology Stack และ version evidence

Declared หมายถึง manifest range; resolved หมายถึง importer ใน committed `pnpm-lock.yaml:L1-L207` ไม่ใช่ version ที่ deploy อยู่ **ทุก runtime version ยัง UNVERIFIED** ไม่มีการ install/build เพื่อทดสอบ snapshot นี้

| Layer / dependency | Declared | Lockfile-resolved / source configuration |
| --- | --- | --- |
| package manager | `pnpm@9.12.0` | root `packageManager`, Docker Corepack pin; lockfile format 9.0 |
| Next.js | `^15.3.3` | `15.5.19` |
| React / react-dom | `^19.1.0` | ทั้งคู่ `19.2.7` |
| TypeScript web / api / ai | `^5.8.3` / `^5.6.2` / `^5.6.2` | `5.9.3`; base `strict:true`, ES2022 |
| TanStack React Query | `^5.81.5` | `5.101.0` |
| Tailwind / PostCSS / Autoprefixer | `^3.4.17` / `^8.5.3` / `^10.4.20` | `3.4.19` / `8.5.15` / `10.5.0` |
| Recharts / lucide-react | `^2.15.3` / `^0.511.0` | `2.15.4` / `0.511.0` |
| CVA / clsx / tailwind-merge | `^0.7.1` / `^2.1.1` / `^3.3.0` | `0.7.1` / `2.1.1` / `3.6.0` |
| tailwindcss-animate | `^1.0.7` | `1.0.7` |
| Nest common/core/platform-express | `^10.4.2` | `10.4.22` |
| Nest config / swagger | `^3.2.3` / `^7.4.2` | `3.3.0` / `7.4.2` |
| Prisma root / api CLI / client | `^5.22.0` / `^5.20.0` / `^5.20.0` | ทั้งหมด `5.22.0` |
| class-validator / transformer | `^0.14.1` / `^0.5.1` | `0.14.4` / `0.5.1` |
| Google auth library / argon2 | `^11.1.0` / `^0.45.1` | `11.1.0` / `0.45.1`; opaque sessions ไม่ใช่ JWT/password login flow |
| csv-parse / ExcelJS / yauzl / PDF.js | `^7.0.3` / `^4.4.0` / `^3.4.0` / `^6.3.289` | `7.0.3` / `4.4.0` / `3.4.0` / `6.3.289` |
| Express AI / CORS | `^4.21.0` / `^2.8.5` | `4.22.2` / `2.8.6` |
| API multer / RxJS / reflect-metadata | `^2.4.0` / `^7.8.1` / `^0.2.2` | `2.4.0` / `7.8.2` / `0.2.2` |
| Swagger UI Express | `^5.0.1` | `5.0.1` |
| dev runner | ts-node-dev `^2.0.0`, ts-node `^10.9.2` | `2.0.0`, `10.9.2`; dev uses transpile-only |
| database / infrastructure | Prisma PostgreSQL data source | Docker `postgres:16-alpine`, Node `22-alpine`; mutable tags ไม่มี image digest/patch pin |
| LINE / Gemini / OpenAI SDK | ไม่พบใน dependencies | LINE/Gemini ใช้ built-in fetch; OpenAI เป็น stub; MCP custom HTTP JSON |
| testing | Node built-ins | `node:test`, `assert`, HTTP fixtures, Chrome CDP/WebSocket; ไม่พบ Jest/Vitest/Playwright dependency ใน manifests |

Version evidence [E01]; auth implementation [E05–E06]; provider implementation [E21–E24]. ชื่อ model defaults เป็นค่าของ code (`gemini-3.1-flash-lite`, `gemini-embedding-2`) ไม่ใช่การยืนยันว่า provider มี/เปิด model เหล่านี้ใน runtime

## 5. Frontend Deep Analysis

### 5.1 Routing, authentication และ state

App Router ใช้ Server Components โดย default; form/dashboard interactive components ที่มี `"use client"` เป็น client islands ส่วน Server Component ที่ import เข้า client subtree อาจถูกรวม client bundle ตาม import graph จึงไม่ใช้แค่ไม่มี directive เป็นหลักฐานว่าทุก component SSR-only [E16–E20]

`getCurrentUser` อ่าน `chatto_session` จาก Next cookies แล้วส่ง Cookie ให้ API `/auth/profile`, no-store, 10s timeout; 401 = null, failure อื่น throw หน้า dashboard layout ต้องมี user และอย่างน้อยหนึ่ง membership แต่ **ไม่ได้บังคับ onboarding complete** ก่อนเปิด dashboard ทุกหน้า การตรวจสิทธิ์จริงยังเป็นของ backend [E16]

Browser `/api/auth/*`, `/api/merchants/*`, `/api/onboarding/*`, `/api/conversations/messages/latest` ถูก rewrite ไป API โดย `next.config.mjs:L8-L15` ไม่พบ Next route handler หรือ middleware authentication กลางใน tracked tree Merchant selector อยู่ URL query/path + membership ที่ API คืน ไม่เก็บ active merchant ใน session ไม่มี JWT/localStorage tenant authority [E16–E18]

Dashboard ใช้ React Context (`DashboardSession`, `MerchantContext`) และ TanStack Query; keys มี `userId,merchantId`, latest messages polling 5s, readiness 15s, `gcTime:0`, cleanup cancel/remove, logout suspend/clear cache; form อื่นใช้ useState/useRef, router refresh/navigation และ request sequence ป้องกัน stale response ไม่มี Redux/Zustand dependency [E17–E20]

### 5.2 Major page inventory

Path ในคอลัมน์แรก relative ต่อ `apps/web/`; API เป็น route ของ Nest ก่อน prefix `/api` จาก browser ทุก row ใช้หลักฐาน [E16–E20] และ source ที่ระบุ

| Page / source | Purpose และ interaction | API request → response / state | Auth / merchant scope / AI / status |
| --- | --- | --- | --- |
| `/` `app/page.tsx:L1-L9` | link เข้าสู่ระบบ | ไม่มี | public, static VERIFIED |
| `/login` `app/login/page.tsx:L18-L31,L126-L146` | Google/LINE form GET, แสดง error code | `/auth/google`, `/auth/line` → redirects/OAuth/session | public; ไม่เรียก AI; UI claims ด้านการขายไม่ใช่ commerce implementation |
| `/auth` `next.config.mjs:L5-L6` | legacy redirect | ไป `/login` | ไม่มี login page ของตน |
| `/merchants` `app/merchants/page.tsx:L7-L24` | เลือกร้าน; 0 ร้านไป onboarding, 1 ร้าน redirect พร้อม ID | GET `/merchants` → `{memberships:[{merchant,role}]}` | authenticated; API active membership; ไม่มี AI |
| `/merchants/new` `app/merchants/new/page.tsx:L6-L14`, form `L16-L44` | กรอก shopName สร้างร้านเพิ่มเติม | POST `/merchants` `{shopName}` → `{merchant}`; pending/ref/error | authenticated; backend สร้าง Owner membership; real persistence แต่ข้อมูลยังไม่ครบ readiness |
| `/merchants/[merchantId]` `app/merchants/[merchantId]/page.tsx:L6-L22` | ดูร้าน/role/owners และ links | GET `/merchants/:id` → `{merchant,role,owners}` | member เท่านั้น; UUID + concealed 404; persisted |
| `/onboarding` `app/onboarding/page.tsx:L9-L28` | six-step progress, select links, auto refresh | GET `/onboarding/status?merchantId?` → user/memberships/merchant/role/steps/progress/complete/capabilities | session; หลายร้านไม่ auto-select; completed redirect dashboard; no direct AI |
| `/onboarding/store` `app/onboarding/store/page.tsx:L10-L20`, form `L12-L123` | required store/contact fields, editable FAQ, skip, catalog upload | GET status + information; POST onboarding/store หรือ PATCH information; returns `{merchant,faqs,canEdit}` | active member read; Owner ACTIVE/TRIAL write; React state/revision/requestId; real |
| `/onboarding/store-information` `app/onboarding/store-information/page.tsx:L1-L5` | legacy alias | redirect store พร้อม merchant query | ไม่ใช่ separate data model |
| `/onboarding/line` dynamic `[step] L14-L30` + line form | save credentials, verify, copy URL, poll, disconnect | GET/PUT `/merchants/:id/line-channel`; POST `/:channelId/verify` หรือ `/disconnect`; safe metadata | earlier store gate, session/member; Owner writes; transient secrets ไม่ถูก hydrate กลับ; persisted + provider I/O เมื่อ opt-in |
| `/onboarding/context` dynamic `[step] L32-L35` + `ai-context-settings:L36-L95` | 4 sections: personality/capabilities/rules/fallback; save/back/skip | GET/PATCH `/merchants/:id/ai-settings`; normalized profile + `canEdit` | session/member, earlier store/LINE gates; Owner write; settings persist; ยังไม่ activate AI |
| `/onboarding/activation` dynamic `[step] L17-L39`, `activation-page:L34-L88` | review checks, checkbox, activate | GET activation/readiness; POST activation `{}` → `success,aiEnabled,activatedAt,alreadyEnabled?` | Owner, ACTIVE/TRIAL; checkbox เป็น client UX ไม่ถูกส่ง backend; real activation; ไม่มี provider-health probe |
| `/dashboard` `app/dashboard/page.tsx:L1-L5` → MerchantOwnerDashboard | selector, latest inbound messages, preview chat, graph/cards/status | GET latest + activation/readiness; query/context state | layout auth + memberships, selected tenant; live read + MOCK metrics/graph/orders/preview; ไม่เรียก AI โดยตรง |
| `/dashboard/settings` `app/dashboard/settings/page.tsx:L8-L28` | select store, show enabled, confirm pause, link activation | GET readiness, DELETE activation `{}` → activation result | member read/Owner write; real persisted toggle; no LINE disconnect |
| `/dashboard/products` `app/dashboard/products/page.tsx:L6-L28` | static rows, Add Product button ไม่มี handler | ไม่มี API/state persistence | layout auth; rows ไม่ใช่ selected tenant DB; SCAFFOLD/MOCK |
| `/dashboard/faq` `app/dashboard/faq/page.tsx:L6-L28` | static rows, Add Document ไม่มี handler | ไม่มี API | SCAFFOLD/MOCK; actual FAQ editing อยู่ onboarding/store |
| `/dashboard/conversations` `app/dashboard/conversations/page.tsx:L5-L27` | static monitor table | ไม่มี API | SCAFFOLD/MOCK; actual dashboard feed เป็นคนละ path |
| `/dashboard/handover` `app/dashboard/handover/page.tsx:L6-L23` | EmptyState/Create Test Ticket ไม่มี operation | ไม่มี API | SCAFFOLD; ไม่มี agent inbox/send integration |

Onboarding `[step]` รับเฉพาะ `line/context/activation`; ค่าอื่น notFound ค่า `preview` แม้ปรากฏใน searchParams type ไม่เปิด context bypass; activation page อนุญาต final review จาก current context step แม้ context ยังไม่ ready แต่ backend ไม่ให้ activate จนผ่าน checks จริง [E18]

Root layout กำหนดภาษาไทยและ Inter; onboarding layout ใช้ Noto Sans Thai/Montserrat; dashboard layout ใช้ Noto Sans Thai + providers/shell CSS Modules ของ login/onboarding/dashboard แยก responsibility; loading/error/not-found ของ onboarding เป็น presentation boundaries ไม่ใช่ข้อมูลจำลองแทน API (`apps/web/app/onboarding/{loading,error,not-found}.tsx`, tree ภาคผนวก A)

### 5.3 Component และ data-path inventory

| กลุ่ม / files | การใช้งานและสถานะ |
| --- | --- |
| `auth/logout-button.tsx:L10-L18` | POST logout, session cache clear ก่อนส่ง; failure resume พร้อม error |
| `onboarding/store-information-form.tsx:L33-L78` | validate required/FAQ, retry stable requestId, revision conflict บังคับ reload; Skip ยัง save required store และ FAQ คู่ที่ครบ |
| `onboarding/catalog-import.tsx:L15-L61` | fetch history, XMLHttpRequest upload progress, 1.5s job polling, confirm/cancel; save store ก่อน upload; static public templates ก่อนมี merchant |
| `onboarding/line-connection-form.tsx:L89-L139,L142-L203` | poll เฉพาะ waiting verification, focus/visibility refresh, generation counter, serialize mutations; blank saved secrets = omission; configure success ค่อยล้าง secrets แล้ว verify หากยังไม่ ready |
| `onboarding/ai-context-sections.tsx:L45-L169` | controlled form, eight switches, 20 rules สูงสุด, name/pronoun/tone/lang/length/emoji/fallback; UI fallback wording บางส่วนเกิน runtime ดูหัวข้อ 18 |
| `onboarding/activation-sections.tsx`, `lib/activation-view-model.ts` | format backend readiness/summary, ไม่สร้าง fake ready; `activation-page:L43-L57` gate + navigate เมื่อ confirmed POST success |
| `onboarding/onboarding-{shell,progress,branding}.tsx`, profile-avatar/status-refresh | profile/menu/progress/navigation/presentation; ไม่ใช่ auth authority |
| `dashboard/dashboard-shell.tsx:L21-L61`, `top-navbar.tsx`, `sidebar.tsx` | URL selection, accessible mobile drawer, scoped navigation, session UI; invalid selection ไม่เลือก tenant อื่นเงียบ ๆ |
| `dashboard/merchant-owner-dashboard.tsx:L18-L55`, `dashboard-overview.tsx` | live readiness/messages แต่ BusinessMetricStrip/HandoverQueue/messageTrend/orders เป็น mock ที่ติด label |
| `dashboard/conversation-workspace.tsx:L20-L65` | live แสดง message เดียวต่อ selected feed row ไม่ใช่ whole conversation; search local; preview ownership/favorite/draft เป็น useState; submit เพียงแสดง feedback; live composer disabled |
| `dashboard/system-status-grid.tsx:L6-L15`, merchant-ai-control | enabled status ไม่ใช่ test model; FAQ count/products count มาจาก readiness; pause real |
| `dashboard/LiveMessages{Feed,Empty,Error,Skeleton}.tsx` | reusable live read/status widgets; current dashboard entry ใช้ ConversationWorkspace + empty/error/skeleton ไม่ใช่ Feed เป็นหลัก |
| `dashboard/message-overview-chart.tsx`, recent-orders-card | Recharts/data props; current entry ส่ง mock data และ preview label |
| `ai-assistant-panel`, `ai-knowledge-card`, `ai-performance-card`, `channel-distribution-chart`, `customer-issues-card`, `footer-banner`, `stat-card`, `top-products-card`, `welcome-banner` | reusable/older presentation components; type/data จาก `lib/mock-data`; ไม่พบถูกประกอบเข้า current MerchantOwnerDashboard entry จึงไม่ถือว่ามี analytics/knowledge processing API จริง |
| `lib/dashboard.mock.ts`, `lib/mock-data.ts`, `data/mock-live-messages.ts` | fixtures/sample data แยกจาก live feed; ไม่มีสิทธิ์อ้างว่าเป็น customer/business records |
| `components/ui/*`, `lib/utils.ts` | local primitives/style merging, ไม่มี domain persistence |

หลักฐาน: imports/symbols ใน component files ข้างต้น, `merchant-owner-dashboard:L4-L16,L39-L54`, hooks/providers [E17,E20]. ไม่มี UI action สำหรับ product publish/variant editing/image upload หรือ operational admin handover ใน route graph นี้

## 6. Backend modules และ API inventory

### 6.1 Composition และ cross-cutting behavior

`main.ts:L11-L36` เปิด raw body, CORS เฉพาะ `webOrigin()` พร้อม credentials, global ValidationPipe (`whitelist:true,transform:true,forbidUnknownValues:false`), Swagger `/api/docs` ไม่มี global route prefix ไม่มี global auth guard/rate limiter/interceptor ที่ register ใน `AppModule`; auth ต้องอ่านเป็น endpoint รายตัว [E02]

| Module path ใต้ `apps/api/src` | Controllers / services / DTOs / guards | DB / dependencies / status |
| --- | --- | --- |
| `auth/` | AuthController, AuthSessionService, GoogleAuthService, LineAuthService; auth-http helpers; InternalServiceGuard แยกใช้ internal controller | User/AuthSession/OAuthAttempt, Google library/LINE fetch; VERIFIED |
| `health/` | HealthController/HealthService | static status/timestamp ไม่ query dependency |
| `prisma/` | global PrismaModule/PrismaService, runtime-role | connect + production DB-role validation; ไม่ใช่ tenant middleware |
| `security/` | CredentialEncryptionModule/CredentialCipherService | AES-GCM fields, env keyring; ไม่สร้าง route |
| `modules/merchants.module.ts` | MerchantsController/Service/CreateMerchantDto | membership, Owner role, create transaction; VERIFIED |
| `modules/onboarding/` | OnboardingController/Service/query DTO | derive progress; StoreInformationService creates; no progress table |
| `modules/store-information/` | controller/service + StoreInformation/Create/Update/Faq DTO | ownership policy/revision/FAQ persistence; auth manual per controller |
| `modules/catalog-imports/` | controller/service/parser/worker/types | multipart + private file + CatalogImport/Product; reuse ownership; no AI ingestion call on import |
| `modules/merchant-line/` | controller/service, MerchantLineGuard, ConfigureLine/LineRevision DTO, LineProviderAdapter | Channel/Platform, encrypted secrets/revision/claims; provider verification/reply opt-ins |
| `modules/line-webhooks/` | controller/service, runtime service/signature service; TypeScript event interfaces | channel proof/HMAC, events/customer/conversation/messages; AiIntegrationService; real source workflow |
| `modules/conversations.module.ts` + `conversations/` | placeholder module **และ** real ConversationsController/Service/LatestMessageDto | latest 20 scoped inbound text reads; resource CRUD ส่วนอื่น scaffold |
| `modules/ai-settings.module.ts` + `merchant-ai-settings/` | composition ของ real controller/service/guard/DTO/profile; AiPolicyResolver plain class | AiSetting/MerchantAiRule; Auth/StoreInformation; **ไม่มี generic `/ai-settings` controller ถูกสร้างที่นี่** |
| `modules/merchant-activation/` | controller/service/guard/empty-command DTO/shared readiness | AiSetting + transition AiActionLog; shared ownership, SQL locks |
| `modules/ai-integration/` | service/module/mapper/contracts, DTO ที่ไม่มี validation decorators | no public controller; InternalAiService context export → HTTP AI |
| `modules/internal-ai/` | InternalAiController/Service, VectorSync DTO, InternalServiceGuard | exports + managed vector sync, service-wide trust token; no user session |
| resource `*.module.ts` กลุ่ม 6.3 | generated PlaceholderResourceController/Service | ไม่มี Prisma/provider/DTO/guard/middleware/interceptor; SCAFFOLD |

module imports ของ AI: `AiIntegrationModule → InternalAiModule → AiSettingsModule → StoreInformationModule`; webhook inject runtime/AI/provider และ `AppModule` ลงทะเบียนทุกกลุ่ม [E02,E13–E15]. ไม่พบ backend queue, scheduler สำหรับ AI, separate worker service หรือ event bus; catalog ใช้ Worker Threads ใน API process

### 6.2 Functional endpoint inventory

Notation: `S` = verified active user session; `M` = active merchant membership; `O` = Owner role name และ ACTIVE/TRIAL merchant สำหรับ writes; `W` = exact configured Web Origin; `I` = internal bearer token; `L` = channel proof + raw HMAC + destination. ทุก row เป็น VERIFIED implementation เว้นระบุ PARTIAL/retired; AI column กล่าวถึงการเรียก engine จริง ไม่ใช่แค่ชื่อ endpoint

| Method / route | Auth / authorization / tenant | Request → response | Controller → service / persistence / AI |
| --- | --- | --- | --- |
| GET `/health` | public, no tenant | none → status/service/phase/timestamp | HealthController → HealthService; static, no DB/AI [E02] |
| GET `/auth/profile` | S; no tenant selection | cookie → `{user:{id,name,email,globalRole,status}}` | AuthController.profile → sessions.profile; reads hashed session/user [E05] |
| POST `/auth/logout` | W; revokes cookie if present | cookie → `{message:"Signed out"}` + clear cookie | sessions.revoke deleteMany; ไม่ต้อง profile สำเร็จก่อน revoke [E05] |
| GET `/auth/google` | public start | none → provider redirect + flow cookie | google.start stores attempt; external Google [E06] |
| GET `/auth/google/callback` | bound state/browser/nonce/PKCE | code/state/error → onboarding redirect + session หรือ login error | google.complete, setSession; User/attempt/session writes [E06] |
| GET `/auth/line` | public start | none → LINE auth redirect + flow cookie | line.start stores attempt [E06] |
| GET `/auth/line/callback` | bound OAuth identity | code/state/error → onboarding/session หรือ login error | line.complete; User/attempt/session writes [E06] |
| GET `/merchants` | S; filter by user + ACTIVE membership | none → `{memberships}` | MerchantsController.list → findForUser; DB read [E07] |
| POST `/merchants` | S,W | `{shopName}` → `{merchant}` | create → transaction merchant + Owner membership/role; no AI [E07] |
| GET `/merchants/:merchantId` | S,M; UUID | path → `{merchant,role,owners}` | findForMember; concealed 404 [E07] |
| GET `/onboarding/status` | S,M เมื่อระบุ ID; no silent choice หลายร้าน | optional merchantId UUID → `{user,memberships,merchant,role,steps,completedSteps,progress,complete,capabilities}` | OnboardingService.status → DB readiness reads; no provider/AI call [E08] |
| POST `/onboarding/store` | S,W; first-store policy | StoreInformation + requestId + optional faqs → `{merchant,faqs,canEdit}` | information.create atomic merchant/membership/FAQ; duplicate requestId retry [E09] |
| GET `/merchants/:merchantId/information` | S,M | path → `{merchant,faqs,canEdit}` | information.read RepeatableRead, active FAQ [E09] |
| PATCH `/merchants/:merchantId/information` | S,M,O,W | required store fields + revision + optional faqs → saved information | information.update atomic revision increment + FAQ archive/upsert; no embedding call [E09] |
| GET `/merchants/:merchantId/catalog-imports` | S,M | path → `{imports}` last 20 without preview | CatalogImportsController.list → service.list; no AI [E10] |
| GET `/merchants/:merchantId/catalog-imports/template/:format` | S,M | csv/xlsx → generated file | controller.template; no DB write, no AI [E10] |
| POST `/merchants/:merchantId/catalog-imports` | S,M,O,W ก่อน buffering | multipart file → HTTP 202 `{import}` | service.upload: file/hash/job then parser starts; persisted preview not products yet [E10] |
| GET `/merchants/:merchantId/catalog-imports/:importId` | S,M + both IDs scoped | path → `{import}` with preview | service.read; no AI [E10] |
| POST `/merchants/:merchantId/catalog-imports/:importId/confirm` | S,M,O,W | no domain body → `{import}` result/counts | service.confirm atomic DRAFT Product insert / scoped update; idempotent [E10] |
| POST `/merchants/:merchantId/catalog-imports/:importId/cancel` | S,M,O,W | no domain body → `{import}` | cancel state/terminate worker; imported job conflict [E10] |
| GET `/merchants/:merchantId/line-channel` | S,M | path → `{current,history}` safe metadata | MerchantLineService.read; no secret decrypt/provider call [E11] |
| PUT `/merchants/:merchantId/line-channel` | S,M,O,W | expectedRevision + optional externalChannelId/secret/accessToken; first save all → safe metadata | configure encrypted Channel write/no-op; ไม่ verify provider เอง [E11] |
| POST `/merchants/:merchantId/line-channel/:channelId/verify` | S,M,O,W + owned channel | `{expectedRevision}` → safe metadata | verify provider outside transaction, recheck inside; WEBHOOK_PENDING หรือ ERROR [E11] |
| POST `/merchants/:merchantId/line-channel/:channelId/disconnect` | S,M,O,W | `{expectedRevision}` → safe metadata | disconnect clears ciphertext/proofs/claim, local DB only ไม่ revoke token ที่ LINE [E11] |
| POST `/webhooks/line` | public retired route | old body → 503 | handleWebhook always throws; no default merchant fallback [E12] |
| POST `/webhooks/line/:channelId` | L; no browser session | raw signed LINE envelope → `{ok,receivedEvents,processedEvents,ignoredEvents,duplicateEvents}` | receive/ingest/respond; DB messages/events; AI call only enabled/unblocked/AI_ACTIVE [E12] |
| GET `/conversations/messages/latest` | S,M; required merchantId UUID | query → `LatestMessageDto[]` | service.findLatestMessages, max20; real DB read; no AI [E17] |
| GET `/merchants/:merchantId/ai-settings` | S,M | path, no query → normalized settings + canEdit | MerchantAiSettingsService.read; defaults without insert [E14] |
| PATCH `/merchants/:merchantId/ai-settings` | S,M,O,W, strict allowed keys | optional preference fields/nested eight booleans/rules → normalized saved + canEdit | upsert settings/rules transaction; ไม่เรียก model [E14] |
| GET `/merchants/:merchantId/activation/readiness` | S,M; no query | path → ActivationReadinessResponseDto | shared readiness DB checks; no AI/LINE call [E15] |
| POST `/merchants/:merchantId/activation` | S,M,O,W; empty JSON command | `{}` → success/enabled/activatedAt/alreadyEnabled? | activate + audit transaction; 409 MERCHANT_NOT_READY [E15] |
| DELETE `/merchants/:merchantId/activation` | S,M,O,W; empty command | `{}` → success/disabled/activatedAt/alreadyDisabled? | deactivate + audit; no external call [E15] |
| GET `/internal/ai/products/export` | I; service chooses merchant_id UUID | query → `{merchant_id,products}` active scoped nested variants/images | InternalAiService.exportProducts DB read [E13] |
| GET `/internal/ai/knowledge-base/export` | I; merchant_id UUID | query → `{merchant_id,knowledge_base}` | exportKnowledgeBase active DB docs [E13] |
| GET `/internal/ai/vector-documents/export` | I; merchant_id UUID | query → VectorDocumentForAi[] | exportVectorDocuments DB JSON fields [E13] |
| POST `/internal/ai/vector-documents/sync` | I; matching per-document merchant/source ownership | `{merchant_id,documents}` → `{merchant_id,upserted,deleted}` | managed sync transaction; AI→API persistence callback [E13] |
| GET `/internal/ai/merchant-settings/:merchantId` | I; UUID | path → MerchantSettingsForAi | exportMerchantSettings no write, no provider call [E13] |

Swagger UI `/api/docs` register โดย bootstrap; OpenAPI document route เป็น framework-generated ไม่ใช่ domain controller (`main.ts:L27-L34`) ไม่อ้างว่า inventory นี้มาจากการทดลอง server

### 6.3 Placeholder endpoint inventory และข้อยกเว้นสำคัญ

แต่ละ resource ด้านล่าง register **ห้า endpoints**: `GET /r`, `GET /r/:id`, `POST /r`, `PATCH /r/:id`, `DELETE /r/:id` รวม **22 × 5 = 110 placeholder endpoints** จาก 22 module instances; ไม่มี session guard, authorization หรือ tenant filter; body เป็น `Record<string,unknown>` ไม่ใช่ validated DTO; `:id` string ไม่มี UUID validation; ไม่มี DB, AI หรือ external dependency [E04]

| Resource `r` | Module path ใต้ `apps/api/src/modules/` | Responsibility ตามชื่อเท่านั้น |
| --- | --- | --- |
| users | users.module.ts | user CRUD scaffold |
| roles | roles.module.ts | role CRUD scaffold |
| permissions | permissions.module.ts | permission CRUD scaffold |
| merchant-users | merchant-users.module.ts | membership CRUD scaffold |
| platforms | platforms.module.ts | platform CRUD scaffold |
| channels | channels.module.ts | channel CRUD scaffold |
| line-webhook-events | line-webhook-events.module.ts | event CRUD scaffold |
| products | products.module.ts | catalog CRUD scaffold |
| product-variants | product-variants.module.ts | variant CRUD scaffold |
| product-images | product-images.module.ts | image CRUD scaffold |
| knowledge-base-documents | knowledge-base-documents.module.ts | document CRUD scaffold |
| vector-documents | vector-documents.module.ts | vector CRUD scaffold |
| customers | customers.module.ts | customer CRUD scaffold |
| conversations | conversations.module.ts:L10-L18 | generic conversation scaffold; latest-messages controller แยกจริง |
| messages | messages.module.ts | message CRUD scaffold |
| prompt-versions | prompt-versions.module.ts | prompt CRUD scaffold |
| ai-action-logs | ai-action-logs.module.ts | log CRUD scaffold |
| guardrail-events | guardrail-events.module.ts | guardrail CRUD scaffold |
| customer-memories | customer-memories.module.ts | memory CRUD scaffold |
| handover-tickets | handover-tickets.module.ts | ticket CRUD scaffold |
| handover-messages | handover-messages.module.ts | handover message scaffold |
| handover-assignments | handover-assignments.module.ts | assignment scaffold |

Exact behavior จาก `common/placeholders/placeholder-resource.factory.ts:L35-L81,L84-L122`:

| Method pattern | Request | Response | Persistence / mock |
| --- | --- | --- | --- |
| GET `/r` | none | `{resource,items:[],message}` | none / SCAFFOLD |
| GET `/r/:id` | id | `{resource,id,message}` | none |
| POST `/r` | arbitrary object | `{resource,payload,message}` | echo only |
| PATCH `/r/:id` | id/object | `{resource,id,payload,message}` | echo only |
| DELETE `/r/:id` | id | `{resource,id,message}` | ไม่มี delete จริง |

`SCAFFOLD_501_APPROVED_ROUTES` ใช้ opt-in ต่อ resource เพื่อ throw 501; default ยัง return placeholder success ชื่อ `ai-settings` ปรากฏใน scaffold policy set แต่ **ไม่มี placeholder module instance ของชื่อนี้** เพราะ `AiSettingsModule` ถูกแทนด้วย real merchant-scoped controller แล้ว จึงห้ามนับ `/ai-settings` เป็น registered endpoint จาก policy string อย่างเดียว (`ai-settings.module.ts:L1-L9`)

## 7. Database Architecture

### 7.1 Inventory, fields และ ownership

Prisma data source PostgreSQL, UUID primary keys ส่วนใหญ่ generate ด้วย Prisma `uuid()`; SQL migrations ใช้ UUID columns ไม่ใช่หลักฐานว่ามี DB default UUID ทุกคอลัมน์ Json map เป็น JSONB ใน SQL; DateTime เป็น timestamp; field names camelCase map เป็น snake_case table/columns `AiSetting` เป็นหนึ่งแถวต่อ merchant แม้ relation บน Merchant ประกาศเป็น array [E03]

**ภาคผนวก B แสดง schema เต็มพร้อมเลขบรรทัด** เพื่อให้ทุก field, type, nullability, default, PK/FK, relation, onDelete, index และ unique ตรวจได้โดยไม่เปิด repository ตารางนี้อธิบาย purpose/tenant/module ของทุก model เพิ่มเติม; fields ไม่ถูกตัดออกจากรายงานด้วยการสรุป

| กลุ่ม | Model / schema lines | Purpose / ownership / application modules |
| --- | --- | --- |
| Authentication/user | User L106-L126 | name/email/passwordHash/googleId/lineId/globalRole/status + timestamps; global identity; auth, membership, activation actor; email/googleId/lineId unique nullable |
| Authentication | AuthSession L128-L138 | tokenHash unique, userId FK Cascade, expiresAt; indexes user/expiry; opaque session ไม่ผูก merchant |
| Authentication | GoogleOAuthAttempt L140-L149 | stateHash PK, browserHash/verifier/nonce/expiry; index expiry; transient global OAuth state |
| Authentication | LineOAuthAttempt L151-L160 | structure เหมือน Google แต่แยก table/provider |
| Merchant | Merchant L162-L198 | shopName/slug/category/hours/description/phone/email/address/revision/onboardingRequestId/status; tenant root; slug/requestId unique |
| Catalog ingestion | CatalogImport L200-L227 | merchantId FK Cascade, upload/confirm actor IDs เป็น scalar ไม่มี User FK, file hash/size/key/status/preview/error/counts/expiry/timestamps; unique merchant+sha256, indexes status+expiry/merchant+createdAt |
| Roles | Role L229-L240 | global role name/description/status; name ไม่ unique ใน schema; runtime ใช้ string `Owner` |
| Permissions | Permission L242-L251 | global permission key unique/description |
| Roles | RolePermission L253-L264 | Role–Permission join, own UUID + unique pair; both FK Cascade; indexes both; ไม่มี generic management จริง |
| Membership | MerchantUser L266-L285 | merchantId/userId/roleId/customPermissions/status/timestamps; unique merchant+user, indexes FKs; merchant/user Cascade, role Restrict |
| Channels | Platform L287-L298 | global code unique/name/status; Channel platform FK Restrict |
| LINE | Channel L299-L330 | merchant/platform/name/external identity/encrypted tokens+secret/webhookUrl/flags/revision/proof timestamps/bot claim/status; tenant root binding; composite unique merchant+platform+externalId และ merchant+id |
| LINE | LineWebhookEvent L332-L348 | merchant/channel/scoped event ID globally unique/type/safe runtime envelope JSON/duplicate/processed/created; channel composite FK; indexes merchant/channel |
| Catalog | Product L350-L367 | merchantId/name/description/category/brand/status/timestamps; **ไม่มี direct price**; indexes merchant, unique merchant+id; import/AI export |
| Catalog | ProductVariant L369-L391 | merchant/product/name/SKU/color/size/nullable decimal price(12,2)/currency/nullable stock quantities/threshold/status/timestamps; composite tenant-product FK; SKU ไม่ unique |
| Catalog | ProductImage L393-L407 | merchant/product/url/alt/sortOrder/created; composite tenant-product FK; ไม่มี image binary |
| Knowledge | KnowledgeBaseDocument L409-L422 | merchant/type/title/content/status/timestamps; merchant FK Cascade/index; FAQ ใช้ type=faq ไม่ใช่ FAQ model แยก |
| Embeddings | VectorDocument L424-L442 | merchant/sourceType/sourceId/chunkText/Json? embedding/metadata/status/timestamps; indexes merchant/sourceId/sourceType; sourceId polymorphic **ไม่มี FK ไป source table** |
| Customers | Customer L444-L473 | merchant/channel/externalUserId/name/contact/avatar/blocked flags/timestamps; unique channel+external user, merchant+id; composite tenant-channel FK |
| Conversations | Conversation L475-L501 | merchant/customer/channel/status/ownerType/assignedStaffId/lastMessage/timestamps; composite tenant customer/channel; assignedStaffId เป็น scalar ไม่มี User FK |
| Messages | Message L503-L522 | merchant/conversation/senderType/senderId/type/content/metadata/externalMessageId/created; composite tenant-conversation FK; external ID แค่ index **ไม่ unique**; senderId ไม่มี FK |
| AI configuration | AiSetting L536-L573 | bot/language/tone/formality/threshold/maxProducts/memory/allowedTopics/forbiddenActions/storeRules + normalized preference/capability/fallback/activation fields; merchant unique; activation actor User FK SetNull |
| AI rules | MerchantAiRule L575-L587 | settingsId/text≤500/sortOrder/enabled/timestamps; settings Cascade; index settings+sortOrder; tenant inherited through AiSetting |
| AI prompt | PromptVersion L589-L601 | global name/version/content/status/timestamps; unique name+version; DB table ยังไม่ถูก PromptManager runtime อ่าน |
| AI logs | AiActionLog L603-L627 | merchant + optional conversation/customer/prompt, action/status/confidence decimal(5,4)/input/output/validation JSON/reason/time; merchant Cascade, optional refs SetNull; activation ใช้จริง, generation log table ไม่ถูกเขียนใน webhook |
| Guardrails | GuardrailEvent L629-L649 | merchant + optional conversation/customer/eventType/severity/customerMessage/blockedAction/reply/description/time; merchant Cascade, optional refs SetNull; runtime guardrail เป็น mock ไม่เขียน table นี้ |
| Customer memory | CustomerMemory L651-L672 | merchant/customer/type/key/value/confidence/sourceConversation/lastUsed/timestamps; customer Cascade/source conversation SetNull; customer+key เป็น index ไม่ unique; loader ไม่อ่านจริง |
| Handover | HandoverTicket L674-L701 | merchant/conversation/customer/reason/priority/status/summary/as signed membership/admin/timestamps; required refs Cascade, assignees SetNull; scaffold |
| Handover | HandoverMessage L703-L722 | merchant/ticket/senderType/optional sender user/customer/message/time; ticket Cascade, senders SetNull; scaffold |
| Handover | HandoverAssignment L724-L742 | merchant/ticket/optional agent/by/assignedAt/status; ticket Cascade, users SetNull; scaffold |

ทุก tenant-owned model ที่มี `merchant` relation delete Cascade; relation optional ที่ต่างจากหลักนี้ระบุในตาราง/schema ไม่มี Merchant ID บน MerchantAiRule โดยตรง และไม่มี merchant scope บน Role/Permission/PromptVersion/OAuthSession tables ซึ่งเป็น global models

### 7.2 Tenant integrity ที่ DB บังคับและที่ยังไม่บังคับ

`20261003030000_tenant_composite_relations/migration.sql:L6-L31` เพิ่ม composite unique targets และ FK 7 เส้น: customer→channel, conversation→customer/channel, message→conversation, variant/image→product, webhookEvent→channel เพื่อป้องกัน parent คนละ merchant; validate ก่อน drop FK เดิม เป็น atomic migration [E33]

ขอบเขตยังไม่ครอบคลุมทุก model: AiActionLog/GuardrailEvent optional conversation/customer, CustomerMemory customer/sourceConversation และ handover relations ยังคง FK single id จึงการมี merchant FK แยก **ไม่พิสูจน์ว่า related row เป็น merchant เดียวกัน**; sourceId ของ vectors ไม่มี polymorphic FK ต้อง validate ใน application; Conversation customerId/channelId ต่างคนแต่ tenant เดียวกันยังไม่ถูก composite constraint บังคับว่าลูกค้าอยู่ channel เดียวกับ conversation; runtime เพิ่ม query/relationship checks บางส่วน [E03,E12,E13]

ไม่พบ RLS enable/policy ใน migrations หรือ application source ที่ค้นหา Runtime role reject superuser/BYPASSRLS/CREATEDB/CREATEROLE เป็น privilege boundary ไม่ได้ทำให้ tenant query อัตโนมัติ; DB role ยังอ่านหลาย merchant ได้ตาม grants จึงต้องพึ่ง application membership/query filters [E34]

### 7.3 Migration inventory

| Migration directory ใต้ `apps/api/prisma/migrations/` | DDL และข้อสังเกต |
| --- | --- |
| `20260620085648_phase_2_foundation` | enums + 25 domain tables, indexes/FKs เดิม; embedding JSONB; ไม่มี order/payment/subscription table |
| `20260923000000_google_oauth` | nullable passwordHash, googleId unique, AuthSession/GoogleOAuthAttempt |
| `20260929000000_line_login` | nullable email, lineId unique, LineOAuthAttempt |
| `20261002000000_store_information_catalog_import` | Merchant information/revision/requestId, CatalogImport + status CHECK |
| `20261003010000_line_credential_states` | enum configured/credentials_verified/webhook_pending/error แยก migration ก่อนใช้งาน constraint |
| `20261003020000_line_credential_columns` | credentialRevision, verifiedAt, botUserId, claimedAt |
| `20261003030000_tenant_composite_relations` | seven tenant FK replacements + four composite unique targets; lock timeout5s/statement120s |
| `20261003040000_line_active_constraints` | canonical LINE platform, partial unique one-active-per-merchant/one-claim-per-OA/bot, identity/proof checks, immutable identity triggers; proof CHECK เป็น NOT VALID เพื่อคง legacy rows |
| `20261006000000_merchant_ai_context_settings` | AiResponseLength/AiFallbackBehavior enums, preference/capability columns, MerchantAiRule |
| `20261006010000_merchant_ai_activation` | enabled default false, activatedAt/actor FK SetNull, CHECK enabled ต้องมี timestamp |

`migration_lock.toml` ระบุ PostgreSQL; `preflight/phase-b.sql` เป็น inspection SQL สำหรับตรวจ legacy readiness/constraint preparation ไม่ได้รันงานนี้; `provisioning/api-runtime-grants.sql` เป็น maintenance grant script ไม่ใช่ migration อัตโนมัติ [E33,E34]. Applied migration state ใน database ใด ๆ **UNVERIFIED**

### 7.4 ER Diagram

```mermaid
erDiagram
  User ||--o{ AuthSession : has
  User ||--o{ MerchantUser : joins
  Merchant ||--o{ MerchantUser : members
  Role ||--o{ MerchantUser : grants_role
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : included
  Merchant ||--o{ CatalogImport : imports
  Merchant ||--o{ Channel : owns
  Platform ||--o{ Channel : type
  Channel ||--o{ LineWebhookEvent : receives
  Channel ||--o{ Customer : identifies
  Merchant ||--o{ Product : owns
  Product ||--o{ ProductVariant : variants
  Product ||--o{ ProductImage : images
  Merchant ||--o{ KnowledgeBaseDocument : knowledge
  Merchant ||--o{ VectorDocument : chunks
  Customer ||--o{ Conversation : chats
  Channel ||--o{ Conversation : carries
  Conversation ||--o{ Message : messages
  Merchant ||--o| AiSetting : configures
  AiSetting ||--o{ MerchantAiRule : rules
  User o|--o{ AiSetting : activation_actor
  Merchant ||--o{ AiActionLog : actions
  Conversation o|--o{ AiActionLog : context
  Customer o|--o{ AiActionLog : context
  PromptVersion o|--o{ AiActionLog : prompt
  Merchant ||--o{ GuardrailEvent : guardrails
  Conversation o|--o{ GuardrailEvent : context
  Customer o|--o{ GuardrailEvent : context
  Merchant ||--o{ CustomerMemory : owns
  Customer ||--o{ CustomerMemory : memory
  Conversation o|--o{ CustomerMemory : source
  Merchant ||--o{ HandoverTicket : tickets
  Conversation ||--o{ HandoverTicket : escalations
  Customer ||--o{ HandoverTicket : requester
  MerchantUser o|--o{ HandoverTicket : assigned_member
  User o|--o{ HandoverTicket : assigned_admin
  HandoverTicket ||--o{ HandoverMessage : messages
  User o|--o{ HandoverMessage : sender
  Customer o|--o{ HandoverMessage : sender
  HandoverTicket ||--o{ HandoverAssignment : history
  User o|--o{ HandoverAssignment : agent_and_assigner
  Merchant ||--o{ Message : tenant
  Merchant ||--o{ Conversation : tenant
  Merchant ||--o{ Customer : tenant
  Merchant ||--o{ ProductVariant : tenant
  Merchant ||--o{ ProductImage : tenant
  Merchant ||--o{ LineWebhookEvent : tenant
  Merchant ||--o{ HandoverMessage : tenant
  Merchant ||--o{ HandoverAssignment : tenant
  GoogleOAuthAttempt {
    string stateHash PK
  }
  LineOAuthAttempt {
    string stateHash PK
  }
```

Diagram ยุบ agent/assigner สอง optional FKs เป็นเส้นเดียวที่ติด label; exact constraints/types อยู่ภาคผนวก B ไม่วาด FK ที่ไม่มีจริง เช่น VectorDocument.sourceId → document หรือ Message.senderId → User

### 7.5 AI fields และ embedding representation

models ที่สัมพันธ์กับ pipeline จริงคือ Merchant (name), AiSetting/MerchantAiRule (profile), active Product/Variant/Image, KnowledgeBaseDocument, VectorDocument, Conversation/Message history; Channel/Customer เป็น routing identity; AiActionLog ใช้ activation auditing ส่วน PromptVersion/CustomerMemory/GuardrailEvent/handover models มีใน schema แต่ไม่ถูก engine runtime ใช้ตามชื่อ [E12–E15,E21,E25–E29]

ไม่มี Gemini-specific column ใน Prisma schema; `embedding` เป็น Json? และ metadata Json? provider-independent ในรูปแบบ แต่ **ความหมายของ vector เกี่ยวกับ Gemini model/dimensions/task preprocessing** ที่เขียนใน metadata (`embedding_model`, `embedding_dimensions`, `embedded_at`, `content_hash`, `managed_by`) การเปลี่ยน engine อาจทำให้ reuse/comparison ไม่เข้ากันแม้ไม่เปลี่ยน column [E03,E24,E26]

Default dimensions 768; env อนุญาต integer128–3072; request ขอ outputDimensionality, normalization ตรวจ magnitude ไม่เป็นศูนย์/finite; reuse ตรวจ length/model/dim metadata; query generation gate ตรวจ length; cosine เปรียบเทียบ length เท่ากัน **DB/VectorSync DTO ไม่บังคับ dimension**, embedding response ไม่ตรวจ exact requested dimension ก่อน return, RAG ไม่ตรวจ model metadata เอง จึงไม่ใช่ end-to-end schema-enforced dimensional in variant [E24–E26,E13]

## 8. Authentication และ Multi-tenant boundaries

### 8.1 OAuth → session → logout

Google start สร้าง state/browser token/verifier/nonce แบบ random32 bytes, เก็บ hash state/browser พร้อม verifier/nonce/expiry10min, PKCE S256 และ scope openid/email/profile; callback ต้อง match state+browser+expiry และ consume attempt ด้วย deleteMany count=1 ก่อน token exchange ตรวจ id_token audience, email verified, nonce; user เดิมต้อง ACTIVE; email ที่มีบัญชีแต่ไม่ผูก Google จะ conflict ไม่ auto-link ข้าม identity (`google-auth.service.ts:L30-L98`) [E06]

LINE Login มี flow table/cookie/PKCE/nonce แยก แลก token/verify ผ่าน LINE OAuth v2.1, 10s fetch timeout, reject redirects; ตรวจ issuer/audience/nonce/sub/expiry/iat จาก verify result, upsert-equivalent handling ด้วย unique lineId และ P2002 recovery; ไม่ขอ email scope ไม่ผูก OA credentials (`line-auth.service.ts:L28-L116`) [E06]

callback ทั้งสอง create session แล้ว redirect `/onboarding`; session token random32 bytes base64url43 chars, DB เก็บ SHA256 hex64, expiry7days, create ลบ expired และ previous token ใน transaction; validation ตรวจ user ACTIVE + expiresAt; logout delete tokenHash และ clear cookie exact Origin (`auth-session.service.ts:L19-L49`, `auth.controller.ts:L97-L100`) [E05]

Cookie httpOnly, sameSite=lax, path=/, secure ตาม HTTPS ของ WEB_URL; WEB_URL บังคับ origin shape/HTTPS ยกเว้น loopback และ production ต้องกำหนด ไม่พบ password login/register endpoint, JWT strategy หรือ refresh-token session flow แม้มี passwordHash/JWT_SECRET/argon2 ใน schema/config/dependency [E05,E06,E01]

### 8.2 Merchant authority

สำหรับ browser request authoritative chain คือ **session→User.id→ACTIVE MerchantUser ที่ merchantId ตรง candidate path/query→role.name/merchant.status checks** merchantId จาก client เป็น selector ไม่ใช่หลักฐานสิทธิ์ ไม่มี active merchant column/cookie ใน AuthSession; query/path ข้าม tenant ถูก reject ด้วย 404 ใน business read policy [E07,E09,E14,E15]

สำหรับ LINE คือ **backend Channel UUID→canonical active LINE Platform→Channel.merchantId/proofs→decrypt secret ด้วย tenant/channel AAD→HMAC rawBody→destination===botUserId→revision fences** ไม่ใช้ payload merchant_id, global secret/default merchant หรือ header X-Merchant-Id เป็น authority [E11,E12]

สำหรับ internal AI API คือ **shared service bearer credential** ที่มีสิทธิ์หลาย merchant; UUID/query filters/source ownership validation ช่วย scope แต่ token ไม่ได้ bound tenant ใดโดย cryptography Header X-Merchant-Id ที่ API ส่งไป AI เป็น metadata และไม่มี equality validation กับ body ที่ AI auth layer ดังนั้น trust boundary คือ service holder ทั้งระบบ ไม่ใช่ per-merchant authorization [E13,E30]

### 8.3 Authorization limitations

Role/Permission/RolePermission/customPermissions มี schema แต่ business writes เช็ค `role.name === "Owner"` เป็นหลัก ไม่พบ permission engine หรือ admin bypass ที่อ่าน RolePermission/customPermissions; role.name ไม่ unique และ role.status ไม่ได้ถูกทุก check ใช้; active membership ต่างจาก role-level status [E07,E09,E14]

read policy มักอนุญาต member active อ่านร้านแม้ merchant suspended/in active; write policy ต้อง ACTIVE/TRIAL บาง paths re-authorize ใน transaction แต่ไม่ใช่ทุก read atomic กับ revocation: latest-messages authorize แล้ว query แยก; LINE guard และ service authorize ทั้งสองชั้น; activation write lock active User ด้วย ส่วน StoreInformation.authorize เช็ค membership/store/role แต่ไม่ได้ query active User ซ้ำใน transaction หลัง session check จึงไม่อ้างว่าทุก concurrent revocation race ถูกปิดทั้งหมด [E09,E11,E15,E17]

Generic placeholder controllers ไม่มี auth แม้ระบบมี session infrastructure อยู่ จึงห้ามถือทุก endpoint protected โดยอัตโนมัติ; ปัจจุบันยังไม่มี DB operations ที่จะรั่วจาก controllers เหล่านี้แต่เป็น public misleading success/echo surface [E04]

## 9. Merchant onboarding lifecycle

ขั้นตอนถูก derive จาก persisted state ทุกครั้ง ไม่มี onboarding table และไม่มี progress ที่ browser POST เพื่อข้าม backend: `account, session, store, line, context, activation`; สองขั้นแรก true หลังเรียก authenticated status สำเร็จ ต่อจากนั้น prerequisites ต่อเนื่อง จึงผู้ใช้ใหม่ 33%, 50%, 67%, 83%, 100% ตามข้อมูลที่ครบ (`onboarding-status.ts:L12-L24`) [E08]

| Step | Frontend / backend | Business logic / persistence / validation | Failure / AI relationship |
| --- | --- | --- | --- |
| 1 Account | login OAuth → callbacks | verified external identity→User; state/PKCE/nonce | callback failure→login error; ไม่เกี่ยว engine |
| 2 Session | callback→onboarding/status | AuthSession active/expiry; server verifies | 401 login; API unavailable error; no mock session |
| 3 Store | onboarding/store → POST onboarding/store / PATCH information | required name/category/hours; owner; optional contacts; optional ≤50 FAQ; atomic requestId retry/revision; advisory locks | 409 stale/another store, bad FAQ ownership rollback; actual FAQ KB docs; catalog optional |
| 3 Catalog option | CatalogImport upload→poll→confirm/cancel | 5MB CSV/XLSX/PDF structured parser, preview job; confirm DRAFT products | no valid rows/expired/error no import; ไม่มี automatic activate product หรือ embedding ingest |
| 4 LINE | onboarding/line → GET/PUT channel, verify, signed webhook | numeric external ID, secret32hex/token printable16–4096, expectedRevision; encrypted save→provider verify→WEBHOOK_PENDING→signed destination probe→CONNECTED | missing keyring/disabled verify=503; bad credentials=400+ERROR; stale/conflict409; copy URL ไม่ทำให้ connected |
| 5 Context | onboarding/context → settings GET/PATCH | backend defaults read-only if no row; explicit save upsert, rules owned/stable ID; validated tone/lang/fallback/booleans | settings missing row ไม่ผ่าน readiness แม้ UI มี defaults; save error retains input; no model call |
| 6 Activation | activation review → POST activation `{}` | recompute store+LINE+knowledge+context; aiEnabled/epoch/actor + audit atomic | 409 readiness, audit/DB failure safe503; successful flag ไม่พิสูจน์ model health |
| Pause / resume | dashboard/settings DELETE activation; resume ผ่าน review | pause enabled=false, keeps activation timestamp/profile/LINE; resume monotonic new epoch | in-flight response old epoch suppressed; ไม่ replay consumed events |

Store create transaction advisory lock user, requestId unique retry แล้ว authorize owner อีกครั้ง; first onboarding store ไม่สร้างซ้ำถ้ามี ACTIVE membership; separate `/merchants` POST ยังสร้างเพิ่มเติมได้ Store update increments informationRevision เฉพาะ revision match; FAQ omission preserves, `[]` archives active FAQ ของ merchant, existing FAQ IDs ต้องเป็น type faq ของร้านเดียวกัน [E07,E09]

**Activation conditions ทั้งหมด:** merchant ACTIVE/TRIAL, active Owner user exists, valid bounded required store fields, exactly one eligible canonical LINE mapping with CONNECTED/isConnected/positive revision/external numeric ID/ciphertext/credentialsVerifiedAt/webhookVerifiedAt/lineClaimedAt/valid bot ID, persisted AiSetting with nonblank botName≤80, language th/en, valid normalized tone/fallback. Knowledge readiness = store readiness; **สินค้า/FAQ เป็น optional และ counts informative** ไม่มี requirement ว่ามี vectors/embeddings หรือ Gemini key หรือ AI health หรือ LINE_REPLY_ENABLED (`activation-readiness.ts:L11-L45`) [E15]

**ช่องว่าง VERIFIED:** store readiness เรียกข้อมูลร้านเป็น minimum knowledge แต่ `InternalAiService.exportMerchantSettings:L363-L377` ส่ง store_name และ profile ไม่ส่ง hours/category/description/contact/address และ `exportKnowledgeBase:L137-L161` อ่านเฉพาะ KnowledgeBaseDocument; save store ไม่สร้าง store_info document อัตโนมัติ ดังนั้นการ activate ด้วย store info อย่างเดียวไม่ได้ทำให้ engine รับรายละเอียดร้านทั้งหมดผ่าน request [E09,E13,E15]

## 10. LINE OA message lifecycle

### 10.1 Credentials, claims และ verification

configure ถือ merchant-line advisory lock, membership/role/store rows, OA identity lock และ expectedRevision; initial/in active reconnect ต้อง supplied secret+token ครบ, active channel ห้ามเปลี่ยน external ID ก่อน disconnect; supplied credential เท่าเดิมหรือ omitted fields เป็น no-op คง ciphertext/proofs/revision; rotation จริง reset proofs, increment revision, คง claimed ownership จน disconnect [E11]

AES-256-GCM ใช้ random nonce12 bytes/tag16; envelope มี version+keyId; AAD bind merchantId/channelId/field/keyId จึง ciphertext transplant ข้าม tenant/channel/secret-token field decrypt ไม่ได้ Keyring base64 keys32bytes active ID และ rotation helper; plaintext ไม่คืน UI [E31]

Provider verification opt-in `LINE_CREDENTIAL_VERIFICATION_ENABLED=true`: POST token verify `/v2/oauth/verify` ตรวจ client_id/expiry, POST `/oauth2/v3/token` พิสูจน์ secret ด้วย ephemeral token แล้วทิ้ง, GET bot/info ด้วย stored token ตรวจ bot U+32hex; timeout7s ต่อ call, cap body16KiB, no redirects, sanitize errors; completion recheck owner+revision/claim ก่อน persist WEBHOOK_PENDING [E11,E32]

### 10.2 Intake → AI → reply

```mermaid
sequenceDiagram
  participant L as LINE
  participant C as LineWebhooksController
  participant R as LineChannelRuntimeService
  participant D as PostgreSQL
  participant B as AiIntegrationService
  participant A as AI /mcp/chat
  participant G as Gemini APIs (optional)
  L->>C: POST /webhooks/line/{channelUUID}, raw bytes + x-line-signature
  C->>R: authenticate UUID / stored channel proof
  R->>D: channel + merchant + canonical platform + claim
  R->>R: decrypt bound secret / verify HMAC
  R->>R: match signed destination bot ID
  R->>D: accept probe; WEBHOOK_PENDING -> CONNECTED
  C->>D: locked ingest event/customer/conversation/inbound message
  alt duplicate / non-user-text / blocked / human / AI disabled
    D-->>C: duplicate or ignored; no AI/reply
  else eligible AI_ACTIVE + current activation epoch
    C->>D: recheck ownership/revision/epoch; phase ai_started
    C->>B: buildAiChatRequest(scoped IDs + inbound text)
    B->>D: settings/policy + permitted products/KB/vectors/history
    B->>A: Bearer + POST /mcp/chat + absolute deadline/context
    A->>G: optional embeddings and/or generation
    A->>B: optional internal vector sync callback via API
    B->>D: callback validates sources, persists managed vectors
    A-->>B: reply + identities + handover signal + diagnostics
    B-->>C: validated identity response
    C->>D: recheck epoch/revision; persist AI message reserved
    C->>D: commit reply_reserved before outbound request
    C->>R: final locked recheck
    R->>L: Reply API with resolved channel token + replyToken
    L-->>R: delivered / rejected / unknown
    R->>D: delivery metadata, event processedAt, lastMessageAt
  end
  C-->>L: HTTP 200 counters (or sanitized intake error)
```

Vector callback diagram ใช้ B เป็นตัวแทน API internal controller/service ไม่ใช่ outbound `chat()` ที่รับ HTTP callback เอง; actual callback route ดูหัวข้อ 12/14

`receiveVerified` รับ max100 events, timestamp finite/provider event ID bounded; raw JSON parsed **หลัง HMAC**; signed `events:[]` probe ทำให้ webhook connected เมื่อ destination ตรงและ proofs พร้อม text processing รองรับเฉพาะ source.type=user, message.type=text, non-standby, text≤10000, replyToken/user/message IDs bounded; group/room/media/follow ไม่เข้าสู่ text pipeline [E12]

Event dedupe: `scopedLineEventId` hash channel UUID + provider webhookEventId หรือ fallback event identity ลง global unique column; DB locked processing ตรวจ previous event และ mark duplicate; external message duplicate ตรวจ merchant/channel/customer-message context เพิ่ม เพราะ externalMessageId column ไม่ unique; inbound storage มี sourceWebhookEventId ไม่ persist reply token/raw full signed body ใน current path (`line-webhooks.service.ts:L21-L25,L87-L136`) [E12]

Customer lookup unique channelId+externalUserId; create ถ้ายังไม่มี; conversation reuse สถานะ AI_ACTIVE/HANDOVER_REQUESTED/HUMAN_ACTIVE ของ customer/channel/merchant หรือสร้าง AI_ACTIVE; persist inbound ก่อน blocked/human/disabled checks ดังนั้น pause ไม่หยุดเก็บ inbound;ไม่มี LINE profile fetch จึงชื่อใหม่อาจ fallback external user ID ใน dashboard [E12,E17]

**จุดที่เรียก engine:** `LineWebhooksService.respond:L210-L212` → `AiIntegrationService.chat` → HTTP `/mcp/chat:L36-L46` หลังบันทึก phase ai_started; current message excluded จาก last12 history เพื่อไม่ซ้ำ, merchant settings อ่านใหม่ทุก reply [E12,E13,E14]

Response identity ต้อง request/merchant/conversation match และ nonblank reply; reserve AI Message content≤5000 + safe generation metadata ใน JSON ก่อนส่ง LINE; final locked recheck credentialRevision/epoch/status/blocked customer/conversation; send ใช้ current bound token ไม่ใช้ global env token [E12]

Live reply opt-in `LINE_REPLY_ENABLED=true`, POST `/v2/bot/message/reply`, fixed timeout5000ms, body text truncated5000; 2xx delivered, HTTP<500 ที่ไม่สำเร็จ rejected, 5xx/network unknown; 401 clears verification and increments credential revision, retains claim; event outcomes persisted No retries เพื่อหลีกเลี่ยง duplicated reply; crash ระหว่าง reservation/provider/commit อาจเหลือ uncertain record ที่ต้อง reconcile; ไม่มี outbox/queue reconciliation worker [E12,E32]

AI failure ถูก catch และ mark failed_or_stale ถ้ายัง ai_started; reserved reply ไม่ auto repeat; processedEvents counter หมายถึง eligible ingest ไม่ได้ยืนยัน delivered reply; duplicate redelivery จะไม่ regenerate แม้รอบก่อน AI ล้มเหลว [E12]

Human behavior เป็น **PARTIAL**: conversation ที่ human/handover แล้ว suppress AI จริง แต่ response.handover_required/sources/actions ไม่ถูก apply เพื่อเปลี่ยนสถานะหรือสร้าง ticket; ไม่มี operational agent routing; pause ขณะ provider call เริ่มไปแล้วรอ lock จน call จบและไม่สามารถ recall reply ได้ [E12,E15,E28]

LINE intake/HMAC/customer/conversation/persistence/adapter เป็น provider-independent; request enrichment/response shape/diagnostic provider allowlist ผูกกับ legacy engine contract; LINE credential crypto ไม่ผูกกับ Gemini

## 11. Product catalog, FAQ และ knowledge ingestion

### 11.1 Merchant input → persisted catalog

Catalog import เป็น parser ธรรมดา ไม่ใช่ AI extraction: field ที่รองรับจริงคือ **name, description, category, brand** พร้อมชื่อ header ไทยบางชุด; price/stock/variant/image columns ถูก ignore พร้อม warning ไม่สร้าง commerce operations (`catalog-parser.ts:L8-L40`) [E10]

CSV รองรับ UTF-8/BOM/quotes ผ่าน csv-parse, จำกัด record/rows/columns; XLSX ตรวจ ZIP metadata ก่อน ExcelJS: max300 entries, total expansion32MiB, entry8MiB, ratio limit, reject encrypted/macros/embeddings/ActiveX/external links/path traversal/DTD/entities; ต้องมี visible nonempty worksheet เดียว, reject formula/hyperlink/error cells PDF ใช้ PDF.js text extraction, max20 pages/100000 characters/10000 text items ต่อ page, reject encryption/JS/attachments; รับเฉพาะ explicit pipe-delimited table ที่มี recognized name header ไม่มี OCR/scan inference/freeform document-to-products [E10]

API ตรวจ session/Owner/origin ก่อน multipart buffering, file count1/5MB/upload30s, per-process capacity uploads+workers max2; Worker thread memory128MiB old/16MiB young/stack4MiB, parser15s และ sanitized env ไม่มี DB/OAuth/service secrets; private file name UUID.upload, permissions directory0700/file0600 ตาม filesystem semantics, original removed หลัง parse มี cleanup timer60s และ interrupted PARSING jobs→FAILED (`catalog-imports.service.ts:L35-L72,L109-L155`) [E10]

Job unique merchant+sha256 ทำ upload idempotency; preview24h; normalize name NFKC/trim/whitespace/lowercase; duplicate names ในไฟล์ errors, multiple existing matches conflict; confirm transactional/re-authorize/recheck sources, rows ที่ invalid skip, updated omitted columns preserve แต่ present blank clears, new products **DRAFT**; status flow PARSING→PREVIEW→IMPORTED/CANCELLED/FAILED; no automatic publish API ต่อท้าย (`catalog-imports.service.ts:L84-L108,L168-L203`) [E10]

**ผลที่สำคัญ:** Product import สำเร็จไม่ได้แปลว่า AI เห็นสินค้า เพราะ exportProducts กรอง ACTIVE เท่านั้น และหน้า products เป็น mock ไม่มี publish operation จริงที่ผูก UI; การมี active products จากข้อมูลเดิมหรือ maintenance ไม่พิสูจน์ว่าผู้ใช้ publish ผ่าน platform ได้ [E10,E13,E19]

### 11.2 Persisted knowledge → AI consumption

FAQ ที่ save เป็น KnowledgeBaseDocument `type:"faq",title=question,content=answer,status:ACTIVE`; removed FAQs archive ไม่ลบ; generic knowledge document CRUD ยัง scaffold ไม่พบ generic PDF→KB ingestion endpoint FAQ save/import **ไม่เรียก embeddings** จึง index ไม่ถูก update ทันทีจาก write path [E09,E10,E04]

At chat time API export active products with active variants/images และ active knowledge docs ของ merchant, active stored vectors, last12 messages; product price คำนวณ min non-null active-variant prices, currency จาก variant แรก/default THB, images ordered sortOrder; stock_known=false ถ้า stockOnHand หรือ stockReserved เป็น null แม้ numeric legacy fields serialize เป็น 0; available_qty=max(stock-reserved,0) เป็น read calculation ไม่ใช่ inventory reservation [E13]

AI สร้าง product text `Product:/Description:/Category:/Brand:/Price:/Variant:/Available quantity:` หรือ unknown-stock text และ KB text `title: content` → normalize/chunk → stable UUID + hash → Gemini embeddings หาก configured/budget พอ → authenticated vector sync กลับ API → rank current merchant documents in memory ไม่ query vector extension/pgvector [E21,E24–E26]

Chunk target1200 characters, overlap160 capped หนึ่งในสามของ target; sentence/paragraph split และ whitespace split สำหรับ long units; overlap เพิ่มหลัง base chunk จึง final length อาจมากกว่า 1200 (target ไม่ใช่ hard limit final chunk); deterministic ID จาก merchant/sourceType/sourceId/chunk index และ content_hash SHA256 แยก ทำให้ edited chunk ID เดิมแต่ hash เปลี่ยน re-embed (`document-chunker.ts:L13-L91,L95-L175`) [E26]

Live/stored merge reuse เฉพาะ merchant/source identity/status/content hash ตรงแล้วนำ embedding+model/dim metadata มา; managed stored chunks ที่ไม่อยู่ live set ไม่ถูกแทรกกลับ retrieval ส่วน unmanaged stored docs ยังคง eligible ได้; sync ลบ stale managed IDs เฉพาะ source groups ที่ส่งมา ไม่ sweep ทุก archived/deleted source และไม่ sync เมื่อไม่มี managed vectors จึง DB อาจยังมี stale rows แม้ current live retrieval ไม่ใช้ managed rows เหล่านั้น (`index.ts:L259-L324`, internal sync `L268-L298`) [E21,E13]

Knowledge ownership อยู่ merchantId ทุก export/chunk/retrieval; vectors source ownership validate ใน API ก่อน write แต่ exported unmanaged vector source ไม่ revalidate กับ current original source ทุกครั้ง จึงไม่อ้างว่า status/merchant filter เท่ากับ freshness ของทุก vector [E13,E25]

Gemini-specific coupling อยู่ EmbeddingsService/task text/model metadata/API request ไม่อยู่ FAQ/Product schema; generation provider=mock/openai ยัง instantiate embedding service ที่ใช้ GEMINI_API_KEY หากมี key+eligible context จะพยายาม external embeddings ได้ ไม่มี separate embedding-provider selector [E21,E23,E24]

## 12. Merchant AI Settings mapping

Endpoint หลัก: GET/PATCH `/merchants/:merchantId/ai-settings`; DTO `UpdateMerchantAiSettingsDto`, nested `AiCapabilitiesDto/MerchantAiRuleDto`; guard rejects unknown query/top-level/nested tenant/actor keys **ก่อน** global whitelist ลบทิ้ง; partial PATCH อนุญาต แต่ถ้าส่ง capabilities ต้องครบ 8 boolean; settings/rules commit พร้อมกันและ foreign/duplicate rule UUID ถูก reject [E14]

| Setting ที่มีจริง | Frontend control / DTO field | DB field | Validation / consumption / enforcement |
| --- | --- | --- | --- |
| assistant name | personality text / assistantName | AiSetting.botName | trim nonblank≤80 safe text; prompt + Gemini input + mock bot prefix; generated adoption เป็น prompt-guided |
| pronoun | dropdown / pronoun | AiSetting.pronoun | string≤80 (API ไม่จำกัดเป็น dropdown values); prompt-guided; mock Thai templates ยังใช้ครับ/ผมบางกรณี |
| tone | friendly/polite/professional/concise radios / tone | AiSetting.tone nullable String | IsIn4values, legacy invalid/null normalize friendly; prompt-guided ไม่ formal output check |
| language | th/en select / language | AiSetting.language | IsIn2; API overrides ai_options language, profile controls generation/fallback; ไม่ validate generated language |
| emoji | switch / useEmoji | AiSetting.useEmoji | boolean; prompt + deterministic pictographic removal เมื่อ false |
| response length | short/medium/detailed radios / responseLength | AiResponseLength enum | exact enum; system instruction 1–2/3–5/support detail; ไม่ตัด sentence count ตาม setting; LINE hard cap5000 แยก |
| recommend products | capability switch / capabilities.recommendProducts | AiSetting.recommendProducts | boolean; matching keyword denial + history suppression + prompt; ไม่มี recommendation engine ใหม่ |
| check stock | capability switch / capabilities.checkStock | AiSetting.checkStock | boolean; off withholding unstructured product/knowledge/vector/history + regex denial; ไม่ query inventory system |
| compare products | capability switch / capabilities.compareProducts | AiSetting.compareProducts | boolean; regex denied request + history suppression/prompt; no comparison tool |
| FAQ answers | capability switch / capabilities.answerFaq | AiSetting.answerFaq | boolean; off blocks KB/stored vectors/history; capability not applied as a complete semantic output firewall |
| prices | capability switch / capabilities.showPrices | AiSetting.showPrices | boolean; off broad context withholding + price keyword denial; no price edit API |
| remember interest | capability switch / capabilities.rememberCustomerInterest | AiSetting.memoryEnabled nullable | boolean, null default true; skips memory loader when false; loader=[] เสมอ ไม่มี read/write CustomerMemory จริง |
| promotions | capability switch / capabilities.showPromotions | AiSetting.showPromotions | boolean; off broad context withholding + keyword denial; ไม่มี Promotion model/engine |
| related products | capability switch / capabilities.recommendRelatedProducts | AiSetting.recommendRelatedProducts | boolean; regex/history/prompt; no related-product tool |
| custom rules | add/delete text rows / rules[{id?,text}] | MerchantAiRule.text/sortOrder/isEnabled, AiSetting.rulesConfigured | max20 rows/text≤500 trim nonblank; stable UUID owned; order server-generated; sent as untrusted JSON in Gemini user input; not permission authority |
| fallback policy | three radios / fallbackBehavior | AiFallbackBehavior enum | notify_and_handoff / handoff_immediately / general_knowledge; deterministic context/policy gate; returns handover signal, ไม่มี actual routing |
| activation/pause | activation checkbox/button, dashboard pause / **separate empty ActivationCommandDto** | aiEnabled/aiActivatedAt/aiActivatedByUserId | server checks/Owner/transaction audit; runtime epoch rechecks; ไม่รับผ่าน settings PATCH |
| legacy store rules | ไม่มี separate modern control | AiSetting.storeRules Json? | normalized into rules only จน rulesConfigured; modern save ไม่ลบ legacy JSON; consumed as preferences |
| formality | ไม่มี current control/DTO | AiSetting.formality | อยู่ schema แต่ normalized ai_profile ไม่ export/consume; stored-only legacy |
| handover threshold | ไม่มี current control/DTO | AiSetting.handoverThreshold Decimal? | ไม่ใช้ใน routing; MCP resource hardcodes0.5 แต่ไม่ใช่ DB-backed threshold enforcement |
| max recommended products | ไม่มี current control/DTO | AiSetting.maxRecommendedProducts Int? | ไม่ export/use; RAG top_k แยก field |
| allowed topics | ไม่มี current control/DTO | AiSetting.allowedTopics Json? | ไม่พบ consumption ใน current policy export |
| forbidden actions | ไม่มี current control/DTO | AiSetting.forbiddenActions Json? | ไม่พบ enforcement จาก DB field; fixed no-commerce prompt เป็นคนละ mechanism |

หลักฐาน control `ai-context-sections.tsx:L45-L169`; DTO `merchant-ai-settings.dto.ts:L7-L30`; mapping `merchant-ai-settings.service.ts:L17-L38,L55-L94`; policy `ai-policy.resolver.ts:L3-L22`; prompt/engine [E14,E27,E28]. ไม่เพิ่ม setting ที่ไม่มีจริง เช่น model-per-merchant, local/cloud fallback selector, provider API key form หรือ operational handover assignee

Backend normalized profile เป็น defaults authority: missing row GET ไม่ insert และ row ไม่อยู่ยังไม่ผ่าน activation, botName default Chatto Assistant/pronoun/tone/th/emoji/medium/capabilities true/fallback notify; legacy memory null normalize true แต่ create row ที่ PATCH ไม่ส่ง capabilities จะใช้ nullable DB memoryEnabled ก่อนอ่าน normalize ไม่มี guarantee ว่า persisted null เท่ากับ explicit true [E14]

Policy specificity: showPrices/checkStock/showPromotions off อย่างใดอย่างหนึ่งทำให้ `unstructuredFactsAllowed=false` ปิด exports กว้างมาก; recommend/compare/related off ไม่มี field redaction แต่ denied keyword requests + history suppression ส่วน answerFaq off ปิด KB/mixed stored vector export; custom rules อาจมี arbitrary facts อยู่จึงไม่ใช่ formal prevention of all disabled facts [E14,E28]

## 13. Existing AI architecture และ actual pipeline

### 13.1 Service entry และ module status

`apps/ai-service/src/index.ts` โหลด env จาก root/app โดยไม่ override existing variables, validate production service credentials, instantiate plain class singletons, Express JSON5MB+CORS, listen5000; `@chatto/ai-service` dependencies มีเพียง express/cors; ไม่พบ full local LLM runtime/model files/Ollama/llama.cpp client ใน snapshot นี้ [E01,E21]

| Module / symbols | Current implementation | สถานะ |
| --- | --- | --- |
| `llm/index.ts:L8-L64` LlmReplyService | env AI_LLM_PROVIDER gemini/openai มิฉะนั้น mock; selected once ตอน construct | VERIFIED selection |
| `llm/gemini-client.ts:L51-L163` GeminiClient | Google Interactions POST, system/user context, response extraction/error categories/fallback | VERIFIED external HTTP implementation; live success UNVERIFIED |
| `embeddings/index.ts:L30-L322` EmbeddingsService | Gemini embedContent, normalize, reuse, cache256, batches4, abort controls | VERIFIED external dependency |
| `openai-client/index.ts:L1-L9` OpenAiClientStub | isConfigured=false/status deferred; LlmReplyService openai returns fallback/provider_disabled ไม่ fetch | SCAFFOLD ไม่ใช่ cloud fallback |
| `mock-ai-reply/index.ts:L16-L170` | template greeting/unknown/context summaries + trusted structured catalog fallback | MOCK/real deterministic algorithm |
| `mock-ai-reply/trusted-catalog.ts:L20-L76` | exact tenant/source-linked active catalog, Thai segmentation, ambiguous variant/fact constraints | VERIFIED conservative fallback algorithm |
| `intent-classifier/index.ts:L1-L90` | regex/keywords, fixed confidence per bucket | deterministic heuristic; ไม่ใช่ trained classifier |
| `context-builder/index.ts:L3-L19` | aggregate input into object for debug/context tool | VERIFIED aggregation; object ไม่ถูกใช้แทน Gemini prompt construction โดยตรง |
| `rag/index.ts:L28-L177` | exact merchant/status/source-kind filtering + cosine/lexical/intent ranking | VERIFIED in-memory RAG |
| `rag/document-chunker.ts`, `vector-document.builder.ts` | live product/KB→text→stable chunks | VERIFIED |
| `vector-store/index.ts:L11-L76` VectorStoreClient | HTTP callback to API sync; ไม่มี direct vector database driver | VERIFIED |
| `prompt-manager/index.ts:L3-L29` PromptManager | source string prompt, version1; DB PromptVersion ไม่อ่าน | VERIFIED hardcoded prompt |
| `merchant-policy/index.ts:L3-L39` | preferences instruction + deterministic missing-context/denial fallback + emoji stripping | PARTIAL semantic controls |
| `memory/index.ts:L1-L5` MemoryService | return [] no args/DB | SCAFFOLD |
| `guardrails/index.ts:L1-L9` GuardrailService | allowed:true,severity:low ตลอด | MOCK; output debug เท่านั้น ไม่เป็น blocking guard |
| `evaluation/index.ts:L3-L11` EvaluationService | evaluationMode placeholder, passed:true | MOCK ไม่ใช่ measured quality |
| `request-budget.ts:L28-L56` RequestBudget | 19s max absolute deadline, prep/generation reservation/cancel/timings | VERIFIED |
| `service-auth.ts`, policy copy | bearer service auth/production two distinct strong secrets | VERIFIED system trust boundary |

### 13.2 Pipeline ทีละ stage

1. API `chat()` ต้องมี AI_SERVICE_TOKEN, เริ่ม total20s timeout **รวม context export** แล้วอ่าน merchant settings ใหม่; AiPolicyResolver กำหนดว่าจะ export product/KB/vector/history หรือ empty; exports ส่วนนี้ใช้ InternalAiService ใน process ไม่ได้ GET internal routes ผ่าน network [E14,E23]
2. ส่ง absolute deadline `startedAt+timeout-1000` พร้อม request ไป `/mcp/chat`; AI validation เช็ค required strings และ execution integer แต่ไม่ได้ comprehensive UUID/length/channel-enum/nested ai_context schema validation [E21,E23]
3. classify intent ด้วย regex confidence เช่น product0.82/shipping-payment-return0.8/language0.9/greeting0.76/unknown0.65/empty0.2; check merchant_settings.merchant_id==request merchant แล้วประกอบ fixed prompt+profile [E21,E29]
4. build live chunks และ merge stored embeddings ตาม identity/hash; filter same merchant ACTIVE; greeting/language/empty หรือ policy_denied ข้าม optional preparation; context builder result ถูกเก็บ debug [E21,E26]
5. document embedding budget cap750ms, query embedding1500ms เฉพาะมี document length ตรง configured dimension; vector sync cap500ms เฉพาะ needsSync+allowed; preparation ทั้งหมดรวม 3s และสงวน 15s ให้ generation; error/timeout skip/degrade [E21,E24,E30]
6. retrieve exact tenant/status/source filter, top_k default3 clamp1–10 (backend mapper ส่ง 5); semantic0.65+lexical0.25+intent0.1, ไม่มี semantic ใช้ lexical0.65+intent0.35; thresholds intent score>0+score≥0.18 หรือ semantic≥0.3/lexical≥0.2; lexical max ของ term substring score กับ Unicode bigram Dice [E25]
7. memory load=[]เว้น disabled, guardrail always allowed, deterministic fallback draft; resolveMerchantFallback อาจตัด generation ถ้าถูก denied/ไม่มี context และไม่ใช่ allowed general question; `general_knowledge` ใช้ narrow question/merchant-fact regex ไม่เปิดเดาข้อเท็จจริงร้าน [E21,E28,E29]
8. ถ้าไม่ policy fallback เรียก selected LLM; Gemini ส่ง model/system_instruction/input/generation_config thinking_level minimal; input มี store/bot/intent/lang/custom rules JSON/current message/history/retrieved chunks; no commerce tool execution [E22,E27]
9. Gemini extract output_text หรือ steps[type=model_output].text/content; error คืน fallback text พร้อม sanitized category/auth/rate/http/network/timeout/invalid/empty; ไม่ retry/switch cloud provider [E22,E23]
10. emoji stripping ถ้าปิด; confidence ยังคง classifier confidence ไม่ได้ calibrate จาก model หรือ retrieval; handoverRequired จาก merchant policy หรือ fallback + !external success; evaluation placeholder; returns sources/generation/actions[]/handover_required/mcp/debug [E21,E28,E29]

Budget nuance: main chat ส่ง `control.timeoutMs=budget.generationMs()` (max15s) ให้ Gemini; `GeminiClient` ใช้ค่าที่ส่งมาแทน default `GEMINI_TIMEOUT_MS` ดังนั้น environment default10s ไม่ใช่ effective hard cap ของ chat path เสมอ; control timeout<1000 ไม่เริ่ม provider การ cancellation ของ API context export เป็น promise race ไม่ได้ cancel Prisma queries ที่เริ่มไปแล้ว [E22,E23,E30]

### 13.3 MCP ที่มีใน branch นี้

เป็น custom MCP-style server `chatto-phase-2-mcp`, version0.2.0, transport http-json, resource descriptors8 และ tools8; JSON-RPC-like `/mcp` รองรับ initialize/manifest/resources list/read/tools list/call; **ไม่พบ SDK/session/streaming transport/standard conformance tests** จึงไม่ยืนยัน interoperability กับ MCP client ใด ๆ จากชื่อ MCP อย่างเดียว [E21]

resources: merchant_profile, channel_configuration, conversation_history, knowledge_documents, vector_documents, customer_memory, guardrail_policy, handover_policy; URI reader อ่าน supplied ai_context ไม่ไป authoritative backend ด้วย URI โดยอัตโนมัติ; customer memory empty, guardrail fixed, handover threshold0.5 fixed ไม่มี routing; channel_configuration แค่ชื่อ channel ไม่มี credentials [E21]

tools: chatto.classify_intent, build_context, retrieve_knowledge, load_customer_memory, evaluate_guardrails, draft_mock_reply, evaluate_reply, create_embedding; `read_only:true` เป็น descriptor ไม่ใช่ policy sandbox; create_embedding เรียก provider ได้ ส่วน chat path ทำ vector writes callback และ generation แม้ action tools ไม่มี commerce [E21]

`mcp.resources_used/tools_called` ใน chat response เป็น **static list** ไม่ใช่ execution trace จริง เช่น memory disabled ยังแสดง load_customer_memory และ embedding stage skip ยังแสดง create_embedding; draft/evaluate บางช่วงเรียก function ตรง จึงห้ามนำ list นี้เป็นหลักฐานว่า tool ถูกเรียกจริงทุกครั้ง (`index.ts:L643-L665`) [E21]

### 13.4 AI Service endpoint inventory

| Method / route | Auth / input | Response / persistence / dependency |
| --- | --- | --- |
| GET `/health` | public | status/provider/config booleans/module names/time; ไม่ probe Gemini/DB/API; no write |
| POST `/mock-reply` | AI bearer, `{message,merchantId?}` | old AiResponse + debug; no DB context supplied จาก API path นี้; debug createEmbedding อาจ external I/O; no vector sync |
| GET `/mcp/manifest` | public | custom manifest |
| GET `/mcp/resources` | public | descriptors |
| POST `/mcp/resources/read` | AI bearer, uri/ai_context/channel | supplied-context JSON contents หรือ 404; no authoritative fetch |
| GET `/mcp/tools` | public | descriptors |
| POST `/mcp/tools/:toolName/call` | AI bearer, `{input}` | `callMcpTool` output; embedding external ตาม tool; unknown tool name ไม่ได้ validate ด้วย runtime enum อย่างครบ |
| POST `/mcp/chat` | AI bearer + AiChatRequest | pipeline response + debug; optional vector sync/Gemini |
| POST `/ai/chat` | AI bearer + same request | compatibility duplicate handler ใช้ buildAiChatResponse เดียวกัน |
| POST `/mcp` | initialize/mcp/manifest/resources/list/tools/list public; method อื่น AI bearer | JSONRPC2 id/result/error; resources/read/tools/call ตาม dispatch ข้างต้น; ไม่ใช่ browser session |

หลักฐาน `index.ts:L683-L943` และ `service-auth.ts:L11-L30` [E21,E30]. API request headers X-Request-Id/X-Merchant-Id ไม่ใช่ user authentication และ AI ไม่มี DB user membership lookup

## 14. AI Integration Boundary และ representative contracts

### 14.1 Boundary behavior

Endpoint: **POST `${AI_SERVICE_BASE_URL}/mcp/chat`** ด้วย `Authorization: Bearer <AI_SERVICE_TOKEN>`, Content-Type JSON, X-Request-Id และ X-Merchant-Id API ไม่ expose chat controller ให้ browser ใน snapshot นี้; actual caller คือ LINE response path [E12,E23]

| Contract element | Actual source behavior |
| --- | --- |
| request_id | scoped webhook event hash ไม่ใช่ message UUID; echoed/validated |
| merchant_id | trusted Channel.merchantId; exported context scoped ตามค่านี้ |
| conversation_id | DB Conversation UUID; echoed/validated |
| customer.id | DB Customer UUID ไม่ใช่ LINE external user ID; display_name optional mapper แต่ webhook caller ไม่ได้ส่ง |
| message.id | persisted inbound Message UUID; exclude ตัวนี้จาก history |
| message.text / timestamp | stored content, LINE timestamp→ISO; provider input ใช้ text; timestamp อยู่ contract แต่ไม่ใช้กำหนด generation logic |
| execution.deadline_at_ms | absolute budget จาก API; AI clamp≤19s |
| ai_options.language / top_k | mapper detects Thai หรือ en แต่ enriched language override จาก profile; top_k5; profile มี priority สำหรับ language |
| ai_context.merchant_settings | merchant_id/store_name/bot_name/default_language/ai_tone/rules/enabled_features/ai_profile; export ชื่อร้านจริงแต่ไม่ export store contact/hours |
| products | active products + active variants + images + derived price/unknown stock flag |
| knowledge_base | active KnowledgeBaseDocument objects; no raw uploaded file |
| vector_documents | active JSON vectors/metadata; optional policy empty |
| conversation_history | last12 same-tenant messages oldest→newest, excludecurrent; source sender_type lowercased เช่น human_agent แม้ type บอก human หรือ string |
| response reply | text/confidence; API validate text+IDs เท่านั้น; webhook nonblank+truncate5000 |
| response sources/actions | returned แต่ไม่ persist/use ใน webhook; actions=[]จาก engine |
| response handover_required | signal ใน contract แต่ backend ไม่สร้าง ticket หรือเปลี่ยน status |
| generation | diagnostics allowlist persist ใน Message.metadata.ai.generation; unknown provider drop metadata แต่ reply ยังใช้ได้ |
| debug | actualHTTPresponse เพิ่มนอก AiChatResponse type: prompt/context/retrievedKnowledge/memories/guardrail/evaluation/embedding diagnostics/llm; API ไม่ persist ทั้งหมด |
| timeout/retry | total20sdefault API; AIremainingdeadline/19s; ไม่มี automatic retry |
| error | non2xx→BadGateway, badidentity→BadGateway; timeoutthrow; LINEcatchmarkfailed_or_stale และไม่ส่งแทนเอง |

หลักฐาน API types/mapper/service [E23], AI types/index [E21], InternalAiService [E13], webhook [E12]. `AiChatRequestDto` เป็น structural class ไม่มี class-validator decorators ไม่ได้เพิ่ม validation ให้ remote AI payload

### 14.2 Sanitized request example

ตัวอย่างนี้เป็น **representative synthetic payload derived from mapper/export code** ไม่ได้ capture request จริง UUID/name/text/time เป็นค่าประดิษฐ์ ไม่ใช่ customer data; แสดง allowed empty product/KB/vector/history ในร้านที่ไม่มี optional content ไม่มี credentials ใน body

```json
{
  "request_id": "line_0000000000000000000000000000000000000000000000000000000000000000",
  "merchant_id": "11111111-1111-4111-8111-111111111111",
  "channel": "line",
  "conversation_id": "22222222-2222-4222-8222-222222222222",
  "customer": { "id": "33333333-3333-4333-8333-333333333333" },
  "message": {
    "id": "44444444-4444-4444-8444-444444444444",
    "text": "สวัสดี",
    "timestamp": "2026-11-28T03:00:00.000Z"
  },
  "execution": { "deadline_at_ms": 1795834819000 },
  "ai_options": { "language": "th", "top_k": 5 },
  "ai_context": {
    "policy_denied": false,
    "vector_sync_allowed": true,
    "merchant_settings": {
      "merchant_id": "11111111-1111-4111-8111-111111111111",
      "store_name": "ร้านตัวอย่าง",
      "bot_name": "Chatto Assistant",
      "default_language": "th",
      "ai_tone": "friendly",
      "rules": [],
      "enabled_features": {
        "product_qa": true, "recommendation": true, "checkout": false,
        "memory": true, "human_handover": false
      },
      "ai_profile": {
        "assistantName": "Chatto Assistant", "pronoun": "ดิฉัน / ค่ะ",
        "tone": "friendly", "language": "th", "useEmoji": true,
        "responseLength": "medium",
        "capabilities": {
          "recommendProducts": true, "checkStock": true, "compareProducts": true,
          "answerFaq": true, "showPrices": true, "rememberCustomerInterest": true,
          "showPromotions": true, "recommendRelatedProducts": true
        },
        "rules": [], "fallbackBehavior": "notify_and_handoff"
      }
    },
    "products": { "merchant_id": "11111111-1111-4111-8111-111111111111", "products": [] },
    "knowledge_base": { "merchant_id": "11111111-1111-4111-8111-111111111111", "knowledge_base": [] },
    "vector_documents": [], "conversation_history": []
  }
}
```

execution timestamp คือ illustrative execution start+19s ไม่ใช่ server timestamp ที่ทดลอง; request_id จริงเป็น`line_`+SHA25664hex ตามหัวข้อ 10 ตัวอย่างใช้ label เพื่อไม่สับสนว่าเป็น event จริง

### 14.3 Sanitized response example

ตัวอย่าง projected contract ของ mock greeting path; `generation` latency เป็น illustrative0 ไม่ใช่ benchmark; optionaltiming/debug ไม่แสดงใน example แต่ actualhandler คืน debug เสมอตาม 13.2 แสดง field เฉพาะที่มีใน source

```json
{
  "request_id": "line_0000000000000000000000000000000000000000000000000000000000000000",
  "merchant_id": "11111111-1111-4111-8111-111111111111",
  "conversation_id": "22222222-2222-4222-8222-222222222222",
  "intent": "small_talk",
  "reply": {
    "text": "Chatto Assistant: สวัสดีครับ ยินดีให้บริการเป็นภาษาไทยครับ มีอะไรเกี่ยวกับร้านที่ให้ช่วยไหมครับ",
    "confidence": 0.76
  },
  "sources": [],
  "generation": {
    "provider": "mock", "model": null,
    "used_external_provider": false, "fallback_used": true,
    "fallback_reason": "provider_disabled", "provider_request_attempted": false,
    "provider_success": false, "retrieved_chunk_count": 0,
    "fallback_source": "deterministic", "latency_ms": 0, "timed_out": false
  },
  "actions": [], "handover_required": false,
  "mcp": {
    "server": "chatto-phase-2-mcp",
    "resources_used": ["merchant_profile", "channel_configuration", "conversation_history", "knowledge_documents", "vector_documents", "customer_memory", "guardrail_policy", "handover_policy"],
    "tools_called": ["chatto.classify_intent", "chatto.build_context", "chatto.retrieve_knowledge", "chatto.load_customer_memory", "chatto.evaluate_guardrails", "chatto.draft_mock_reply", "chatto.evaluate_reply", "chatto.create_embedding"]
  }
}
```

Declared แต่ใช้จำกัด/ไม่ได้ใช้: customer.display_name ไม่มีใน actual webhook call; message.timestamp ไม่เข้าพฤติกรรม LLM; enabled_features หลาย field เป็น compatibility metadata (checkout/human_handover false) ไม่ใช่ tool authorization; profilerules เป็น prompt preferences; handover_required/actions/sources ไม่ถูก apply ที่ backend; old shared `AiResponse.needs_handover` ต่างจาก HTTP `handover_required` และมี translation ใน AI index ไม่ใช่ shared schema เดียว

### 14.4 Reverse vector-sync contract

AI→API POST `/internal/ai/vector-documents/sync` ด้วย INTERNAL_SERVICE_TOKEN; body `{merchant_id,documents:[{id?,merchant_id,source_type,source_id,chunk_text,embedding?,metadata?,status}]}`; response `{merchant_id,upserted,deleted}`. เฉพาะ id ที่มี/managed_by=chatto-live-chunker/nonempty embedding จะถูก manage; everydocumenttenant ต้อง match, source ต้องเป็น owned Product/Variant/KB, existingID ห้ามเปลี่ยน source/owner, delete เฉพาะ stale same-source managedchunks; DTOvalidatefinite numericarray แต่ไม่มี dimension/arraycount/chunk text limit [E13,E26]

## 15. AI dependency และ coupling matrix — ประเด็นหลัก

Potential Impact เป็น **INFERRED จาก control flow** ไม่ใช่ข้อเสนอให้ลบหรือเปลี่ยนระบบ ตารางแยก coupling ที่ผูกกับ Gemini ออกจาก contract และ infrastructure ที่ไม่ขึ้นกับ provider

| Consumer | Dependency | File Path | Coupling Type | Purpose | Current Behavior | Potential Impact if Removed | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| LineWebhooksService | AiIntegrationService | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | Direct source-code dependency | ขอข้อความตอบกลับ | import/inject และเรียก chat โดยตรง | ลบ class/module แล้ว compile หรือ DI ล้ม; automatic reply ขาด | E12 L5-L7,L30-L31,L210-L212 |
| AiIntegrationModule | InternalAiModule | `apps/api/src/modules/ai-integration/ai-integration.module.ts` | Direct source-code dependency | อ่าน context ก่อนส่ง AI | import module และ inject InternalAiService | context provider/DI ขาด | E23 module L1-L10 |
| InternalAiService | MerchantAiSettingsService | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | Direct source-code dependency | profile สดและ normalized | เรียก settings service กลาง | profile export และ AI enrichment ขาด | E13 L15-L16,L349-L378 |
| AiIntegrationService | POST /mcp/chat | `apps/api/src/modules/ai-integration/ai-integration.service.ts` | HTTP/API dependency | API → AI | bearer + context JSON + deadline + identity checks | inbound ยังเก็บได้ แต่ไม่มี LINE reply เมื่อ transport ล้มเหลว | E23 L20-L70 |
| API และ AI | AiChatRequest/Response และ export types | `apps/api/src/modules/ai-integration/ai-contract.types.ts`; `apps/ai-service/src/types/ai-contract.types.ts` | Shared contract dependency | IDs/context/reply/diagnostics | types มีสำเนาแยกกัน | field drift อาจทำให้ context หายหรือ response ถูกปฏิเสธ | E23,E21 types |
| API, UI และ AI | normalized merchant profile | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts`; `apps/web/lib/ai-context-settings.ts`; AI contract | Shared contract dependency | preferences/capabilities | mapping ระหว่าง 3 representations | engine ที่ไม่ consume profile จะไม่ทำตาม settings แม้ UI บันทึกสำเร็จ | E14,E18,E28 |
| LlmReplyService | GeminiClient | `apps/ai-service/src/modules/llm/index.ts` | Direct source-code dependency | generation provider | instantiate Gemini client; เลือก mock/gemini/openai | ลบไฟล์โดยไม่ปรับ imports ทำให้ build ล้ม; selector ไม่ควบคุม embedding | E23 L1-L64 |
| GeminiClient | Google Interactions API | `apps/ai-service/src/modules/llm/gemini-client.ts` | HTTP/API dependency | Gemini generation | x-goog-api-key + model/input/system instruction + output extraction | provider ล้มแล้ว fallback ภายใน AI; ไม่มี API-level fallback แยก | E22 L51-L121 |
| EmbeddingsService | Gemini embedContent | `apps/ai-service/src/modules/embeddings/index.ts` | HTTP/API dependency | document/query embeddings | Google endpoint และ task configuration เฉพาะ Gemini | new embeddings/query vectors ขาด; lexical retrieval ยังทำได้เมื่อ AI process อยู่ | E24 L192-L252 |
| AI embedding reuse | model/dimension/hash metadata | `apps/ai-service/src/modules/embeddings/index.ts`; `apps/ai-service/src/index.ts` | Database dependency | reuse vectors | JSON vectors พร้อม model/dimensions/content_hash | vector space ที่ไม่เข้ากันอาจใช้ไม่ได้ แม้ column format ยังอ่านได้ | E24 L255-L277;E21 L289-L323 |
| InternalAiService | catalog/KB/vector/history/settings tables | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | Database dependency | authoritative tenant context | active records + nested tenant filters + history 12 | context ขาด; ลบ domain tables ยังกระทบ platform workflows | E13 L57-L193,L315-L378 |
| VectorStoreClient | internal vector sync API | `apps/ai-service/src/modules/vector-store/index.ts` | HTTP/API dependency | AI → API writeback | INTERNAL_SERVICE_TOKEN + managed documents | index ไม่ persist; vectors ที่เตรียมใน request ยังใช้ retrieval ได้ | E26 L16-L74 |
| InternalAiService.sync | managed chunk conventions/source ownership | `apps/api/src/modules/internal-ai/internal-ai.service.ts` | Database dependency | ป้องกันการเขียนข้าม tenant | checks merchant/source/ID/managed_by + same-source stale deletion | ID/metadata convention ใหม่อาจกระทบ reuse และ cleanup | E13 L196-L312 |
| LINE generation metadata | provider/model allowlist | `apps/api/src/modules/line-webhooks/line-webhooks.service.ts` | Shared contract dependency | เก็บ diagnostics ที่ปลอดภัย | mock/gemini/openai/policy เท่านั้น; model regex | provider ใหม่อาจตอบได้ แต่ generation metadata ถูกทิ้ง | E12 L151-L188 |
| API transport | AI_SERVICE_BASE_URL/TOKEN/TIMEOUT_MS | `apps/api/src/modules/ai-integration/ai-integration.service.ts`; `docker-compose.yml` | Configuration dependency | URL/auth/budget | localhost:5000 และ 20s defaults | missing token ล้มก่อน export; URL ผิดล้มหลัง context read | E23,E30,E35 |
| AI callback | INTERNAL_API_BASE_URL/TOKEN | `apps/ai-service/src/modules/vector-store/index.ts`; `docker-compose.yml` | Configuration dependency | reverse sync | API:4000, bearer, timeout จำกัด | sync ล้มได้โดย chat preparation ลดระดับการทำงาน | E26,E35 |
| API/AI production startup | distinct strong service tokens สองค่า | `apps/api/src/auth/service-token-policy.ts`; `apps/ai-service/src/service-token-policy.ts` | Runtime dependency | fail closed | ตรวจทั้งสองทิศทางแม้ยังไม่ใช้ callback | ลบ callback token config อย่างเดียวอาจทำให้ startup ล้ม | E30 |
| Gemini generation | AI_LLM_PROVIDER และ GEMINI_* | `apps/ai-service/src/modules/llm/index.ts`; `gemini-client.ts` | Configuration dependency | เลือก provider/model/auth | mock default; chat budget override default provider timeout | unconfigured Gemini ใช้ fallback; mock ไม่ปิด embedding key | E22–E24 |
| Gemini embedding | GEMINI_API_KEY/EMBEDDING_MODEL/DIMENSIONS/TIMEOUT_MS | `apps/ai-service/src/modules/embeddings/index.ts` | Configuration dependency | embedding configuration แยก generation | model default/768 dimensions/10s standalone timeout | key หาย → lexical mode; model เปลี่ยน → re-embed attempt | E24 |
| Compose API | healthy ai-service | `docker-compose.yml` | Runtime dependency | startup ordering | depends_on service_healthy | initial startup API/Web อาจติดทั้งที่ business routes ไม่เรียก AI | E35 L101-L105,L130-L132 |
| Compose AI | healthy postgres | `docker-compose.yml` | Runtime dependency | declared startup dependency | AI ไม่มี DB driver แต่ Compose รอ DB | DB ไม่พร้อมทำให้ AI startup ไม่ผ่าน dependency | E35 L60-L62;E01 |
| Web readiness/status | activation/settings contract | `apps/web/hooks/use-dashboard-readiness.ts`; `components/dashboard/system-status-grid.tsx` | HTTP/API dependency | แสดงเปิด/ตั้งค่าแล้ว | อ่าน DB readiness ไม่ probe model | engine หายแต่ enabled flag ยังแสดงได้; ไม่ใช่ incident detector | E15,E20 |
| Merchant activation | AiSetting/AiActionLog | `apps/api/src/modules/merchant-activation/` | Database dependency | enabled epoch/audit | activation ไม่เรียก provider | ลบ AI domain data กระทบ activation; ปิด HTTP service อย่างเดียวไม่เปลี่ยน flag | E15 |
| Onboarding | aiContextReady/aiEnabled | `apps/api/src/modules/onboarding/onboarding.service.ts` | Shared contract dependency | steps 5/6 | shared DB readiness | configuration อาจ complete ขณะ engine unavailable | E08,E15 |
| Root build/Docker | AI workspace | `package.json`; `Dockerfile` | Runtime dependency | build applications | root build รวม AI; targets แยก | ลบ workspace อาจทำให้ root scripts ล้ม | E01,E35 |
| packages/config | AI/Gemini/OpenAI env names | `packages/config/src/index.ts` | Configuration dependency | configuration catalog | exports มีอยู่แต่ไม่พบ application import | stale examples ทำให้เข้าใจผิด แต่ไม่ใช่ direct runtime call | E36 |
| packages/shared | old AiResponse/domain enums | `packages/shared/src/index.ts` | Shared contract dependency | domain types | ไม่ใช่ single source ของ HTTP AI contract | build config ยังอ้าง package; HTTP copies มีอยู่แยก | E36,E23 |
| API tests | legacy AI classes/contracts/build | `apps/api/tests/*`; `apps/api/package.json` | Test dependency | regression boundaries | mocked fetch/HTTP และบาง DB suites build AI | harness/contract assertions อาจล้มหรือเสีย coverage | E37,E38 |
| AI tests | Gemini shapes/errors/chunk/fallback/policy | `apps/ai-service/scripts/*.test.cjs` | Test dependency | pipeline regression | mock provider HTTP; บาง case รัน AI process จริง | provider-specific assertions ต้องประเมินแยก; ไม่พิสูจน์ live provider | E39 |
| Web tests | backend defaults/readiness fixtures | `apps/web/tests/responsive-ui.cjs` และ client tests | Test dependency | UI contracts | import compiled API defaults + fixture API | profile/readiness contract เปลี่ยนแล้ว tests อาจล้มแม้ไม่เรียก AI ตรง | E40 |
| Architecture docs | MCP/Gemini/rollout descriptions | `docs/architecture/mcp-phase-2.md`; `README.md` | Documentation-only dependency | technical context | มีข้อความ historical ปน current | เอกสารล้าสมัยไม่ใช่ runtime enforcement | E41 |
| OpenAI compatibility | OPENAI_API_KEY/MODEL และ provider_disabled branch | `apps/ai-service/src/modules/llm/index.ts`; `modules/openai-client/index.ts` | Configuration dependency | reserved provider option | ไม่มี OpenAI HTTP call แม้มี key | ลบแล้วกระทบ types/config/tests แต่ไม่ได้สูญเสีย generation ที่ทำงานจริง | E23,E29 |

### 15.1 AI service unavailable เทียบกับ provider unavailable

| Failure | Platform ที่ยังทำงานได้จาก source | ผลต่อ AI/LINE ที่อนุมาน |
| --- | --- | --- |
| Gemini generation unavailable แต่ AI process ยังอยู่ | auth/store/FAQ/import/settings/readiness/latest messages | Gemini client คืน deterministic fallback; LINE ส่ง fallback ได้เมื่อ routing checks ผ่าน |
| Gemini embeddings unavailable | platform เหมือนเดิม และ lexical retrieval | semantic retrieval ลดลง; generation อาจยังทำงานถ้าเส้นทาง generation พร้อม |
| AI HTTP service unavailable | business routes ทำงานได้ถ้า API เริ่มแล้วและ DB พร้อม | inbound persist; failed_or_stale; ไม่มี automatic reply/API-level fallback/retry |
| ลบ AI service จาก Compose แต่คง dependency | source business logic ยังแยกได้ | initial stack startup อาจติด dependency; existing API ไม่หยุดตาม health อัตโนมัติ |
| internal vector sync unavailable | context/generation ยังอยู่ | stage failure/skip; embeddings ไม่ persist เพื่อ reuse ข้าม request |
| DB/API unavailable | AI /health อาจตอบ OK ถ้า process อยู่ | authoritative context/persistence ขาด; health ไม่พิสูจน์ end-to-end |

ทั้งหมดเป็น INFERRED จาก E12/E21/E23/E26/E35 ไม่ได้ทดลองปิด service และไม่ได้เลือก integration strategy

## 16. Security และ reliability assessment

| Area | Current protection (VERIFIED) | Limitation / unknown |
| --- | --- | --- |
| Authentication | opaque hashed sessions, expiry, ACTIVE user, HttpOnly/Lax cookie, OAuth state/browser/nonce/PKCE | ไม่ใช่ global auth guard; ไม่มี account-linking/password UI; Google service ไม่กำหนด network timeout เอง [E05,E06] |
| Authorization | active membership/Owner checks, concealed 404, Origin, transaction rechecks ใน writes สำคัญ | RolePermission/customPermissions ไม่ถูก enforce; placeholder resources public; revocation race coverage ต่างกันตาม path [E04,E07,E09,E11,E15] |
| Tenant reads | exact merchant/nested filters, bounded latest messages, RAG requires tenant | service token เชื่อถือทั้งระบบหลาย tenant; ไม่มี RLS; optional relations ไม่เป็น composite ทุกเส้น [E03,E13,E17,E25] |
| Tenant writes | composite FKs 7 เส้น, immutable LINE identity, claims, owned vector source/FAQ/rule checks | polymorphic source FK ไม่มี; log/memory/handover FKs ยัง single ID; applied migrations ไม่ยืนยัน [E03,E13,E33] |
| Credentials | AES-GCM พร้อม tenant/channel/field AAD, keyring, safe metadata, transient browser values | rotation helper ไม่ใช่ automated job; actual key management ไม่ตรวจ; refresh token column ไม่ถูก current flow ใช้งาน [E11,E31,E32] |
| Webhook | raw HMAC SHA256, timing-safe comparison, signed bot destination, proof/revision/claim checks | ไม่มี event freshness window; max100 events ยังประมวล sequential จึง batch อาจนานหลาย request budgets [E12] |
| Internal API | bearer credentials สองทิศทาง, hash timing-safe compare, production strength/distinctness | ไม่มี mTLS/per-tenant token; AI nested scope validation จำกัด; discovery/health public [E21,E30] |
| Validation | Nest DTO/UUID/whitelist และ guards ก่อน whitelist, bounded parser resources | AI context ใช้ type assertions, vector sync ไม่มี max docs/dimension/text bound; parser errors อาจสะท้อน uploaded header/name [E10,E13,E14,E21] |
| SQL | Prisma/tagged queries; raw Unsafe ที่พบใช้ fixed SQL + bound parameters | ชื่อ Unsafe ไม่ใช่หลักฐาน injection เอง; ไม่ได้ทดลอง SQL หรือ audit runtime [E07,E11,E13,E15] |
| Prompt injection | fixed platform instructions, rules/context ประกาศ untrusted, context export gates, ไม่มี commerce tools | GuardrailService always allowed; ไม่มี semantic output validator; prompt instruction ไม่ใช่ formal guarantee [E27–E29] |
| Privacy | current webhook event envelope เก็บ phase/revision; sanitized catch; generation metadata allowlist | Message ยังเก็บ text; context ไป AI/Gemini; AI debug คืน prompt/profile/history/chunks แก่ service caller; retention ไม่ยืนยัน [E12,E21,E22] |
| Timeouts | API total20s, AI≤19s, generation≤15s, prep≤3s, abort controls, LINE/import limits | promise race ไม่ cancel Prisma queries; whole batch ไม่ได้ถูกจำกัดเท่า single message; tool calls ไม่ใช้ budget เหมือน chat [E10,E21–E24,E30,E32] |
| Duplicate protection | channel-scoped event hash, message check, locks, reserve-before-reply, activation idempotency | at-most-once attempt แลกกับ uncertain/lost reply หลัง crash; externalMessageId ไม่มี DB unique; ไม่มี reconciliation worker [E12,E15] |
| Rate limiting | import capacity max2 ต่อ process, payload/event limits | ไม่พบ global per-user/tenant/IP quota; capacity limit ไม่ใช่ distributed rate limiter [E02,E10,E21] |
| Health | process HTTP health/Compose checks, production DB-role validation ตอน startup | ไม่ probe provider/sync; enabled flag ไม่ใช่ model health; ไม่มี monitoring backend ที่ยืนยัน [E02,E21,E34,E35] |
| Files/container | ignore private env/channel/backups, gateway จำกัด route/headers/body | Docker COPY ยังรวม tracked .tmp เพราะไม่ได้ exclude โดยชื่อ; ไม่อ่านเพื่อพิสูจน์ว่ามี secret หรือไม่; Dockerfile ไม่ประกาศ USER [E35] |

### Runtime grants discrepancy ที่ต้องแยกจาก test confidence

`apps/api/prisma/provisioning/api-runtime-grants.sql:L7-L18` ให้ AiSetting เพียง SELECT และไม่มี grants สำหรับ MerchantAiRule/AiActionLog หรือ UPDATE users แต่ runtime settings ต้อง upsert/update และ synchronize rules; activation ต้อง UPDATE settings + INSERT audit และ `FOR SHARE` ของ users ต้องมี UPDATE privilege อย่างน้อยหนึ่ง column จึง **INFERRED ว่าการใช้ grant script นี้เพียงอย่างเดียวไม่เพียงพอสำหรับ current settings/activation writes** ไม่ยืนยันว่า DB จริงล้มเหลว เพราะอาจมี grants เพิ่มจาก deployment [E14,E15,E34]

`apps/api/scripts/test-activation-db.cjs:L34` ให้ test role SELECT/INSERT/UPDATE/DELETE ON ALL TABLES ไม่ได้ใช้ production whitelist ดังนั้น restricted-role test ไม่พิสูจน์ compatibility กับ exact least-privilege grant file ทั้งนี้ไม่ได้ execute suite ในการศึกษาครั้งนี้ [E38]
## 17. Testing analysis — inspected เท่านั้น

**Executed tests: 0.** ไม่รัน install/build/unit/HTTP/browser/Docker/DB/provider tests เพราะงานจำกัดเป็น committed static inspection และอนุญาตสร้างเฉพาะรายงานนี้ test หลายตัวสร้าง dist/Nextbuild/screenshots/tempfiles หรือ mutateDB แม้ fixtures ไม่ใช่ production ผลผ่านในเอกสาร validation เดิมไม่ถือเป็นผลตรวจใหม่

### 17.1 Backend suites

Paths ในตาราง relative ต่อ`apps/api/tests/`; ภาคผนวก C ให้ test declaration titles พร้อมเลขบรรทัดเป็นหลักฐานเพิ่มเติม ชื่อ test แสดง intent ต้องอ่านร่วมกับ fixture/import/assertions ไม่เท่ากับ proof ว่าผ่าน

| Suite | สิ่งที่ตรวจจาก source / dependencies |
| --- | --- |
| catalog-parser.test.cjs | Thai/BOM/quotes/duplicate/ignored commerce fields, malformedCSV/limits, XLSXZIPsafety/formulas, PDFstructuredonly, uploadMIME/signature, StoreDTOlimits; temporaryfiles/generated fixtures |
| store-information.test.cjs | ownership/revision, realNestDTO/session/Origin/UUID/multipart, parser worker preview/cleanup, scoped transaction/idempotent confirm; fakePrisma/isolated worker |
| store-information-db.test.cjs | opt-in CHATTO_LOCAL_DB_TESTS, atomiccreate/retry/FAQ/revision/import/rollback; realDBmutationsinsidetest |
| onboarding.test.cjs | sequential progress, optional product/FAQreadiness, newuser33%, first store concurrency, HTTPidentity, Google/LINEcallbackredirectwithsession; stubproviders |
| onboarding-db.test.cjs | realPrisma/defaultDATABASE_URLloadedfrom.env, rollback fixture transaction; **ไม่มี opt-ingate ใน top-leveltest** จึงห้ามถือว่าปลอดภัยต่อ existingDB เพราะชื่อ test |
| latest-messages.test.cjs + helpers/latest-messages-fixture.cjs | authenticate before tenant validation, membership/nested filters/order20bounds/safeDTO; in-memoryPrismafixtures/realNestcontroller |
| tenant-security.test.cjs | internal bearer before validation, missing merchant refusal, scoped nested exports, exactrawHMAC/legacy failclosed, AItransportauth/identity failure; mockedIO |
| tenant-security-db.test.cjs | disposableDBsessions/read-write/vector immutability/signed relationships; runner กำหนด testDB/confirmation |
| phase-b.test.cjs | API/AIproductiontokenpolicyparity,strength/distinctness,AESroundtrip/tamper/keyrotation/AAD,credentialDTO,LINEopt-in/mockverify/mismatch/body limit/sanitization,scaffold501 |
| phase-b-db.test.cjs | migration/restore/tenant constraints/encrypted lifecycle/auth/concurrency ใน disposablePostgres |
| phase-cd.test.cjs | replyopt-in,Authorizationboundtoken/textcap,uncertainty/safe errors,ambiguous claims/incomplete proof/rawHMACbinding,metadata reservation; mocks |
| phase-cd-db.test.cjs | realNest+Postgres+AIagentprocess; LINE/LLMresponsesdeterministicfixtures; not live delivery |
| merchant-line-configure.test.cjs | firstsave/partial omission/no-op/full identical credentials,stale/revokedOwner/foreignchannel/reservations,provider completion races,signedemptyprobeHTTP |
| merchant-ai-settings.test.cjs | defaults without write/read policy,rulesstableownedIDs/atomicity,realNestvalidation/session/Origin, freshA/Bsettings/context gate before transport; mockAI |
| merchant-ai-settings-db.test.cjs | explicitCHATTO_AI_SETTINGS_DB_TEST_URLopt-in,rollbackrealDBsettings/rules+signedA/Bpipelinewithmockfetch; ต้อง existing reference roles/platform |
| merchant-activation.test.cjs | readiness optional content,concurrent/idempotent activate/pause/audit rollback,Staffreadnotwrite,empty commands/origin/session/UUIDrealNest |
| merchant-activation-db.test.cjs | isolatedrestrictedDBmigration/activation/pause/races/signedA/Bpath; specificURL/confirmation assertions; provider fixtures |
| deadline-pipeline.test.cjs | context deducts budget, noafter-expirycall, transport abort/no-retry, latenoresponseLINE, single fallback reservation/concurrent duplicate, diagnostics bounds |
| generation-diagnostics.test.cjs | allowlist metadata,policy provider identity,discard arbitrary secrets/errors/numerics,unknown stock versus known zero |

### 17.2 AI suites

`apps/ai-service/scripts/*.test.cjs` ใช้ compiledAIclasses และบาง case spawnrealExpressprocess พร้อม mocked fetch [E39]

| Suite | Coverage intent / legacy coupling |
| --- | --- |
| ai-behavior.test.cjs | GeminiInteractionextractshape,tenantRAG/failclosed/Thaiquery/hybridrank/cosine/lexical/chunk determinism,Thaiintent/greeting/context fallback |
| deadline-pipeline.test.cjs | total/prep/generation budgets,short deadline,no-retries,cancel/disconnect,reuse/stale scope,syncskip,slowembedding/retrieval preparation,fallback before deadline; Gemini/embedding index-specific |
| fallback-diagnostics.test.cjs | structured trusted catalog,price/NULLstock/zero distinction,ambiguous/foreignvariant/source rejection,unsupported facts/colors/sizes, GeminiHTTP401/403/429/5xx/network/timeout/empty/invalid/success categories, realHTTPmockproviderpath |
| merchant-policy.test.cjs | disabled capabilities/missing context/fallback types/general question limits, prompt preferences untrusted, emoji removal, memorytoggle behavior; ไม่พิสูจน์ real model adherence |
| service-auth.test.cjs | authenticatedsensitiveAIroutes/publicdiscovery,production credential policy/failclosed; isolated process |

AI policy test ยังมี cross-workspace dependency โดยตรง: `apps/ai-service/scripts/merchant-policy.test.cjs:L6` require `../../api/dist/modules/merchant-ai-settings/merchant-ai-settings.types` จึงต้องมี API compiled defaults แม้ AI package test script build เฉพาะ AI ก่อนรัน การ build AI อย่างเดียวใน clean environment อาจไม่พอ [E01,E39].

### 17.3 Frontend suites

| Files ใต้`apps/web/tests/` | Static-inspected intent |
| --- | --- |
| latest-messages-api.test.cjs | browserAPIURL/merchant validation/HTTPerrors/signal with mockfetch |
| merchant-line-api.test.cjs | safe client request/partial credentials/revision/conflict mapping/readiness helpers |
| merchant-activation-api.test.cjs | GET/POST/DELETEemptycommands/timeout/errors/notreadyflags |
| line-webhook-url.test.cjs | publicHTTPSshape/noinvalidhost/UUIDchannelprefix; ไม่ทดสอบ deployedDNS |
| dashboard-model.test.cjs | selection/query key/filter/time pure functions |
| onboarding-ui.cjs | productionNextbuild+isolatedHTTPfixture+ChromeCDP,login/onboarding/store/import/LINEcontrols/status/polling/responsive/auth/retry; output screenshots |
| latest-messages-ui.cjs | productionNext+realNesthandlers+in-memoryPrisma; tenant selection/401/empty/error/polling/layout,ไม่ connectDB/provider |
| responsive-ui.cjs | browser layout breakpoints/overflow/image/aspect/sticky/menu, fixtureAPI/activation/context/dashboard; notbusinessE2E |
| ai-context-ui.cjs / dashboard-owner-ui.cjs | wrappers ของ responsiveharness เลือก context/dashboardmode |
| ai-context-interactions.cjs / dashboard-interactions.cjs | interaction flows ใน browser fixture เช่น save/preview/selection/pause/navigation; ไม่มี live provider |

ไม่มี dedicatedauth.test.cjs ใน trackedtree แม้ APIpackage มี`test:auth`ชี้ไฟล์นี้; script นั้นจึงไม่ใช่ evidence ของ test ที่มีจริง ไม่มี productionend-to-endproof หรือ full prompt injection/capability model quality benchmark ที่ยืนยันจาก suites เหล่านี้ หน่วย testing มี tenant/LINE/security/DBcoverage จริงใน source แต่ไม่ให้ numeric coverage percentage ที่ไม่ได้วัด [E01,E37–E40]

Legacy-engine-dependenttests ได้แก่ AI ทั้ง 5suites, APIphaseB/CD ที่ buildAI และ servicepolicyparity, deadline/settings/runtime/generation tests ที่ import legacy contracts หรือ mockAiIntegrationService, DBsignedpipeline ที่ spawnAIprocess; frontend ไม่เรียก engine ตรงแต่ fixture profile/readiness ใช้ backend compiled defaults จึง indirect contract coupling [E37–E40]

## 18. Infrastructure, configuration และ documentation contradictions

### 18.1 Infrastructure inventory

| Component | Verified source configuration | Boundaries / unknown |
| --- | --- | --- |
| Dockerfile | Node22-alpine,OpenSSL,Corepackpnpm9.12,frozenlockfile,Prismagenerate,buildtargetapi/ai-service/web | fullsourcecopy,image patch mutable,noUSERdeclared; build not executed |
| Postgres |16-alpine,volume postgres-data,loopback5432,pg_isreadyhealth | actualversion/migrations/data/grants unverified |
| db-init | maintenance profile,migratedeploywithADMIN_DATABASE_URL,dependsDBhealthy | not normal startup; no automatic seed |
| API | production4000loopback,API_DATABASE_URLmappedtoDATABASE_URL,dependsDB+AIhealthy | healthstatic; role validated on connect |
| AI service | production5000loopback,service credentials/internalAPI/Geminienvs,dependsDBhealthy | noDBclientdespitedependsonDB; health metadata only |
| Web | Next3000hostpublicbind,API_INTERNAL_BASE_URL=http://api:4000build/runtime,dependsAPIhealthy | /apiAPIrewrites/sessionproxy; NEXT_PUBLIC_API_BASE_URLbuildargnotprimarybrowserclientroute |
| Prisma Studio | admin profile,ADMIN_DATABASE_URL,loopback5555 | optional admin surface; not used in inspection |
| gateway | scripts/line-webhook-gateway.cjs loopback4001→4000 | POSTchannelUUIDonly,forwardcontent-type/length/signatureonly,1MiBbody,30supstream/35srequest/10sheaders; noCompose/tunnel service provided |
| root scripts | devparallel3apps; build shared/config/API/AI/Webordered; Prismamigrate/seed/studio wrappers | commands exist does not prove executed; devtranspile-only not strict check |
| database runners | randomlabelledtmpfsDockerPostgres/migration restore fixtures | mutate isolated resources by design; notrun |

Evidence: Dockerfile:L1-L52, Compose:L1-L170, gateway:L1-L34, package scripts, Prisma wrappers [E01,E34,E35]

Seed เป็น maintenance script แยก: `apps/api/prisma/seed.ts:L16-L82` upsert demo Merchant/Platform และสร้าง Channel สถานะ DISCONNECTED เมื่อยังไม่มี โดย update existing Channel เป็น empty update เพื่อคง history/ownership/status ไม่สร้าง Product/FAQ/Owner membership หรือ verified credentials และไม่ทำให้ onboarding พร้อมอัตโนมัติ; ไม่ได้รัน seed ในงานนี้ [E35].

### 18.2 Environment inventory และ consumption

แสดงเฉพาะชื่อและ non-secret defaults ที่มีใน source ไม่อ่านค่าจริงจาก privatefile

| Configuration group | Variables / actual consumers |
| --- | --- |
| Platform/DB | NODE_ENV, DATABASE_URL(APIPrisma), POSTGRES_PASSWORD, ADMIN_DATABASE_URL, API_DATABASE_URL(Compose mapping), API_PORT4000, API_INTERNAL_BASE_URL(WebSSR/rewrite), WEB_URL(Origin/callback/cookie) |
| Webports/build | WEB_PORT อยู่ example/config แต่ webscriptsfix3000, PORTCompose3000; NEXT_PUBLIC_API_BASE_URLDockerbuildarg แต่ currentclients ใช้/api; NEXT_BUILD_DIRbuild/testoverride |
| AuthGoogle | GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI consumed โดย GoogleAuthService; root.env.example ไม่มี Googlefields แต่ runtime.env.example/Compose มี |
| LINELogin | LINE_LOGIN_CHANNEL_ID/SECRET/REDIRECT_URI; independentofOAencryptedcredentials |
| LINEruntime | LINE_CREDENTIAL_KEYRING/ACTIVE_KEY_ID, LINE_CREDENTIAL_VERIFICATION_ENABLED(defaultfalse), LINE_REPLY_ENABLED(defaultfalse), LINE_PUBLIC_WEBHOOK_URL(Webdisplay), LINE_REPLY_TIMEOUT_MS(example/Compose) |
| OAimportreferences | LINE_OA_A/B_CHANNEL_ID/SECRET/ACCESS_TOKEN อยู่ example/config สำหรับ localimport; current runtime ไม่ใช้ fallback จากค่าเหล่านี้ |
| API→AI | AI_SERVICE_BASE_URL default local host5000, AI_SERVICE_TOKEN, AI_SERVICE_TIMEOUT_MS default20000 |
| AI→API | INTERNAL_API_BASE_URL default local host4000, INTERNAL_SERVICE_TOKEN |
| Generation | AI_LLM_PROVIDER defaultmock; GEMINI_API_KEY, GEMINI_MODEL defaultgemini-3.1-flash-lite, GEMINI_API_BASE_URL defaultGooglev1/interactions, GEMINI_TIMEOUT_MS default10000 |
| Embeddings | GEMINI_API_KEYshared, GEMINI_EMBEDDING_MODEL defaultgemini-embedding-2, GEMINI_EMBEDDING_DIMENSIONS default768 (128–3072), GEMINI_EMBEDDING_TIMEOUT_MS default10000 |
| Compatibility/stub | OPENAI_API_KEY/MODEL recognized config/selectionbutnogenerationHTTP; JWT_SECRETinconfig/ComposebutopaquesessionauthnotJWT |
| Upload/scaffold/Prisma | CATALOG_STORAGE_DIR(defaultcwd/storage/catalog), SCAFFOLD_501_APPROVED_ROUTES, CHECKPOINT_DISABLE; wrapper load root/app.env |

`LINE_REPLY_TIMEOUT_MS` ถูกประกาศแต่ adapterreply ใช้ literal5000 ไม่อ่านตัวแปรนี้; publicLINEURLvalidator แค่ shape/host/pathprefix ไม่ probeDNS/TLS/route; configuration ไม่เท่ากับ connectivity หรือ provider credential validity [E32,E35,E36, `apps/web/lib/line-webhook-url.ts:L3-L25`]

### 18.3 Documentation/UI เทียบกับ source

| Claim / location | Source evidence ที่มี priority | Classification |
| --- | --- | --- |
| README:L13 “Google-only” | AuthController มี LINEstart/callback + LineAuthService จริง | documentation stale; VERIFIEDLINELogin |
| README:L141 “mock for offline/local deterministic replies” | EmbeddingsService ดู GEMINI_API_KEY แยก provider selector; mainchat ยัง embed | mockgeneration ไม่ guarantee offline ถ้ามี key/eligible context |
| README:L141 fallback after GEMINI_TIMEOUT_MS | mainchat supplies budget.generationMs แทน configured timeout | documented10s ไม่ใช่ effectivecap เสมอ |
| docs/architecture/repo-structure.md:L5 `components/homepage` | trackedtree ไม่มี directory นี้; home เป็น loginlink | stale folder claim |
| docs/architecture/repo-structure.md:L80 “not deployed” กับภายหลัง L104-L105local deployment record | source ไม่ยืนยัน actual deployment, docs คนละ historical stage | UNVERIFIEDruntime;ไม่เลือกข้อความใดเป็น proof |
| docs/architecture/mcp-phase-2.md:L33 “LINE/web message” | actualBackendcaller ที่พบเป็น LINE; ไม่มี functionalWebChatintakeendpoint | contract รองรับ channel web_chat แต่ platformflow ยังไม่ implemented |
| AI MCPdescriptors บางตัวกล่าว mock/scaffold | code มี realGeminiHTTP/hybridRAG | descriptors ล้าสมัยบางส่วน; sourcepriority |
| ai-context-sections.tsx:L154-L155 “ส่งต่อแอดมิน”, immediate “ไม่ตอบลูกค้า” | merchant policy คืน store-contacttext+signal; webhook ยังส่ง text และไม่ routeadmin | UIwording เกิน implementation; PARTIALhandover |
| knowledge readiness / minimum store info | export merchant settings ส่งเพียง store_name/profile, store fields ไม่สร้าง KB | readiness ไม่ได้ guarantee store hours/contact answerability |
| restricted runtime grant whitelist | settings/activation writes เกิน grants; DBtestgrantalltables | deployment configuration gap,unverifiedrealDB |
| schema pgvectorTODO / vector-store ชื่อ | Jsonembedding/in-process cosine scan/internalHTTPsync | ไม่มี pgvector implementation ใน snapshot |
| dashboard “orders/inventory/sales” | mockdatasets/labels/disabled actions, noorderschema | MOCK ไม่ใช่ Phase3commerce |
| API `test:auth` script | target tests/auth.test.cjs ไม่อยู่ใน trackedtree | broken/missing test target by inspection |

ไม่มีการแก้ contradictions เหล่านี้ในงานศึกษา และไม่ใช้ validation reports/.tmp ข้อความ“passed/deployed”เป็นผล execution ใหม่

## 19. Source evidence register

ทุก entry ที่นี่อยู่ที่ **commit `d936580c06f7af8ef27fc14da7c57a2edf5a28e7`**; line ranges และ symbol ช่วยตรวจย้อนด้วย `git show <hash>:<path>` เอกสารนี้ไม่ทำ localfilelink ไป source บน dev เพราะอาจเนื้อหาคนละ commit ชื่อ file ในตารางใช้เป็น committedpath reference

| ID | File path และ symbol / line range |
| --- | --- |
| E01 | `package.json:L1-L23`, `apps/{web,api,ai-service}/package.json` scripts/dependencies, `pnpm-lock.yaml:L1-L207` importers; `pnpm-workspace.yaml:L1-L3`, `tsconfig.base.json:L1-L11` |
| E02 | `apps/api/src/main.ts:L11-L36` bootstrap; `app.module.ts:L42-L90` AppModule; `health/health.controller.ts:L7-L15`, `health.service.ts:L3-L13` |
| E03 | `apps/api/prisma/schema.prisma:L1-L742` models/enums/relations (fullcopy ภาคผนวก B) |
| E04 | `apps/api/src/common/placeholders/placeholder-resource.factory.ts:L32-L131` factory/service/controller; `scaffold-policy.ts:L4-L15`; individual `apps/api/src/modules/*.module.ts` routeinstances; `ai-settings.module.ts:L1-L9` real composition |
| E05 | `apps/api/src/auth/auth.controller.ts:L18-L32,L97-L100`; `auth-session.service.ts:L5-L49` AuthSessionService/hashToken; `auth-http.ts:L4-L30` cookie/origin |
| E06 | `apps/api/src/auth/google-auth.service.ts:L16-L98` start/complete; `line-auth.service.ts:L15-L116`; `auth.controller.ts:L34-L94` callbacks |
| E07 | `apps/api/src/modules/merchants.module.ts:L18-L119` CreateMerchantDto/MerchantsService/MerchantsController |
| E08 | `apps/api/src/modules/onboarding/onboarding.controller.ts:L11-L41`, `onboarding.service.ts:L12-L40`, `onboarding-status.ts:L1-L24` |
| E09 | `apps/api/src/modules/store-information/store-information.controller.ts:L7-L21`, `store-information.dto.ts:L6-L30`, `store-information.service.ts:L7-L82` authorize/saveFaqs/create/update |
| E10 | `apps/api/src/modules/catalog-imports/catalog-imports.controller.ts:L11-L72`, `catalog-imports.service.ts:L21-L204`, `catalog-parser.ts:L8-L154`, `catalog-types.ts:L1-L6`; `catalog-parser.worker.ts` workerentry |
| E11 | `apps/api/src/modules/merchant-line/merchant-line.controller.ts:L5-L27`; `merchant-line.guard.ts:L9-L23`; `merchant-line.dto.ts:L3-L15`; `merchant-line.service.ts:L15-L198` configure/verify/disconnect (directory เดียวกัน) |
| E12 | `apps/api/src/modules/line-webhooks/line-webhooks.controller.ts:L24-L49`; `line-webhooks.service.ts:L21-L267` ingest/respond/generationMetadata; `line-channel-runtime.service.ts:L19-L79`; `line-signature.service.ts:L5-L19` (directory เดียวกัน) |
| E13 | `apps/api/src/modules/internal-ai/internal-ai.controller.ts:L16-L63`; `internal-ai.service.ts:L57-L379` exports/sync/history/settings; `vector-sync.dto.ts:L4-L19` (directory เดียวกัน) |
| E14 | `apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts:L6-L20`, guard:L6-L29, dto:L7-L30, types:L1-L34, service:L17-L94, `ai-policy.resolver.ts:L3-L22` |
| E15 | `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts:L5-L21`, guard:L9-L22, service:L20-L65, `activation-readiness.ts:L11-L51`, `activation.dto.ts:L2-L26` |
| E16 | `apps/web/lib/auth.ts:L12-L25`, `merchants.ts:L16-L42`, `onboarding.ts:L24-L40`; `next.config.mjs:L1-L19`; `app/dashboard/layout.tsx:L16-L23`; `app/login/page.tsx:L18-L31,L126-L146` |
| E17 | `apps/api/src/modules/conversations/conversations.controller.ts:L18-L36`, service:L17-L74, dto:L3-L29, `conversations.module.ts:L10-L20`; `apps/web/lib/api.ts:L12-L35`; `hooks/useLatestMessages.ts:L10-L42` |
| E18 | `apps/web/app/onboarding/[step]/page.tsx:L9-L41`, store/page:L10-L20, page:L9-L28; `components/onboarding/store-information-form.tsx:L12-L123`, catalog-import:L6-L88, line-connection-form:L26-L298, ai-context-settings:L36-L95, ai-context-sections:L45-L169, activation-page:L34-L88 |
| E19 | `apps/web/app/dashboard/{products,faq,conversations,handover}/page.tsx` full page functions/staticrows; `app/merchants/new/create-merchant-form.tsx:L16-L55`; `app/dashboard/settings/page.tsx:L8-L28` |
| E20 | `apps/web/app/dashboard/providers.tsx:L24-L53`; `components/dashboard/dashboard-shell.tsx:L21-L61`, merchant-owner-dashboard:L18-L55, conversation-workspace:L20-L65, system-status-grid:L6-L15, merchant-ai-control:L8-L36; `hooks/use-dashboard-readiness.ts:L8-L26`, use-merchant-activation:L6-L46 |
| E21 | `apps/ai-service/src/index.ts:L43-L102` startup, L104-L213manifest, L259-L364resources/merge, L366-L457validation/tools, L467-L680pipeline, L683-L947routes/listen; `types/ai-contract.types.ts:L25-L317` |
| E22 | `apps/ai-service/src/modules/llm/gemini-client.ts:L27-L163` extractGeminiText/GeminiClient/generateReply/buildUserInput |
| E23 | `apps/api/src/modules/ai-integration/ai-integration.service.ts:L9-L130`, mapper:L16-L40, types:L26-L218, dto:L3-L24,module:L1-L10; `apps/ai-service/src/modules/llm/index.ts:L8-L64`, llm.types:L8-L35 |
| E24 | `apps/ai-service/src/modules/embeddings/index.ts:L30-L322` EmbeddingsService/requestEmbedding/hasCurrentEmbedding/normalizeVector |
| E25 | `apps/ai-service/src/modules/rag/index.ts:L8-L254` RagService/rank/threshold/cosine/lexical |
| E26 | `apps/ai-service/src/modules/rag/document-chunker.ts:L13-L211`, vector-document.builder:L19-L103; `modules/vector-store/index.ts:L11-L76` VectorStoreClient |
| E27 | `apps/ai-service/src/modules/prompt-manager/index.ts:L3-L29` PromptManager/getSystemInstruction |
| E28 | `apps/ai-service/src/modules/merchant-policy/index.ts:L3-L39` behavior/fallback/output policy |
| E29 | `apps/ai-service/src/modules/intent-classifier/index.ts:L1-L90`; `memory/index.ts:L1-L5`, guardrails:L1-L9, evaluation:L3-L11, context-builder:L3-L19, openai-client:L1-L9; mock-ai-reply/index:L16-L170, trusted-catalog:L20-L76 |
| E30 | `apps/api/src/auth/internal-service.guard.ts:L5-L11`, service-token:L5-L18, service-token-policy:L2-L18; `apps/ai-service/src/service-auth.ts:L5-L30`, service-token-policy policycopy; `request-budget.ts:L8-L56` |
| E31 | `apps/api/src/security/credential-cipher.service.ts:L11-L67` keys/aad/encrypt/decrypt/reencrypt |
| E32 | `apps/api/src/modules/merchant-line/line-provider.adapter.ts:L8-L79` verify/reply |
| E33 | `apps/api/prisma/migrations/*/migration.sql` (inventory7.3); tenant composite:L6-L31, LINEactive:L6-L69, activation:L5-L12; `prisma/preflight/phase-b.sql:L1-L49` |
| E34 | `apps/api/src/prisma/prisma.service.ts:L6-L20`, runtime-role:L1-L5; `apps/api/prisma/provisioning/api-runtime-grants.sql:L1-L18` |
| E35 | `Dockerfile:L1-L52`, `docker-compose.yml:L1-L170`, `.dockerignore:L1-L29`; `scripts/line-webhook-gateway.cjs:L1-L34`; `apps/api/scripts/{prisma-runner,seed-runner}.cjs` entry/wrappers |
| E36 | `packages/config/src/index.ts:L1-L87`; `packages/shared/src/index.ts:L1-L193`; `.env.example` และ `docs/deployment/runtime.env.example` key names only |
| E37 | `apps/api/tests/*.test.cjs` testtitles/assertions/imports ตาม 17.1/ภาคผนวก C; latestfixture helper |
| E38 | `apps/api/scripts/test-{activation,phase-b,phase-cd,tenant-security}-db.cjs` runners; activation runner:L16-L34 disposableDB+grants; activationDBtest:L23-L32guard; settingsDBtest:L18-L32opt-in |
| E39 | `apps/ai-service/scripts/{ai-behavior,deadline-pipeline,fallback-diagnostics,merchant-policy,service-auth}.test.cjs` declarations/imports/mockfetch |
| E40 | `apps/web/tests/*.cjs`; responsive-ui:L1-L165, latest-messages-ui:L1-L35fixtureentry, ai-context-ui:L1-L4wrapper/dashboard-owner-ui:L1-L4; ไม่ใช่ผล execution |
| E41 | `README.md:L11-L22,L139-L148`; `docs/architecture/repo-structure.md:L3-L13,L72-L107`; `mcp-phase-2.md:L12-L53`; `ai-context-onboarding.md:L5-L57`; `merchant-ai-activation.md:L23-L46` สำหรับ comparison ไม่ใช่ implementation proof |

## 20. Final study summary, limitations และคำถามสำหรับการศึกษาถัดไป

1. **สิ่งที่ Multi-tenant implements:** OAuth/sessions, merchant membership, store/FAQ, catalog preview/confirm, encrypted LINE configuration, signed intake/message persistence, scoped AI context, persisted preferences และ activation/pause epochs มี implementation จริงใน source แต่ไม่ได้ยืนยัน runtime [E05–E15]
2. **Web Platform ที่แยกจาก engine ได้ในระดับ code:** login/logout, merchant selection/creation, store/FAQ editing, catalog parsing/persistence, LINE credentials, inbound storage, latest-message reads, settings/readiness/activation ไม่ต้องเรียก AI HTTP ใน operation ของตน แต่ Compose startup และ DB grants ยังเป็นข้อพิจารณาแยก [E07–E20,E34,E35]
3. **สิ่งที่ใช้ existing AI Engine:** automatic reply, heuristic intent, prompts/fallback, retrieval/embedding generation, diagnostics contract และ reverse vector sync; API ไม่มี fallback text ของตนเมื่อ AI service ไม่ตอบ [E12,E21–E30]
4. **สิ่งที่ผูก Gemini:** Interactions request/response/client/config และ embedContent task/model/vector semantics/reuse metadata; schema Product/FAQ/Channel/session ไม่มี Gemini-specific columns; mock generation ไม่ปิด embedding โดยอัตโนมัติ [E22–E26]
5. **Mock/scaffold ที่เหลือ:** generic CRUD, management pages บางหน้า, product publish UI, business metrics/orders/inventory widgets, operational handover/send, memory loader, broad guardrails/evaluation และ OpenAI; permission tables ไม่เท่ากับ permission engine [E04,E19,E20,E29]
6. **สิ่งที่อาจได้รับผลจากการเปลี่ยน engine:** request/response/profile copies, provider allowlist, chunk IDs/hash/model/dimensions, vector ownership/cleanup, budgets/cancellation, replay/at-most-once behavior, activation epochs, tests/build/Compose/config/docs รายงานนี้ไม่เลือก strategy หรือเสนอ schema changes [E12–E15,E21–E40]
7. **Security boundaries:** session→membership สำหรับ browser; channel UUID→encrypted AAD→HMAC สำหรับ LINE; service-wide bearer สำหรับ internal AI; scoped queries และ composite FKs บางส่วนสำหรับ DB; broad guardrails/evaluation/RLS ไม่ใช่ controls ที่ใช้งานจริงครบถ้วน [E03,E05,E11–E15,E25,E29–E34]
8. **Unknown ที่ต้องตรวจเพิ่ม:** remote head ปัจจุบัน, deployed commit/images/env/provider availability, applied migrations/NOT VALID constraints, actual grants/key rotation/HTTPS tunnel, uncertain-delivery reconciliation/retention/scale, optional relation data quality, real model adherence/quality/latency; historical validation claims ไม่ได้ resolve ประเด็นเหล่านี้
9. **คำถามสำหรับ MCP Branch (ยังไม่ศึกษา):** local engine entry/runtime/deployment คืออะไร; request/profile/tenant contracts ตรงกันแค่ไหน; ใครเป็นเจ้าของ DB context/vector index; model/dimensions/chunk IDs/freshness เป็นอย่างไร; confidence/guardrail/handover เป็น executable control หรือ metadata; timeout/cancel/retry/at-most-once guarantees คืออะไร; auth และ trust boundary ต่างอย่างไร; memory persistence/health/readiness/evaluation/tests ทำงานจริงเพียงใด; infrastructure/dependency versions ต้องใช้อะไร

ข้อจำกัด: ตรวจ committed tracked source แบบ static เท่านั้น ไม่ตรวจ private secrets/customer data ไม่ execute application/tests ไม่ยืนยัน UI ด้วย browser ไม่ audit dependency vulnerabilities ผ่าน internet และไม่ verify historical deployment/validation assets/.tmp contents ทุกชิ้น ตรวจ code paths, registration, schema/migrations, manifests และ test definitions โดยตรง ส่วน presentation/CSS/assets ตรวจโครงสร้างและ control/import references ตามความเกี่ยวข้อง

จบการศึกษา Multi-tenant เท่านั้น ไม่มี implementation/refactor/provider removal/schema edit/branch merge/commit/push หรือเริ่ม integration planning
## ภาคผนวก A — Complete tracked-file inventory

รายการนี้มาจาก git ls-tree ของ source commit ไม่ใช่ Working Tree; รวม source, configuration, documentation, tests, scripts, migrations และ assets รายชื่อไฟล์ไม่ใช่การรับรองเนื้อหาของ historical operational artifacts.

จำนวน tracked files: **389**; Prisma models: **30**; migrations: **10**.

```text
.dockerignore
.env.example
.gitignore
.tmp/ai-fallback-apply-baseline.json
.tmp/ai-fallback-fix.patch
.tmp/deadline-apply-checks.json
.tmp/deadline-apply-db-after.json
.tmp/deadline-apply-db-before.json
.tmp/deadline-apply-files-before.json
.tmp/deadline-apply-final-report.md
.tmp/deadline-aware-ai.patch
.tmp/deadline-db-check.cjs
.tmp/deadline-pipeline-manifest.json
.tmp/deadline-pipeline-report.md
.tmp/deadline-restart-processes.json
.tmp/deadline-runtime-verification.json
AGENTS.md
Dockerfile
README.md
apps/ai-service/package.json
apps/ai-service/scripts/ai-behavior.test.cjs
apps/ai-service/scripts/deadline-pipeline.test.cjs
apps/ai-service/scripts/fallback-diagnostics.test.cjs
apps/ai-service/scripts/merchant-policy.test.cjs
apps/ai-service/scripts/service-auth.test.cjs
apps/ai-service/src/index.ts
apps/ai-service/src/modules/context-builder/index.ts
apps/ai-service/src/modules/embeddings/index.ts
apps/ai-service/src/modules/evaluation/index.ts
apps/ai-service/src/modules/guardrails/index.ts
apps/ai-service/src/modules/intent-classifier/index.ts
apps/ai-service/src/modules/llm/gemini-client.ts
apps/ai-service/src/modules/llm/index.ts
apps/ai-service/src/modules/llm/llm.types.ts
apps/ai-service/src/modules/memory/index.ts
apps/ai-service/src/modules/merchant-policy/index.ts
apps/ai-service/src/modules/mock-ai-reply/index.ts
apps/ai-service/src/modules/mock-ai-reply/trusted-catalog.ts
apps/ai-service/src/modules/openai-client/index.ts
apps/ai-service/src/modules/prompt-manager/index.ts
apps/ai-service/src/modules/rag/document-chunker.ts
apps/ai-service/src/modules/rag/index.ts
apps/ai-service/src/modules/rag/vector-document.builder.ts
apps/ai-service/src/modules/vector-store/index.ts
apps/ai-service/src/request-budget.ts
apps/ai-service/src/service-auth.ts
apps/ai-service/src/service-token-policy.ts
apps/ai-service/src/types/ai-contract.types.ts
apps/ai-service/src/types/ai-response.ts
apps/ai-service/tsconfig.json
apps/api/package.json
apps/api/prisma/migrations/20260620085648_phase_2_foundation/migration.sql
apps/api/prisma/migrations/20260923000000_google_oauth/migration.sql
apps/api/prisma/migrations/20260929000000_line_login/migration.sql
apps/api/prisma/migrations/20261002000000_store_information_catalog_import/migration.sql
apps/api/prisma/migrations/20261003010000_line_credential_states/migration.sql
apps/api/prisma/migrations/20261003020000_line_credential_columns/migration.sql
apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql
apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql
apps/api/prisma/migrations/20261006000000_merchant_ai_context_settings/migration.sql
apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql
apps/api/prisma/migrations/migration_lock.toml
apps/api/prisma/preflight/phase-b.sql
apps/api/prisma/provisioning/api-runtime-grants.sql
apps/api/prisma/schema.prisma
apps/api/prisma/seed.ts
apps/api/scripts/prisma-runner.cjs
apps/api/scripts/seed-runner.cjs
apps/api/scripts/test-activation-db.cjs
apps/api/scripts/test-phase-b-db.cjs
apps/api/scripts/test-phase-cd-db.cjs
apps/api/scripts/test-tenant-security-db.cjs
apps/api/src/app.module.ts
apps/api/src/auth/auth-http.ts
apps/api/src/auth/auth-session.service.ts
apps/api/src/auth/auth.controller.ts
apps/api/src/auth/auth.module.ts
apps/api/src/auth/google-auth.service.ts
apps/api/src/auth/internal-service.guard.ts
apps/api/src/auth/line-auth.service.ts
apps/api/src/auth/service-token-policy.ts
apps/api/src/auth/service-token.ts
apps/api/src/common/placeholders/placeholder-resource.factory.ts
apps/api/src/common/placeholders/scaffold-policy.ts
apps/api/src/health/health.controller.ts
apps/api/src/health/health.module.ts
apps/api/src/health/health.service.ts
apps/api/src/main.ts
apps/api/src/modules/ai-action-logs.module.ts
apps/api/src/modules/ai-integration/README.md
apps/api/src/modules/ai-integration/ai-chat-request.mapper.ts
apps/api/src/modules/ai-integration/ai-contract.types.ts
apps/api/src/modules/ai-integration/ai-integration.module.ts
apps/api/src/modules/ai-integration/ai-integration.service.ts
apps/api/src/modules/ai-integration/dto/ai-chat-request.dto.ts
apps/api/src/modules/ai-settings.module.ts
apps/api/src/modules/catalog-imports/catalog-imports.controller.ts
apps/api/src/modules/catalog-imports/catalog-imports.module.ts
apps/api/src/modules/catalog-imports/catalog-imports.service.ts
apps/api/src/modules/catalog-imports/catalog-parser.ts
apps/api/src/modules/catalog-imports/catalog-parser.worker.ts
apps/api/src/modules/catalog-imports/catalog-types.ts
apps/api/src/modules/channels.module.ts
apps/api/src/modules/conversations.module.ts
apps/api/src/modules/conversations/conversations.controller.ts
apps/api/src/modules/conversations/conversations.service.ts
apps/api/src/modules/conversations/dto/latest-message.dto.ts
apps/api/src/modules/customer-memories.module.ts
apps/api/src/modules/customers.module.ts
apps/api/src/modules/guardrail-events.module.ts
apps/api/src/modules/handover-assignments.module.ts
apps/api/src/modules/handover-messages.module.ts
apps/api/src/modules/handover-tickets.module.ts
apps/api/src/modules/internal-ai/README.md
apps/api/src/modules/internal-ai/internal-ai.controller.ts
apps/api/src/modules/internal-ai/internal-ai.module.ts
apps/api/src/modules/internal-ai/internal-ai.service.ts
apps/api/src/modules/internal-ai/vector-sync.dto.ts
apps/api/src/modules/knowledge-base-documents.module.ts
apps/api/src/modules/line-webhook-events.module.ts
apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts
apps/api/src/modules/line-webhooks/line-signature.service.ts
apps/api/src/modules/line-webhooks/line-webhooks.controller.ts
apps/api/src/modules/line-webhooks/line-webhooks.module.ts
apps/api/src/modules/line-webhooks/line-webhooks.service.ts
apps/api/src/modules/line-webhooks/types/line-webhook.types.ts
apps/api/src/modules/merchant-activation/activation-readiness.ts
apps/api/src/modules/merchant-activation/activation.dto.ts
apps/api/src/modules/merchant-activation/merchant-activation.controller.ts
apps/api/src/modules/merchant-activation/merchant-activation.guard.ts
apps/api/src/modules/merchant-activation/merchant-activation.module.ts
apps/api/src/modules/merchant-activation/merchant-activation.service.ts
apps/api/src/modules/merchant-ai-settings/ai-policy.resolver.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.controller.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.dto.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.guard.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts
apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.types.ts
apps/api/src/modules/merchant-line/line-provider.adapter.ts
apps/api/src/modules/merchant-line/merchant-line.controller.ts
apps/api/src/modules/merchant-line/merchant-line.dto.ts
apps/api/src/modules/merchant-line/merchant-line.guard.ts
apps/api/src/modules/merchant-line/merchant-line.module.ts
apps/api/src/modules/merchant-line/merchant-line.service.ts
apps/api/src/modules/merchant-users.module.ts
apps/api/src/modules/merchants.module.ts
apps/api/src/modules/messages.module.ts
apps/api/src/modules/onboarding/onboarding-status.ts
apps/api/src/modules/onboarding/onboarding.controller.ts
apps/api/src/modules/onboarding/onboarding.module.ts
apps/api/src/modules/onboarding/onboarding.service.ts
apps/api/src/modules/permissions.module.ts
apps/api/src/modules/platforms.module.ts
apps/api/src/modules/product-images.module.ts
apps/api/src/modules/product-variants.module.ts
apps/api/src/modules/products.module.ts
apps/api/src/modules/prompt-versions.module.ts
apps/api/src/modules/roles.module.ts
apps/api/src/modules/store-information/store-information.controller.ts
apps/api/src/modules/store-information/store-information.dto.ts
apps/api/src/modules/store-information/store-information.module.ts
apps/api/src/modules/store-information/store-information.service.ts
apps/api/src/modules/users.module.ts
apps/api/src/modules/vector-documents.module.ts
apps/api/src/prisma/prisma.module.ts
apps/api/src/prisma/prisma.service.ts
apps/api/src/prisma/runtime-role.ts
apps/api/src/security/credential-cipher.service.ts
apps/api/src/security/credential-encryption.module.ts
apps/api/tests/catalog-parser.test.cjs
apps/api/tests/deadline-pipeline.test.cjs
apps/api/tests/generation-diagnostics.test.cjs
apps/api/tests/helpers/latest-messages-fixture.cjs
apps/api/tests/latest-messages.test.cjs
apps/api/tests/merchant-activation-db.test.cjs
apps/api/tests/merchant-activation.test.cjs
apps/api/tests/merchant-ai-settings-db.test.cjs
apps/api/tests/merchant-ai-settings.test.cjs
apps/api/tests/merchant-line-configure.test.cjs
apps/api/tests/onboarding-db.test.cjs
apps/api/tests/onboarding.test.cjs
apps/api/tests/phase-b-db.test.cjs
apps/api/tests/phase-b.test.cjs
apps/api/tests/phase-cd-db.test.cjs
apps/api/tests/phase-cd.test.cjs
apps/api/tests/store-information-db.test.cjs
apps/api/tests/store-information.test.cjs
apps/api/tests/tenant-security-db.test.cjs
apps/api/tests/tenant-security.test.cjs
apps/api/tsconfig.build.json
apps/api/tsconfig.json
apps/web/app/dashboard/conversations/page.tsx
apps/web/app/dashboard/faq/page.tsx
apps/web/app/dashboard/handover/page.tsx
apps/web/app/dashboard/layout.tsx
apps/web/app/dashboard/page.tsx
apps/web/app/dashboard/products/page.tsx
apps/web/app/dashboard/providers.tsx
apps/web/app/dashboard/settings/page.tsx
apps/web/app/globals.css
apps/web/app/layout.tsx
apps/web/app/login/login.module.css
apps/web/app/login/page.tsx
apps/web/app/merchants/[merchantId]/page.tsx
apps/web/app/merchants/new/create-merchant-form.tsx
apps/web/app/merchants/new/page.tsx
apps/web/app/merchants/page.tsx
apps/web/app/onboarding/[step]/page.tsx
apps/web/app/onboarding/error.tsx
apps/web/app/onboarding/layout.tsx
apps/web/app/onboarding/loading.tsx
apps/web/app/onboarding/not-found.tsx
apps/web/app/onboarding/onboarding.module.css
apps/web/app/onboarding/page.tsx
apps/web/app/onboarding/store-information/page.tsx
apps/web/app/onboarding/store/page.tsx
apps/web/app/page.tsx
apps/web/app/plain-auth.module.css
apps/web/components/auth/logout-button.tsx
apps/web/components/dashboard/LiveMessagesEmpty.tsx
apps/web/components/dashboard/LiveMessagesError.tsx
apps/web/components/dashboard/LiveMessagesFeed.tsx
apps/web/components/dashboard/LiveMessagesSkeleton.tsx
apps/web/components/dashboard/ai-assistant-panel.tsx
apps/web/components/dashboard/ai-knowledge-card.tsx
apps/web/components/dashboard/ai-performance-card.tsx
apps/web/components/dashboard/channel-distribution-chart.tsx
apps/web/components/dashboard/conversation-workspace.tsx
apps/web/components/dashboard/customer-issues-card.tsx
apps/web/components/dashboard/dashboard-overview.tsx
apps/web/components/dashboard/dashboard-shell.tsx
apps/web/components/dashboard/footer-banner.tsx
apps/web/components/dashboard/merchant-ai-control.tsx
apps/web/components/dashboard/merchant-dashboard.module.css
apps/web/components/dashboard/merchant-owner-dashboard.tsx
apps/web/components/dashboard/message-overview-chart.tsx
apps/web/components/dashboard/recent-orders-card.tsx
apps/web/components/dashboard/sidebar.tsx
apps/web/components/dashboard/stat-card.tsx
apps/web/components/dashboard/system-status-grid.tsx
apps/web/components/dashboard/top-navbar.tsx
apps/web/components/dashboard/top-products-card.tsx
apps/web/components/dashboard/welcome-banner.tsx
apps/web/components/onboarding/activation-page.tsx
apps/web/components/onboarding/activation-sections.tsx
apps/web/components/onboarding/activation.module.css
apps/web/components/onboarding/ai-context-preview.tsx
apps/web/components/onboarding/ai-context-sections.tsx
apps/web/components/onboarding/ai-context-settings.tsx
apps/web/components/onboarding/ai-context.module.css
apps/web/components/onboarding/catalog-import.tsx
apps/web/components/onboarding/line-connection-form.tsx
apps/web/components/onboarding/line-connection-setup.tsx
apps/web/components/onboarding/line-connection.module.css
apps/web/components/onboarding/onboarding-branding.tsx
apps/web/components/onboarding/onboarding-progress.tsx
apps/web/components/onboarding/onboarding-shell.tsx
apps/web/components/onboarding/profile-avatar.tsx
apps/web/components/onboarding/status-refresh.tsx
apps/web/components/onboarding/store-information-form.module.css
apps/web/components/onboarding/store-information-form.tsx
apps/web/components/ui/Badge.tsx
apps/web/components/ui/Button.tsx
apps/web/components/ui/Card.tsx
apps/web/components/ui/DataTable.tsx
apps/web/components/ui/EmptyState.tsx
apps/web/components/ui/PageHeader.tsx
apps/web/components/ui/Progress.tsx
apps/web/components/ui/Sidebar.tsx
apps/web/data/mock-live-messages.ts
apps/web/hooks/use-dashboard-readiness.ts
apps/web/hooks/use-merchant-activation.ts
apps/web/hooks/useLatestMessages.ts
apps/web/images/Login/hero.png
apps/web/images/Onboarding Progress/hero.png
apps/web/images/logo.png
apps/web/images/logoofull.png
apps/web/lib/activation-view-model.ts
apps/web/lib/ai-context-settings.ts
apps/web/lib/api.ts
apps/web/lib/auth.ts
apps/web/lib/dashboard-model.ts
apps/web/lib/dashboard.mock.ts
apps/web/lib/line-webhook-url.ts
apps/web/lib/merchant-activation-api.ts
apps/web/lib/merchant-ai-settings-api.ts
apps/web/lib/merchant-ai-settings.ts
apps/web/lib/merchant-line-api.ts
apps/web/lib/merchants.ts
apps/web/lib/mock-data.ts
apps/web/lib/onboarding.ts
apps/web/lib/store-information-types.ts
apps/web/lib/store-information.ts
apps/web/lib/user-display.ts
apps/web/lib/utils.ts
apps/web/next-env.d.ts
apps/web/next.config.mjs
apps/web/package.json
apps/web/postcss.config.mjs
apps/web/public/images/Login/hero.png
apps/web/public/images/logo.png
apps/web/public/images/logoofull.png
apps/web/public/images/onboarding/hero.png
apps/web/public/templates/catalog.csv
apps/web/public/templates/catalog.xlsx
apps/web/tailwind.config.ts
apps/web/tests/ai-context-interactions.cjs
apps/web/tests/ai-context-ui.cjs
apps/web/tests/dashboard-interactions.cjs
apps/web/tests/dashboard-model.test.cjs
apps/web/tests/dashboard-owner-ui.cjs
apps/web/tests/latest-messages-api.test.cjs
apps/web/tests/latest-messages-ui.cjs
apps/web/tests/line-webhook-url.test.cjs
apps/web/tests/merchant-activation-api.test.cjs
apps/web/tests/merchant-line-api.test.cjs
apps/web/tests/onboarding-ui.cjs
apps/web/tests/responsive-ui.cjs
apps/web/tsconfig.json
apps/web/types/live-message.ts
apps/web/types/styles.d.ts
docker-compose.yml
docs/api-contract/phase-2-draft.md
docs/architecture/activation-onboarding.md
docs/architecture/ai-context-onboarding.md
docs/architecture/line-onboarding.md
docs/architecture/mcp-phase-2.md
docs/architecture/merchant-ai-activation.md
docs/architecture/merchant-owner-dashboard.md
docs/architecture/onboarding.md
docs/architecture/phase-a1-latest-messages.md
docs/architecture/phase-a2-security.md
docs/architecture/phase-b-security.md
docs/architecture/phase-cd-tenant-line.md
docs/architecture/repo-structure.md
docs/architecture/responsive-ui.md
docs/architecture/store-onboarding.md
docs/database/phase-2-schema.md
docs/deployment/final-line-rollout.md
docs/deployment/local-database-preparation.md
docs/deployment/local-deployment-20261005.md
docs/deployment/local-environment-preparation.md
docs/deployment/phase-b-runbook.md
docs/deployment/phase-cd-runbook.md
docs/deployment/runtime.env.example
docs/integrations/google-oauth.md
docs/integrations/line-local-testing.md
docs/integrations/line-login.md
docs/sprint-plan/phase-2-overview.md
docs/sprint-plan/team-assignment.md
docs/validation/activation-ui.md
docs/validation/ai-context-ui.md
docs/validation/line-1440.png
docs/validation/line-1920.png
docs/validation/line-320.png
docs/validation/line-390.png
docs/validation/line-768.png
docs/validation/line-onboarding.md
docs/validation/line-runtime-fix.md
docs/validation/local-docker-login.md
docs/validation/login-docker-desktop.png
docs/validation/login-docker-mobile.png
docs/validation/merchant-ai-activation-rollout.md
docs/validation/merchant-ai-activation.md
docs/validation/merchant-ai-context-settings.md
docs/validation/merchant-owner-dashboard.md
docs/validation/onboarding-desktop.png
docs/validation/onboarding-mobile.png
docs/validation/onboarding.md
docs/validation/phase-b.md
docs/validation/phase-cd.md
docs/validation/responsive-ui.md
docs/validation/step-6-dashboard-navigation.md
docs/validation/step6-final-verification.md
docs/validation/store-desktop.png
docs/validation/store-mobile.png
docs/validation/store-onboarding.md
e 2 and LINE OA frontend
package.json
packages/config/package.json
packages/config/src/index.ts
packages/config/tsconfig.json
packages/shared/package.json
packages/shared/src/index.ts
packages/shared/tsconfig.json
pnpm-lock.yaml
pnpm-workspace.yaml
scripts/line-webhook-gateway.cjs
tsconfig.base.json
```

## ภาคผนวก B — Complete Prisma schema / field dictionary

VERIFIED: apps/api/prisma/schema.prisma ที่ commit d936580c06f7af8ef27fc14da7c57a2edf5a28e7 แสดงทุก field/type/default/nullability/PK/FK/relation/index/unique/delete behavior พร้อม original line number; เลขบรรทัดด้านซ้ายเป็น annotation ของรายงาน ไม่ใช่ส่วนของ Prisma syntax. SQL-only constraints เพิ่มเติมอยู่หัวข้อ 7.3 และภาคผนวก D.

```text
   1: generator client {
   2:   provider = "prisma-client-js"
   3: }
   4: 
   5: datasource db {
   6:   provider = "postgresql"
   7:   url      = env("DATABASE_URL")
   8: }
   9: 
  10: 
  11: enum UserStatus {
  12:   ACTIVE    @map("active")
  13:   INACTIVE  @map("inactive")
  14:   SUSPENDED @map("suspended")
  15:   DELETED   @map("deleted")
  16: }
  17: 
  18: enum MerchantStatus {
  19:   ACTIVE    @map("active")
  20:   INACTIVE  @map("inactive")
  21:   SUSPENDED @map("suspended")
  22:   TRIAL     @map("trial")
  23: }
  24: 
  25: enum ChannelStatus {
  26:   CONFIGURED           @map("configured")
  27:   CREDENTIALS_VERIFIED @map("credentials_verified")
  28:   WEBHOOK_PENDING      @map("webhook_pending")
  29:   ERROR                @map("error")
  30:   CONNECTED     @map("connected")
  31:   DISCONNECTED  @map("disconnected")
  32:   INVALID_TOKEN @map("invalid_token")
  33:   DISABLED      @map("disabled")
  34: }
  35: 
  36: enum ProductStatus {
  37:   DRAFT    @map("draft")
  38:   ACTIVE   @map("active")
  39:   INACTIVE @map("inactive")
  40:   ARCHIVED @map("archived")
  41: }
  42: 
  43: enum DocumentStatus {
  44:   ACTIVE   @map("active")
  45:   INACTIVE @map("inactive")
  46:   ARCHIVED @map("archived")
  47:   OUTDATED @map("outdated")
  48: }
  49: 
  50: enum ConversationStatus {
  51:   AI_ACTIVE          @map("ai_active")
  52:   HANDOVER_REQUESTED @map("handover_requested")
  53:   HUMAN_ACTIVE       @map("human_active")
  54:   RESOLVED           @map("resolved")
  55:   CLOSED             @map("closed")
  56: }
  57: 
  58: enum SenderType {
  59:   CUSTOMER    @map("customer")
  60:   AI          @map("ai")
  61:   HUMAN_AGENT @map("human_agent")
  62:   SYSTEM      @map("system")
  63: }
  64: 
  65: enum MessageType {
  66:   TEXT          @map("text")
  67:   IMAGE         @map("image")
  68:   STICKER       @map("sticker")
  69:   PRODUCT_CARD  @map("product_card")
  70:   ORDER_SUMMARY @map("order_summary")
  71:   PAYMENT_QR    @map("payment_qr")
  72:   SYSTEM_EVENT  @map("system_event")
  73: }
  74: 
  75: enum TicketStatus {
  76:   OPEN        @map("open")
  77:   ASSIGNED    @map("assigned")
  78:   IN_PROGRESS @map("in_progress")
  79:   RESOLVED    @map("resolved")
  80:   CLOSED      @map("closed")
  81: }
  82: 
  83: enum TicketPriority {
  84:   LOW    @map("low")
  85:   MEDIUM @map("medium")
  86:   HIGH   @map("high")
  87:   URGENT @map("urgent")
  88: }
  89: 
  90: enum AiActionStatus {
  91:   PROPOSED              @map("proposed")
  92:   VALIDATED             @map("validated")
  93:   REJECTED              @map("rejected")
  94:   EXECUTED              @map("executed")
  95:   HUMAN_REVIEW_REQUIRED @map("human_review_required")
  96:   FAILED                @map("failed")
  97: }
  98: 
  99: enum GuardrailSeverity {
 100:   LOW      @map("low")
 101:   MEDIUM   @map("medium")
 102:   HIGH     @map("high")
 103:   CRITICAL @map("critical")
 104: }
 105: 
 106: model User {
 107:   id                            String               @id @default(uuid()) @db.Uuid
 108:   name                          String               @db.VarChar(255)
 109:   email                         String?              @unique @db.VarChar(255)
 110:   passwordHash                  String?              @map("password_hash") @db.VarChar(255)
 111:   googleId                      String?              @unique @map("google_id") @db.VarChar(255)
 112:   lineId                        String?              @unique @map("line_id") @db.VarChar(255)
 113:   sessions                      AuthSession[]
 114:   activatedAiSettings           AiSetting[]          @relation("AiActivationActor")
 115:   globalRole                    String               @map("global_role") @db.VarChar(50)
 116:   status                        UserStatus           @default(ACTIVE)
 117:   merchantUsers                 MerchantUser[]
 118:   handoverMessagesSent          HandoverMessage[]    @relation("HandoverMessageSenderUser")
 119:   assignedChattoAdminTickets    HandoverTicket[]     @relation("HandoverTicketAssignedChattoAdmin")
 120:   assignedAgentHandoverHistory  HandoverAssignment[] @relation("HandoverAssignmentAssignedAgent")
 121:   assignedByHandoverHistory     HandoverAssignment[] @relation("HandoverAssignmentAssignedBy")
 122:   createdAt                     DateTime             @default(now()) @map("created_at")
 123:   updatedAt                     DateTime             @updatedAt @map("updated_at")
 124: 
 125:   @@map("users")
 126: }
 127: 
 128: model AuthSession {
 129:   id        String   @id @default(uuid()) @db.Uuid
 130:   tokenHash String   @unique @map("token_hash") @db.VarChar(64)
 131:   userId    String   @map("user_id") @db.Uuid
 132:   expiresAt DateTime @map("expires_at")
 133:   user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
 134: 
 135:   @@index([userId])
 136:   @@index([expiresAt])
 137:   @@map("auth_sessions")
 138: }
 139: 
 140: model GoogleOAuthAttempt {
 141:   stateHash   String   @id @map("state_hash") @db.VarChar(64)
 142:   browserHash String   @map("browser_hash") @db.VarChar(64)
 143:   verifier    String   @db.VarChar(128)
 144:   nonce       String   @db.VarChar(128)
 145:   expiresAt   DateTime @map("expires_at")
 146: 
 147:   @@index([expiresAt])
 148:   @@map("google_oauth_attempts")
 149: }
 150: 
 151: model LineOAuthAttempt {
 152:   stateHash   String   @id @map("state_hash") @db.VarChar(64)
 153:   browserHash String   @map("browser_hash") @db.VarChar(64)
 154:   verifier    String   @db.VarChar(128)
 155:   nonce       String   @db.VarChar(128)
 156:   expiresAt   DateTime @map("expires_at")
 157: 
 158:   @@index([expiresAt])
 159:   @@map("line_oauth_attempts")
 160: }
 161: 
 162: model Merchant {
 163:   id                     String                  @id @default(uuid()) @db.Uuid
 164:   shopName               String                  @map("shop_name") @db.VarChar(255)
 165:   slug                   String                  @unique @db.VarChar(255)
 166:   businessCategory       String?                 @map("business_category") @db.VarChar(255)
 167:   operatingHours         String?                 @map("operating_hours") @db.VarChar(255)
 168:   description            String?                 @db.Text
 169:   phone                  String?                 @db.VarChar(50)
 170:   email                  String?                 @db.VarChar(255)
 171:   address                String?                 @db.Text
 172:   informationRevision    Int                     @default(0) @map("information_revision")
 173:   onboardingRequestId    String?                 @unique @map("onboarding_request_id") @db.Uuid
 174:   status                 MerchantStatus          @default(TRIAL)
 175:   merchantUsers          MerchantUser[]
 176:   channels               Channel[]
 177:   lineWebhookEvents      LineWebhookEvent[]
 178:   products               Product[]
 179:   productVariants        ProductVariant[]
 180:   productImages          ProductImage[]
 181:   catalogImports         CatalogImport[]
 182:   knowledgeBaseDocuments KnowledgeBaseDocument[]
 183:   vectorDocuments        VectorDocument[]
 184:   customers              Customer[]
 185:   conversations          Conversation[]
 186:   messages               Message[]
 187:   aiSettings             AiSetting[]
 188:   aiActionLogs           AiActionLog[]
 189:   guardrailEvents        GuardrailEvent[]
 190:   customerMemories       CustomerMemory[]
 191:   handoverTickets        HandoverTicket[]
 192:   handoverMessages       HandoverMessage[]
 193:   handoverAssignments    HandoverAssignment[]
 194:   createdAt              DateTime                @default(now()) @map("created_at")
 195:   updatedAt              DateTime                @updatedAt @map("updated_at")
 196: 
 197:   @@map("merchants")
 198: }
 199: 
 200: model CatalogImport {
 201:   id           String   @id @default(uuid()) @db.Uuid
 202:   merchantId   String   @map("merchant_id") @db.Uuid
 203:   uploadedById String   @map("uploaded_by_id") @db.Uuid
 204:   originalName String   @map("original_name") @db.VarChar(255)
 205:   format       String   @db.VarChar(10)
 206:   mimeType     String   @map("mime_type") @db.VarChar(100)
 207:   byteSize     Int      @map("byte_size")
 208:   sha256       String   @db.VarChar(64)
 209:   storageKey   String?  @map("storage_key") @db.VarChar(100)
 210:   status       String   @db.VarChar(20)
 211:   preview      Json?
 212:   error        String?  @db.VarChar(500)
 213:   createdCount Int      @default(0) @map("created_count")
 214:   updatedCount Int      @default(0) @map("updated_count")
 215:   rejectedCount Int     @default(0) @map("rejected_count")
 216:   confirmedById String? @map("confirmed_by_id") @db.Uuid
 217:   confirmedAt  DateTime? @map("confirmed_at")
 218:   expiresAt    DateTime @map("expires_at")
 219:   createdAt    DateTime @default(now()) @map("created_at")
 220:   updatedAt    DateTime @updatedAt @map("updated_at")
 221:   merchant     Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 222: 
 223:   @@unique([merchantId, sha256])
 224:   @@index([status, expiresAt])
 225:   @@index([merchantId, createdAt])
 226:   @@map("catalog_imports")
 227: }
 228: 
 229: model Role {
 230:   id              String           @id @default(uuid()) @db.Uuid
 231:   name            String           @db.VarChar(100)
 232:   description     String?          @db.Text
 233:   status          String           @db.VarChar(50)
 234:   merchantUsers   MerchantUser[]
 235:   rolePermissions RolePermission[]
 236:   createdAt       DateTime         @default(now()) @map("created_at")
 237:   updatedAt       DateTime         @updatedAt @map("updated_at")
 238: 
 239:   @@map("roles")
 240: }
 241: 
 242: model Permission {
 243:   id              String           @id @default(uuid()) @db.Uuid
 244:   key             String           @unique @db.VarChar(150)
 245:   description     String?          @db.Text
 246:   rolePermissions RolePermission[]
 247:   createdAt       DateTime         @default(now()) @map("created_at")
 248:   updatedAt       DateTime         @updatedAt @map("updated_at")
 249: 
 250:   @@map("permissions")
 251: }
 252: 
 253: model RolePermission {
 254:   id           String     @id @default(uuid()) @db.Uuid
 255:   roleId       String     @db.Uuid @map("role_id")
 256:   permissionId String     @db.Uuid @map("permission_id")
 257:   role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
 258:   permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)
 259: 
 260:   @@unique([roleId, permissionId])
 261:   @@index([roleId])
 262:   @@index([permissionId])
 263:   @@map("role_permissions")
 264: }
 265: 
 266: model MerchantUser {
 267:   id              String          @id @default(uuid()) @db.Uuid
 268:   merchantId      String          @db.Uuid @map("merchant_id")
 269:   userId          String          @db.Uuid @map("user_id")
 270:   roleId          String          @db.Uuid @map("role_id")
 271:   customPermissions Json?         @map("custom_permissions")
 272:   status          UserStatus      @default(ACTIVE)
 273:   merchant        Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 274:   user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
 275:   role            Role            @relation(fields: [roleId], references: [id], onDelete: Restrict)
 276:   assignedTickets HandoverTicket[] @relation("HandoverTicketAssignedMerchantUser")
 277:   createdAt       DateTime        @default(now()) @map("created_at")
 278:   updatedAt       DateTime        @updatedAt @map("updated_at")
 279: 
 280:   @@unique([merchantId, userId])
 281:   @@index([merchantId])
 282:   @@index([userId])
 283:   @@index([roleId])
 284:   @@map("merchant_users")
 285: }
 286: 
 287: model Platform {
 288:   id        String    @id @default(uuid()) @db.Uuid
 289:   code      String    @unique @db.VarChar(50)
 290:   name      String    @db.VarChar(100)
 291:   status    String    @db.VarChar(50)
 292:   channels  Channel[]
 293:   createdAt DateTime  @default(now()) @map("created_at")
 294:   updatedAt DateTime  @updatedAt @map("updated_at")
 295: 
 296:   @@map("platforms")
 297: }
 298: 
 299: model Channel {
 300:   id                    String        @id @default(uuid()) @db.Uuid
 301:   merchantId            String        @db.Uuid @map("merchant_id")
 302:   platformId            String        @db.Uuid @map("platform_id")
 303:   channelName           String        @map("channel_name") @db.VarChar(255)
 304:   externalChannelId     String?       @map("external_channel_id") @db.VarChar(255)
 305:   accessTokenEncrypted  String?       @map("access_token_encrypted") @db.Text
 306:   refreshTokenEncrypted String?       @map("refresh_token_encrypted") @db.Text
 307:   channelSecretEncrypted String?      @map("channel_secret_encrypted") @db.Text
 308:   webhookUrl            String?       @map("webhook_url") @db.Text
 309:   isConnected           Boolean       @default(false) @map("is_connected")
 310:   credentialRevision    Int           @default(0) @map("credential_revision")
 311:   credentialsVerifiedAt DateTime?     @map("credentials_verified_at")
 312:   webhookVerifiedAt     DateTime?     @map("webhook_verified_at")
 313:   lineBotUserId         String?       @map("line_bot_user_id") @db.VarChar(33)
 314:   lineClaimedAt         DateTime?     @map("line_claimed_at")
 315:   status                ChannelStatus @default(DISCONNECTED)
 316:   merchant              Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 317:   platform              Platform      @relation(fields: [platformId], references: [id], onDelete: Restrict)
 318:   lineWebhookEvents     LineWebhookEvent[]
 319:   customers             Customer[]
 320:   conversations         Conversation[]
 321:   createdAt             DateTime      @default(now()) @map("created_at")
 322:   updatedAt             DateTime      @updatedAt @map("updated_at")
 323: 
 324:   @@unique([merchantId, platformId, externalChannelId])
 325:   @@unique([merchantId, id])
 326:   @@index([merchantId])
 327:   @@index([platformId])
 328:   @@index([externalChannelId])
 329:   @@map("channels")
 330: }
 331: 
 332: model LineWebhookEvent {
 333:   id             String    @id @default(uuid()) @db.Uuid
 334:   merchantId     String    @db.Uuid @map("merchant_id")
 335:   channelId      String    @db.Uuid @map("channel_id")
 336:   webhookEventId String    @unique @map("webhook_event_id") @db.VarChar(255)
 337:   eventType      String    @map("event_type") @db.VarChar(100)
 338:   rawPayload     Json      @map("raw_payload")
 339:   isDuplicate    Boolean   @default(false) @map("is_duplicate")
 340:   processedAt    DateTime? @map("processed_at")
 341:   merchant       Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 342:   channel        Channel   @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "line_webhook_events_tenant_channel_fkey")
 343:   createdAt      DateTime  @default(now()) @map("created_at")
 344: 
 345:   @@index([merchantId])
 346:   @@index([channelId])
 347:   @@map("line_webhook_events")
 348: }
 349: 
 350: model Product {
 351:   id          String        @id @default(uuid()) @db.Uuid
 352:   merchantId  String        @db.Uuid @map("merchant_id")
 353:   name        String        @db.VarChar(255)
 354:   description String?       @db.Text
 355:   category    String?       @db.VarChar(255)
 356:   brand       String?       @db.VarChar(255)
 357:   status      ProductStatus @default(DRAFT)
 358:   merchant    Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 359:   variants    ProductVariant[]
 360:   images      ProductImage[]
 361:   createdAt   DateTime      @default(now()) @map("created_at")
 362:   updatedAt   DateTime      @updatedAt @map("updated_at")
 363: 
 364:   @@index([merchantId])
 365:   @@unique([merchantId, id])
 366:   @@map("products")
 367: }
 368: 
 369: model ProductVariant {
 370:   id                String        @id @default(uuid()) @db.Uuid
 371:   merchantId        String        @db.Uuid @map("merchant_id")
 372:   productId         String        @db.Uuid @map("product_id")
 373:   variantName       String        @map("variant_name") @db.VarChar(255)
 374:   sku               String?       @db.VarChar(100)
 375:   color             String?       @db.VarChar(100)
 376:   size              String?       @db.VarChar(100)
 377:   price             Decimal?      @db.Decimal(12, 2)
 378:   currency          String?       @db.VarChar(10)
 379:   stockOnHand       Int?          @map("stock_on_hand")
 380:   stockReserved     Int?          @map("stock_reserved")
 381:   lowStockThreshold Int?          @map("low_stock_threshold")
 382:   status            ProductStatus @default(DRAFT)
 383:   merchant          Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 384:   product           Product       @relation(fields: [merchantId, productId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "product_variants_tenant_product_fkey")
 385:   createdAt         DateTime      @default(now()) @map("created_at")
 386:   updatedAt         DateTime      @updatedAt @map("updated_at")
 387: 
 388:   @@index([merchantId])
 389:   @@index([productId])
 390:   @@map("product_variants")
 391: }
 392: 
 393: model ProductImage {
 394:   id         String   @id @default(uuid()) @db.Uuid
 395:   merchantId String   @db.Uuid @map("merchant_id")
 396:   productId  String   @db.Uuid @map("product_id")
 397:   imageUrl   String   @map("image_url") @db.Text
 398:   altText    String?  @map("alt_text") @db.VarChar(255)
 399:   sortOrder  Int      @default(0) @map("sort_order")
 400:   merchant   Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 401:   product    Product  @relation(fields: [merchantId, productId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "product_images_tenant_product_fkey")
 402:   createdAt  DateTime @default(now()) @map("created_at")
 403: 
 404:   @@index([merchantId])
 405:   @@index([productId])
 406:   @@map("product_images")
 407: }
 408: 
 409: model KnowledgeBaseDocument {
 410:   id         String         @id @default(uuid()) @db.Uuid
 411:   merchantId String         @db.Uuid @map("merchant_id")
 412:   type       String         @db.VarChar(100)
 413:   title      String         @db.VarChar(255)
 414:   content    String         @db.Text
 415:   status     DocumentStatus @default(ACTIVE)
 416:   merchant   Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 417:   createdAt  DateTime       @default(now()) @map("created_at")
 418:   updatedAt  DateTime       @updatedAt @map("updated_at")
 419: 
 420:   @@index([merchantId])
 421:   @@map("knowledge_base_documents")
 422: }
 423: 
 424: model VectorDocument {
 425:   id         String         @id @default(uuid()) @db.Uuid
 426:   merchantId String         @db.Uuid @map("merchant_id")
 427:   sourceType String         @map("source_type") @db.VarChar(100)
 428:   sourceId   String         @map("source_id") @db.Uuid
 429:   chunkText  String         @map("chunk_text") @db.Text
 430:   /// TODO: Replace Json embedding with pgvector in production.
 431:   embedding  Json?
 432:   metadata   Json?
 433:   status     DocumentStatus @default(ACTIVE)
 434:   merchant   Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 435:   createdAt  DateTime       @default(now()) @map("created_at")
 436:   updatedAt  DateTime       @updatedAt @map("updated_at")
 437: 
 438:   @@index([merchantId])
 439:   @@index([sourceId])
 440:   @@index([sourceType])
 441:   @@map("vector_documents")
 442: }
 443: 
 444: model Customer {
 445:   id                 String            @id @default(uuid()) @db.Uuid
 446:   merchantId         String            @db.Uuid @map("merchant_id")
 447:   channelId          String            @db.Uuid @map("channel_id")
 448:   externalUserId     String            @map("external_user_id") @db.VarChar(255)
 449:   displayName        String?           @map("display_name") @db.VarChar(255)
 450:   phone              String?           @db.VarChar(50)
 451:   email              String?           @db.VarChar(255)
 452:   profilePictureUrl  String?           @map("profile_picture_url") @db.Text
 453:   isBlocked          Boolean           @default(false) @map("is_blocked")
 454:   blockedReason      String?           @map("blocked_reason") @db.Text
 455:   merchant           Merchant          @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 456:   channel            Channel           @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "customers_tenant_channel_fkey")
 457:   conversations      Conversation[]
 458:   aiActionLogs       AiActionLog[]
 459:   guardrailEvents    GuardrailEvent[]
 460:   customerMemories   CustomerMemory[]
 461:   handoverTickets    HandoverTicket[]
 462:   handoverMessagesSent HandoverMessage[] @relation("HandoverMessageSenderCustomer")
 463:   createdAt          DateTime          @default(now()) @map("created_at")
 464:   updatedAt          DateTime          @updatedAt @map("updated_at")
 465: 
 466:   @@unique([channelId, externalUserId])
 467:   @@unique([merchantId, id])
 468:   @@index([merchantId])
 469:   @@index([channelId])
 470:   @@index([externalUserId])
 471:   @@index([email])
 472:   @@map("customers")
 473: }
 474: 
 475: model Conversation {
 476:   id              String             @id @default(uuid()) @db.Uuid
 477:   merchantId      String             @db.Uuid @map("merchant_id")
 478:   customerId      String             @db.Uuid @map("customer_id")
 479:   channelId       String             @db.Uuid @map("channel_id")
 480:   status          ConversationStatus @default(AI_ACTIVE)
 481:   ownerType       String?            @map("owner_type") @db.VarChar(50)
 482:   assignedStaffId String?            @db.Uuid @map("assigned_staff_id")
 483:   lastMessageAt   DateTime?          @map("last_message_at")
 484:   merchant        Merchant           @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 485:   customer        Customer           @relation(fields: [merchantId, customerId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_customer_fkey")
 486:   channel         Channel            @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_channel_fkey")
 487:   messages        Message[]
 488:   aiActionLogs    AiActionLog[]
 489:   guardrailEvents GuardrailEvent[]
 490:   sourceMemories  CustomerMemory[]   @relation("CustomerMemorySourceConversation")
 491:   handoverTickets HandoverTicket[]
 492:   createdAt       DateTime           @default(now()) @map("created_at")
 493:   updatedAt       DateTime           @updatedAt @map("updated_at")
 494: 
 495:   @@index([merchantId])
 496:   @@index([customerId])
 497:   @@index([channelId])
 498:   @@index([assignedStaffId])
 499:   @@map("conversations")
 500:   @@unique([merchantId, id])
 501: }
 502: 
 503: model Message {
 504:   id                String       @id @default(uuid()) @db.Uuid
 505:   merchantId        String       @db.Uuid @map("merchant_id")
 506:   conversationId    String       @db.Uuid @map("conversation_id")
 507:   senderType        SenderType   @map("sender_type")
 508:   senderId          String?      @db.Uuid @map("sender_id")
 509:   messageType       MessageType  @map("message_type")
 510:   content           String       @db.Text
 511:   metadata          Json?
 512:   externalMessageId String?      @map("external_message_id") @db.VarChar(255)
 513:   merchant          Merchant     @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 514:   conversation      Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "messages_tenant_conversation_fkey")
 515:   createdAt         DateTime     @default(now()) @map("created_at")
 516: 
 517:   @@index([merchantId])
 518:   @@index([conversationId])
 519:   @@index([externalMessageId])
 520:   @@index([senderId])
 521:   @@map("messages")
 522: }
 523: 
 524: enum AiResponseLength {
 525:   SHORT    @map("short")
 526:   MEDIUM   @map("medium")
 527:   DETAILED @map("detailed")
 528: }
 529: 
 530: enum AiFallbackBehavior {
 531:   NOTIFY_AND_HANDOFF   @map("notify_and_handoff")
 532:   HANDOFF_IMMEDIATELY  @map("handoff_immediately")
 533:   GENERAL_KNOWLEDGE   @map("general_knowledge")
 534: }
 535: 
 536: model AiSetting {
 537:   id                     String    @id @default(uuid()) @db.Uuid
 538:   merchantId             String    @db.Uuid @map("merchant_id")
 539:   botName                String    @map("bot_name") @db.VarChar(100)
 540:   language               String    @db.VarChar(20)
 541:   tone                   String?   @db.VarChar(100)
 542:   formality              String?   @db.VarChar(100)
 543:   handoverThreshold      Decimal?  @map("handover_threshold") @db.Decimal(5, 4)
 544:   maxRecommendedProducts Int?      @map("max_recommended_products")
 545:   memoryEnabled          Boolean?  @map("memory_enabled")
 546:   allowedTopics          Json?     @map("allowed_topics")
 547:   forbiddenActions       Json?     @map("forbidden_actions")
 548:   storeRules             Json?     @map("store_rules")
 549:   pronoun                String?   @db.VarChar(80)
 550:   useEmoji               Boolean   @default(true) @map("use_emoji")
 551:   responseLength         AiResponseLength @default(MEDIUM) @map("response_length")
 552:   recommendProducts      Boolean   @default(true) @map("recommend_products")
 553:   checkStock             Boolean   @default(true) @map("check_stock")
 554:   compareProducts        Boolean   @default(true) @map("compare_products")
 555:   answerFaq              Boolean   @default(true) @map("answer_faq")
 556:   showPrices             Boolean   @default(true) @map("show_prices")
 557:   showPromotions         Boolean   @default(true) @map("show_promotions")
 558:   recommendRelatedProducts Boolean @default(true) @map("recommend_related_products")
 559:   fallbackBehavior       AiFallbackBehavior @default(NOTIFY_AND_HANDOFF) @map("fallback_behavior")
 560:   rulesConfigured        Boolean   @default(false) @map("rules_configured")
 561:   aiEnabled              Boolean   @default(false) @map("ai_enabled")
 562:   aiActivatedAt          DateTime? @map("ai_activated_at")
 563:   aiActivatedByUserId    String?   @db.Uuid @map("ai_activated_by_user_id")
 564:   activationActor        User?     @relation("AiActivationActor", fields: [aiActivatedByUserId], references: [id], onDelete: SetNull, map: "ai_settings_activation_actor_fkey")
 565:   rules                  MerchantAiRule[]
 566:   merchant               Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 567:   createdAt              DateTime  @default(now()) @map("created_at")
 568:   updatedAt              DateTime  @updatedAt @map("updated_at")
 569: 
 570:   @@unique([merchantId])
 571:   @@index([merchantId])
 572:   @@map("ai_settings")
 573: }
 574: 
 575: model MerchantAiRule {
 576:   id           String    @id @default(uuid()) @db.Uuid
 577:   aiSettingsId String    @map("ai_settings_id") @db.Uuid
 578:   text         String    @db.VarChar(500)
 579:   sortOrder    Int       @map("sort_order")
 580:   isEnabled    Boolean   @default(true) @map("is_enabled")
 581:   aiSettings   AiSetting @relation(fields: [aiSettingsId], references: [id], onDelete: Cascade)
 582:   createdAt    DateTime  @default(now()) @map("created_at")
 583:   updatedAt    DateTime  @updatedAt @map("updated_at")
 584: 
 585:   @@index([aiSettingsId, sortOrder])
 586:   @@map("merchant_ai_rules")
 587: }
 588: 
 589: model PromptVersion {
 590:   id           String        @id @default(uuid()) @db.Uuid
 591:   name         String        @db.VarChar(255)
 592:   version      String        @db.VarChar(50)
 593:   content      String        @db.Text
 594:   status       String        @db.VarChar(50)
 595:   aiActionLogs AiActionLog[]
 596:   createdAt    DateTime      @default(now()) @map("created_at")
 597:   updatedAt    DateTime      @updatedAt @map("updated_at")
 598: 
 599:   @@unique([name, version])
 600:   @@map("prompt_versions")
 601: }
 602: 
 603: model AiActionLog {
 604:   id               String         @id @default(uuid()) @db.Uuid
 605:   merchantId       String         @db.Uuid @map("merchant_id")
 606:   conversationId   String?        @db.Uuid @map("conversation_id")
 607:   customerId       String?        @db.Uuid @map("customer_id")
 608:   actionType       String         @map("action_type") @db.VarChar(100)
 609:   status           AiActionStatus @default(PROPOSED)
 610:   confidence       Decimal?       @db.Decimal(5, 4)
 611:   inputJson        Json?          @map("input_json")
 612:   outputJson       Json?          @map("output_json")
 613:   validationResult Json?          @map("validation_result")
 614:   reason           String?        @db.Text
 615:   promptVersionId  String?        @db.Uuid @map("prompt_version_id")
 616:   merchant         Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 617:   conversation     Conversation?  @relation(fields: [conversationId], references: [id], onDelete: SetNull)
 618:   customer         Customer?      @relation(fields: [customerId], references: [id], onDelete: SetNull)
 619:   promptVersion    PromptVersion? @relation(fields: [promptVersionId], references: [id], onDelete: SetNull)
 620:   createdAt        DateTime       @default(now()) @map("created_at")
 621: 
 622:   @@index([merchantId])
 623:   @@index([conversationId])
 624:   @@index([customerId])
 625:   @@index([promptVersionId])
 626:   @@map("ai_action_logs")
 627: }
 628: 
 629: model GuardrailEvent {
 630:   id              String            @id @default(uuid()) @db.Uuid
 631:   merchantId      String            @db.Uuid @map("merchant_id")
 632:   conversationId  String?           @db.Uuid @map("conversation_id")
 633:   customerId      String?           @db.Uuid @map("customer_id")
 634:   eventType       String            @map("event_type") @db.VarChar(100)
 635:   severity        GuardrailSeverity @default(LOW)
 636:   customerMessage String?           @map("customer_message") @db.Text
 637:   blockedAction   String?           @map("blocked_action") @db.VarChar(100)
 638:   aiReply         String?           @map("ai_reply") @db.Text
 639:   description     String?           @db.Text
 640:   merchant        Merchant          @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 641:   conversation    Conversation?     @relation(fields: [conversationId], references: [id], onDelete: SetNull)
 642:   customer        Customer?         @relation(fields: [customerId], references: [id], onDelete: SetNull)
 643:   createdAt       DateTime          @default(now()) @map("created_at")
 644: 
 645:   @@index([merchantId])
 646:   @@index([conversationId])
 647:   @@index([customerId])
 648:   @@map("guardrail_events")
 649: }
 650: 
 651: model CustomerMemory {
 652:   id                   String        @id @default(uuid()) @db.Uuid
 653:   merchantId           String        @db.Uuid @map("merchant_id")
 654:   customerId           String        @db.Uuid @map("customer_id")
 655:   memoryType           String        @map("memory_type") @db.VarChar(100)
 656:   key                  String        @db.VarChar(150)
 657:   value                String        @db.Text
 658:   confidence           Decimal?      @db.Decimal(5, 4)
 659:   sourceConversationId String?       @db.Uuid @map("source_conversation_id")
 660:   lastUsedAt           DateTime?     @map("last_used_at")
 661:   merchant             Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 662:   customer             Customer      @relation(fields: [customerId], references: [id], onDelete: Cascade)
 663:   sourceConversation   Conversation? @relation("CustomerMemorySourceConversation", fields: [sourceConversationId], references: [id], onDelete: SetNull)
 664:   createdAt            DateTime      @default(now()) @map("created_at")
 665:   updatedAt            DateTime      @updatedAt @map("updated_at")
 666: 
 667:   @@index([merchantId])
 668:   @@index([customerId])
 669:   @@index([sourceConversationId])
 670:   @@index([customerId, key])
 671:   @@map("customer_memories")
 672: }
 673: 
 674: model HandoverTicket {
 675:   id                    String          @id @default(uuid()) @db.Uuid
 676:   merchantId            String          @db.Uuid @map("merchant_id")
 677:   conversationId        String          @db.Uuid @map("conversation_id")
 678:   customerId            String          @db.Uuid @map("customer_id")
 679:   reason                String          @db.VarChar(100)
 680:   priority              TicketPriority  @default(MEDIUM)
 681:   status                TicketStatus    @default(OPEN)
 682:   aiSummary             String?         @map("ai_summary") @db.Text
 683:   assignedMerchantUserId String?        @db.Uuid @map("assigned_merchant_user_id")
 684:   assignedChattoAdminId String?         @db.Uuid @map("assigned_chatto_admin_id")
 685:   merchant              Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 686:   conversation          Conversation    @relation(fields: [conversationId], references: [id], onDelete: Cascade)
 687:   customer              Customer        @relation(fields: [customerId], references: [id], onDelete: Cascade)
 688:   assignedMerchantUser  MerchantUser?   @relation("HandoverTicketAssignedMerchantUser", fields: [assignedMerchantUserId], references: [id], onDelete: SetNull)
 689:   assignedChattoAdmin   User?           @relation("HandoverTicketAssignedChattoAdmin", fields: [assignedChattoAdminId], references: [id], onDelete: SetNull)
 690:   messages              HandoverMessage[]
 691:   assignments           HandoverAssignment[]
 692:   createdAt             DateTime        @default(now()) @map("created_at")
 693:   updatedAt             DateTime        @updatedAt @map("updated_at")
 694: 
 695:   @@index([merchantId])
 696:   @@index([conversationId])
 697:   @@index([customerId])
 698:   @@index([assignedMerchantUserId])
 699:   @@index([assignedChattoAdminId])
 700:   @@map("handover_tickets")
 701: }
 702: 
 703: model HandoverMessage {
 704:   id               String         @id @default(uuid()) @db.Uuid
 705:   merchantId       String         @db.Uuid @map("merchant_id")
 706:   ticketId         String         @db.Uuid @map("ticket_id")
 707:   senderType       SenderType     @map("sender_type")
 708:   senderUserId     String?        @db.Uuid @map("sender_user_id")
 709:   senderCustomerId String?        @db.Uuid @map("sender_customer_id")
 710:   message          String         @db.Text
 711:   merchant         Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 712:   ticket           HandoverTicket @relation(fields: [ticketId], references: [id], onDelete: Cascade)
 713:   senderUser       User?          @relation("HandoverMessageSenderUser", fields: [senderUserId], references: [id], onDelete: SetNull)
 714:   senderCustomer   Customer?      @relation("HandoverMessageSenderCustomer", fields: [senderCustomerId], references: [id], onDelete: SetNull)
 715:   createdAt        DateTime       @default(now()) @map("created_at")
 716: 
 717:   @@index([merchantId])
 718:   @@index([ticketId])
 719:   @@index([senderUserId])
 720:   @@index([senderCustomerId])
 721:   @@map("handover_messages")
 722: }
 723: 
 724: model HandoverAssignment {
 725:   id              String         @id @default(uuid()) @db.Uuid
 726:   merchantId      String         @db.Uuid @map("merchant_id")
 727:   ticketId        String         @db.Uuid @map("ticket_id")
 728:   assignedAgentId String?        @db.Uuid @map("assigned_agent_id")
 729:   assignedById    String?        @db.Uuid @map("assigned_by_id")
 730:   assignedAt      DateTime       @default(now()) @map("assigned_at")
 731:   status          String         @db.VarChar(50)
 732:   merchant        Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
 733:   ticket          HandoverTicket @relation(fields: [ticketId], references: [id], onDelete: Cascade)
 734:   assignedAgent   User?          @relation("HandoverAssignmentAssignedAgent", fields: [assignedAgentId], references: [id], onDelete: SetNull)
 735:   assignedBy      User?          @relation("HandoverAssignmentAssignedBy", fields: [assignedById], references: [id], onDelete: SetNull)
 736: 
 737:   @@index([merchantId])
 738:   @@index([ticketId])
 739:   @@index([assignedAgentId])
 740:   @@index([assignedById])
 741:   @@map("handover_assignments")
 742: }
```

## ภาคผนวก C — Test declaration evidence index

Static-inspected declarations เท่านั้น: ไม่ได้ execute test หรือรับรองผลผ่าน ชื่อ dynamic/parameterized tests อาจเป็น expression; browser scripts ที่ใช้ assertions โดยตรงไม่มี node:test declaration จึงอธิบายในหัวข้อ 17.3 แทน. ทุก path และเลขบรรทัดอยู่ที่ source commit เดียวกัน.

### `apps/ai-service/scripts/ai-behavior.test.cjs`

```text
L18: test("extractGeminiText reads the current Interactions model_output shape", () => {
L33: test("RAG excludes other merchants and irrelevant context for small talk", () => {
L51: test("RAG selects merchant product data for a Thai product question", () => {
L69: test("RAG fails closed for missing, blank or invalid merchant scopes", () => {
L104: test("RAG filters mixed actual vector exports by exact merchant ownership", () => {
L158: test("chunking is deterministic, bounded, and preserves overlap metadata", () => {
L185: test("hybrid RAG ranks semantic similarity ahead of unrelated chunks", () => {
L210: test("cosine and multilingual lexical scoring expose stable primitives", () => {
L216: test("Thai small talk fallback never dumps product or policy context", () => {
L238: test("Thai greetings, language requests, and product questions are classified", () => {
L251: test("Thai product fallback uses only the retrieved DB product in Thai", () => {
```

### `apps/ai-service/scripts/deadline-pipeline.test.cjs`

```text
L85: test("20s upstream budget reserves overhead and caps preparation and generation",()=>{
L90: test("expired or insufficient budgets never permit a generation start",async()=>{
L101: test("fast retrieval + successful Gemini, fresh indexed embeddings reused, unchanged sync skipped",async t=>{
L113: test("bounded "+scenario+" leaves Gemini budget and continues without retries",async t=>{
L125: test("slow generation returns trusted catalog fallback before its request deadline",async t=>{
L135: test("insufficient time returns catalog fallback with no provider requests",async t=>{
L142: test("client disconnection cancels "+kind+" and starts no later provider work",async t=>{
L153: test("freshness rejects stale or foreign reused embeddings",async t=>{
L163: test("provider failure retains NULL stock/missing price and rejects cross-merchant evidence",async t=>{
L172: test("policy denial performs no provider, embedding or sync request",async t=>{
L177: test("cancelled late successful provider output is discarded",async()=>{
L187: test("cancellation of one identical embedding request does not cancel another",async()=>{
```

### `apps/ai-service/scripts/fallback-diagnostics.test.cjs`

```text
L30: test("natural product question uses scoped structured evidence: "+message,()=>{
L37: test("unknown intent with relevant evidence is conservative about a color-size pair",()=>{
L43: test("unknown without evidence and unrelated evidence retain safe fallback",()=>{
L49: test("NULL and documented zero stock remain distinct",()=>{
L56: test("missing price is not fabricated",()=>{
L61: test("overlapping names do not authorize another merchant's data",()=>{
L70: test("retrieval rejects cross-merchant candidates and missing tenant",()=>{
L76: test("policy denial and disabled facts prevent catalog fallback",()=>{
L84: test("small talk is unchanged even when product context exists",()=>{
L88: test("invalid variant ownership and ambiguous product matches fail closed",()=>{
L104: test("Gemini HTTP "+status+" is sanitized as "+category,async()=>{
L113: test("Gemini timeout is classified without raw error text",async()=>{
L119: test("Gemini network failure is sanitized",async()=>{
L125: test("Gemini "+category+" classification",async()=>{
L131: test("Gemini malformed JSON is invalid_response",async()=>{
L136: test("Gemini successful generation uses output and records success",async()=>{
L143: test("provider timeout integrates with evidence-aware fallback",async()=>{
L154: test("actual HTTP orchestration preserves catalog fallback and diagnostics on mocked rate limits",async t=>{
L194: test("unsupported color or size requests do not confirm other variants",()=>{
L198: test("missing Gemini configuration records no provider attempt",async t=>{
L207: test("configured timeout aborts a mocked pending request",async t=>{
```

### `apps/ai-service/scripts/merchant-policy.test.cjs`

```text
L8: test('merchant behavior/rules use subordinate structured context and Gemini payload contains only this merchant',async t=>{
L19: test('fallback never invents merchant facts or operational handoff; general questions require general_knowledge',()=>{
L34: test('actual AI HTTP pipeline uses A/B profiles, excludes foreign context, and skips filtered vector synchronization',async t=>{
```

### `apps/ai-service/scripts/service-auth.test.cjs`

```text
L10: test('missing service configuration cannot use a fallback or send a vector request', async (t) => {
L28: test('AI HTTP tools require configured service authentication while discovery remains public', async (t) => {
```

### `apps/api/tests/catalog-parser.test.cjs`

```text
L35: test("CSV supports UTF-8 Thai, BOM, quotes, row errors, ignored commerce columns and normalized duplicates", async () => {
L43: test("CSV rejects malformed UTF-8, missing headers, overlong fields, excess rows and columns", async () => {
L53: test("XLSX preflight rejects macros, unsafe XML and ZIP expansion bombs",async()=>{
L60: test("XLSX reads one real worksheet, rejects formulas, multiple sheets and corrupt ZIP signatures", async () => {
L68: test("PDF extracts only explicit product tables and never invents rows from prose/scans", async () => {
L77: test("upload validation rejects size, MIME mismatch, binary CSV, fake PDFs/XLSX and prototype extension names", () => {
L82: test("DTOs trim required fields, validate optional contacts and FAQ limits, and reject null FAQ payloads", async () => {
```

### `apps/api/tests/deadline-pipeline.test.cjs`

```text
L22: test("API keeps 20s deadline, exports deduct remaining time and propagates absolute deadline",async t=>{
L32: test("slow context export expires before provider call and cannot launch later work",async t=>{
L39: test("API deadline aborts AI transport without retry",async t=>{
L48: test("late provider transport output is rejected even if a mock ignores abort",async t=>{
L70: test("timed-out AI produces no late LINE reply and no retry for the same event",async t=>{
L78: test("successful fallback is reserved once and never duplicated on repeated/concurrent event",async()=>{
L86: test("stage diagnostics persist only bounded numbers and fixed categories",()=>{
```

### `apps/api/tests/generation-diagnostics.test.cjs`

```text
L7: test("webhook retains safe diagnostics in existing JSON metadata",()=>{
L14: test("policy diagnostics are persisted without claiming a provider call",()=>{
L22: test("arbitrary errors, prompts, secrets and invalid numeric diagnostics cannot be persisted",()=>{
L30: test("unknown provider identities cannot introduce metadata",()=>{
L34: test("product export distinguishes unknown inventory from known zero without changing prices",async()=>{
```

### `apps/api/tests/helpers/latest-messages-fixture.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

### `apps/api/tests/latest-messages.test.cjs`

```text
L5: test('latest messages authenticate sessions before tenant validation without querying messages', async (t) => {
L24: test('latest messages enforce membership and tenant relations, safe output, ordering and the 20-record bound', async (t) => {
```

### `apps/api/tests/merchant-activation-db.test.cjs`

```text
L23: test('isolated restricted PostgreSQL activation, pause, races and signed A/B runtime',async t=>{
```

### `apps/api/tests/merchant-activation.test.cjs`

```text
L37: test('authorized readiness exposes safe persisted merchant summary; optional products and FAQ do not block',async()=>{
L64: test('concurrent/repeated activation is atomic, idempotent, timestamped and actor-scoped',async()=>{
L71: test('idempotent pause preserves LINE, AI context, last activation and other tenant',async()=>{
L78: test('audit failure rolls back activation and exposes only a safe 503',async()=>{
L81: test('inactive membership rejected; Staff can read but cannot activate or pause',async()=>{
L86: test('real Nest endpoints enforce sessions, Owner scope, origin, UUID and empty commands',async()=>{
```

### `apps/api/tests/merchant-ai-settings-db.test.cjs`

```text
L18: test('restricted-role PostgreSQL settings/rules and signed LINE A/B pipeline remain tenant-scoped with rollback', {skip:!process.env.CHATTO_AI_SETTINGS_DB_TEST_URL},async t=>{
```

### `apps/api/tests/merchant-ai-settings.test.cjs`

```text
L39: test('defaults require membership and GET never creates rows; Staff/inactive membership cannot save',async()=>{
L47: test('settings and stable rule IDs synchronize atomically and reject foreign/duplicate rule IDs',async()=>{
L60: test('real Nest GET/PATCH enforce session, Origin, membership and DTO validation before persistence',async()=>{
L79: test('trusted runtime selects fresh A/B database settings and gates context access before AI transport',async t=>{
```

### `apps/api/tests/merchant-line-configure.test.cjs`

```text
L132: test('first save creates one UUID with encrypted tenant-bound credentials and derivable stable URL', async () => {
L147: test('new or disconnected channel still requires complete first-save credentials', async t => {
L162: test('repeated identical full credential saves preserve CONNECTED proofs, ciphertext, revision and URL without writes', async () => {
L176: test('existing CONNECTED save with omitted credential fields retains ciphertext without decrypting or disconnecting', async () => {
L184: test('explicit null or empty fields fail safely instead of erasing an existing credential or identity', async () => {
L217: test('same single supplied credential is a no-op, and a different active numeric Channel ID remains a safe 409', async () => {
L230: test('stale revisions and revoked Owner authorization block partial saves before decrypting or writing', async () => {
L257: test('read metadata reconstructs the stored UUID URL without returning credential fields or ciphertext', async () => {
L267: test('missing DB credentials cannot be replaced by global or tenant OA environment values', async t => {
L284: test('merchant-scoped reads, writes, verification and OA reservations cannot use another merchant channel', async () => {
L302: test('provider completion rechecks revision and Owner authorization before restoring readiness', async t => {
L317: test('real HTTP controller accepts signed empty events, rejects bad signature/destination/unknown UUID, and has no duplicate side effects', async t => {
```

### `apps/api/tests/onboarding-db.test.cjs`

```text
L13: test("PostgreSQL records determine progress, store isolation, first-store retries, and status after a new session", async () => {
```

### `apps/api/tests/onboarding.test.cjs`

```text
L18: test("all six progress values are rounded from confirmed prerequisites", () => {
L32: test("status is tenant-scoped; saved configuration completes Step 5 without optional products/FAQ", async () => {
L73: test("a new user remains at 33%, reads never create records, and suspended stores cannot advance", async () => {
L82: test("first-store creation reuses membership on retry and serializes concurrent requests", async () => {
L109: test("HTTP endpoint validates sessions and store IDs without exposing other merchants or secrets", async () => {
L146: test("Google and LINE callbacks set a session then route to onboarding; cancellations still return to login", async () => {
```

### `apps/api/tests/phase-b-db.test.cjs`

```text
L18: test('Phase B disposable PostgreSQL: tenant constraints, encrypted lifecycle, authorization and races', async (t) => {
```

### `apps/api/tests/phase-b.test.cjs`

```text
L27: test('API/AI production policy is identical; both purposes require distinct generated secrets', () => {
L58: test('AES-GCM round trip, unique nonces and safe envelope', () => {
L72: test('tampered ciphertext, nonce and tag are rejected', () => {
L80: test('wrong/missing key and invalid key material fail closed', () => {
L87: test('key ring rotation retains old decryption and reencrypts with active version', () => {
L97: test('credential DTO normalizes only provider identity and rejects invalid fields/revisions', async () => {
L104: test('credential DTO permits omitted partial fields but rejects explicit null, empty and malformed values', async () => {
L117: test('LINE provider stays disabled without explicit deployment opt-in', async () => {
L122: test('mock LINE verification binds token/channel/secret/bot without secrets in URLs', async () => {
L139: test('LINE mock mismatched identity, invalid secret and oversized response cannot verify', async () => {
L150: test('provider network/body errors produce sanitized unavailability', async () => {
L155: test('scaffold opt-in is limited to documented routes and leaves real APIs intact', () => {
```

### `apps/api/tests/phase-cd-db.test.cjs`

```text
L28: test('Phase C+D isolated database: signed channel → scoped DB → real AI agent → channel reply', async t => {
```

### `apps/api/tests/phase-cd.test.cjs`

```text
L8: test('LINE replies require separate live opt-in without performing a provider call', async t => {
L14: test('reply adapter sends the resolved token only in Authorization and bounds text; no redirect/response-body exposure', async t => {
L24: test('provider transport/5xx results stay uncertain and errors do not expose bodies or credentials', async t => {
L46: test('ambiguous platform or OA claims are rejected before decrypting credentials', async () => {
L53: test('disconnected, configured, fabricated CONNECTED and incomplete proof cannot receive webhooks', async () => {
L60: test('signature decryption is bound to resolved merchant/channel/field, never payload claims', async () => {
L66: test('webhook storage failures return sanitized 503 instead of logging ORM argument/customer-content dumps', async () => {
L72: test('outbound generation and channel evidence survive reservation and final delivery without private provider payloads', async t => {
```

### `apps/api/tests/store-information-db.test.cjs`

```text
L17: test('PostgreSQL: atomic create, retries, FAQ isolation, revision conflicts, imports and rollback',{skip:process.env.CHATTO_LOCAL_DB_TESTS!=='1'},async()=>{
```

### `apps/api/tests/store-information.test.cjs`

```text
L21: test("authorization requires active membership and Owner for writes, and multiple stores require selection",async()=>{
L36: test("atomic information revision checks reject concurrent stale writes before FAQ updates",async()=>{
L50: test("real Nest endpoints validate DTOs, session identity, origin, UUIDs and multipart before writes",async()=>{
L78: test("isolated parser worker persists preview and failures and cleans private files without importing products",async()=>{
L101: test("confirmation is merchant scoped, transactional and idempotent; omitted columns preserve existing product data",async()=>{
```

### `apps/api/tests/tenant-security-db.test.cjs`

```text
L26: test('isolated PostgreSQL: sessions, tenant reads/writes, immutable vectors and signed webhook relationships', async (t) => {
```

### `apps/api/tests/tenant-security.test.cjs`

```text
L14: test('internal HTTP routes authenticate before validation and reject missing tenant scope or credentials', async (t) => {
L47: test('direct internal callers cannot omit tenant filters; nested exports carry tenant scope', async () => {
L69: test('channel webhook requires exact raw-body HMAC before event processing; global fallback fails closed', async (t) => {
L102: test('AI integration fails closed before exports and rejects mismatched response identities without leaking provider errors', async (t) => {
```

### `apps/web/tests/ai-context-interactions.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

### `apps/web/tests/ai-context-ui.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

### `apps/web/tests/dashboard-interactions.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

### `apps/web/tests/dashboard-model.test.cjs`

```text
L4: test('dashboard selection uses authorized membership; invalid IDs never fall back to another tenant',()=>{
L10: test('readiness cache identity contains both session user and merchant',()=>{
L14: test('message filters preserve individual IDs and do not infer unread, ownership or merged histories',()=>{
```

### `apps/web/tests/dashboard-owner-ui.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

### `apps/web/tests/latest-messages-api.test.cjs`

```text
L13: test('latest-message client requires selection, carries merchant ID and cookie credentials, and supports cancellation', async (t) => {
L27: test('latest-message client exposes safe status-specific errors without echoing server metadata', async (t) => {
```

### `apps/web/tests/latest-messages-ui.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

### `apps/web/tests/line-webhook-url.test.cjs`

```text
L15: test("missing, invalid, private and placeholder URLs leave copying disabled", () => {
L27: test("explicit HTTPS configuration with a public DNS hostname is preserved", () => {
```

### `apps/web/tests/merchant-activation-api.test.cjs`

```text
L6: test('activation client scopes reads and empty Owner commands with session cookies and no cached truth',async t=>{
L13: test('malformed merchant IDs never issue activation requests',async t=>{
L17: test('409 recognizes only MERCHANT_NOT_READY and never echoes unsafe backend content',async t=>{
```

### `apps/web/tests/merchant-line-api.test.cjs`

```text
L10: test('LINE client sends authenticated merchant-scoped writes with fresh revision and credentials only in PUT body', async t => {
L22: test('partial saves omit absent credential fields and preserve the current revision in the request', async t => {
L35: test('invalid merchant/channel IDs never issue requests', async t => {
L40: test('session/permission/revision/provider errors never echo backend content', async t => {
L47: test('known ownership conflicts get actionable messages without echoing other response fields', async t => {
L55: test('frontend readiness requires backend CONNECTED and both verification proofs', () => {
L60: test('copy URL exists only for explicitly configured public HTTPS channel route prefix', () => {
L66: test('provider readiness requires provider proof and never implies webhook connection', () => {
L77: test('a stable stored URL alone never grants readiness to copy or verify', () => {
```

### `apps/web/tests/onboarding-ui.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

### `apps/web/tests/responsive-ui.cjs`

Helper / browser assertion harness / wrapper; ไม่มี direct test declaration ที่ match รูปแบบข้างต้น. ดูรายละเอียด suite ในหัวข้อ 17.

## ภาคผนวก D — SQL-only tenant / LINE / activation constraints

ข้อความ DDL จาก committed migrations เพื่อแสดง constraints/triggers ที่ Prisma schema ไม่สามารถบรรยายได้ครบ ไม่ได้ execute SQL เหล่านี้.

### `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql`

```text
   1: -- Failed validation rolls back additions; old FKs remain intact.
   2: -- Required relationships only: CASCADE preserved; no composite SET NULL.
   3: BEGIN;
   4: SET LOCAL lock_timeout = '5s';
   5: SET LOCAL statement_timeout = '120s';
   6: CREATE UNIQUE INDEX "channels_merchant_id_id_key" ON "channels" ("merchant_id", "id");
   7: CREATE UNIQUE INDEX "customers_merchant_id_id_key" ON "customers" ("merchant_id", "id");
   8: CREATE UNIQUE INDEX "conversations_merchant_id_id_key" ON "conversations" ("merchant_id", "id");
   9: CREATE UNIQUE INDEX "products_merchant_id_id_key" ON "products" ("merchant_id", "id");
  10: ALTER TABLE "customers" ADD CONSTRAINT "customers_tenant_channel_fkey" FOREIGN KEY ("merchant_id", "channel_id") REFERENCES "channels" ("merchant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  11: ALTER TABLE "conversations" ADD CONSTRAINT "conversations_tenant_customer_fkey" FOREIGN KEY ("merchant_id", "customer_id") REFERENCES "customers" ("merchant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  12: ALTER TABLE "conversations" ADD CONSTRAINT "conversations_tenant_channel_fkey" FOREIGN KEY ("merchant_id", "channel_id") REFERENCES "channels" ("merchant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  13: ALTER TABLE "messages" ADD CONSTRAINT "messages_tenant_conversation_fkey" FOREIGN KEY ("merchant_id", "conversation_id") REFERENCES "conversations" ("merchant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  14: ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_tenant_product_fkey" FOREIGN KEY ("merchant_id", "product_id") REFERENCES "products" ("merchant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  15: ALTER TABLE "product_images" ADD CONSTRAINT "product_images_tenant_product_fkey" FOREIGN KEY ("merchant_id", "product_id") REFERENCES "products" ("merchant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  16: ALTER TABLE "line_webhook_events" ADD CONSTRAINT "line_webhook_events_tenant_channel_fkey" FOREIGN KEY ("merchant_id", "channel_id") REFERENCES "channels" ("merchant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  17: ALTER TABLE "customers" VALIDATE CONSTRAINT "customers_tenant_channel_fkey";
  18: ALTER TABLE "conversations" VALIDATE CONSTRAINT "conversations_tenant_customer_fkey";
  19: ALTER TABLE "conversations" VALIDATE CONSTRAINT "conversations_tenant_channel_fkey";
  20: ALTER TABLE "messages" VALIDATE CONSTRAINT "messages_tenant_conversation_fkey";
  21: ALTER TABLE "product_variants" VALIDATE CONSTRAINT "product_variants_tenant_product_fkey";
  22: ALTER TABLE "product_images" VALIDATE CONSTRAINT "product_images_tenant_product_fkey";
  23: ALTER TABLE "line_webhook_events" VALIDATE CONSTRAINT "line_webhook_events_tenant_channel_fkey";
  24: -- All replacements validate before any original constraint is removed.
  25: ALTER TABLE "customers" DROP CONSTRAINT "customers_channel_id_fkey";
  26: ALTER TABLE "conversations" DROP CONSTRAINT "conversations_customer_id_fkey";
  27: ALTER TABLE "conversations" DROP CONSTRAINT "conversations_channel_id_fkey";
  28: ALTER TABLE "messages" DROP CONSTRAINT "messages_conversation_id_fkey";
  29: ALTER TABLE "product_variants" DROP CONSTRAINT "product_variants_product_id_fkey";
  30: ALTER TABLE "product_images" DROP CONSTRAINT "product_images_product_id_fkey";
  31: ALTER TABLE "line_webhook_events" DROP CONSTRAINT "line_webhook_events_channel_id_fkey";
  32: COMMIT;
```

### `apps/api/prisma/migrations/20261003040000_line_active_constraints/migration.sql`

```text
   1: -- No existing channel is rewritten. Duplicate/invalid legacy identities stop deployment.
   2: BEGIN;
   3: SET LOCAL lock_timeout = '5s';
   4: SET LOCAL statement_timeout = '120s';
   5: 
   6: DO $$
   7: DECLARE line_id UUID;
   8: BEGIN
   9:   IF (SELECT count(*) FROM platforms WHERE lower(btrim(code)) = 'line') > 1 THEN
  10:     RAISE EXCEPTION 'Canonical LINE platform requires reviewed remediation';
  11:   END IF;
  12:   SELECT id INTO line_id FROM platforms WHERE lower(btrim(code)) = 'line';
  13:   IF line_id IS NULL THEN
  14:     line_id := gen_random_uuid();
  15:     INSERT INTO platforms(id, code, name, status, created_at, updated_at)
  16:       VALUES (line_id, 'line', 'LINE', 'active', now(), now());
  17:   END IF;
  18:   IF EXISTS (SELECT 1 FROM channels WHERE platform_id = line_id
  19:       AND status NOT IN ('disconnected', 'disabled')
  20:       AND (external_channel_id IS NULL OR external_channel_id !~ '^[0-9]{1,255}$')) THEN
  21:     RAISE EXCEPTION 'Active LINE identities require reviewed remediation';
  22:   END IF;
  23:   EXECUTE format('CREATE UNIQUE INDEX channels_one_active_line_per_merchant ON channels(merchant_id) WHERE platform_id = %L::uuid AND status NOT IN (''disconnected'', ''disabled'')', line_id);
  24:   -- Claims require verified credentials; CONFIGURED alone does not reserve another owner's OA.
  25:   -- Legacy connected rows retain their reservation until explicitly remediated.
  26:   EXECUTE format('CREATE UNIQUE INDEX channels_one_claim_per_line_oa ON channels(btrim(external_channel_id)) WHERE platform_id = %L::uuid AND (status = ''connected'' OR line_claimed_at IS NOT NULL)', line_id);
  27:   EXECUTE format('CREATE UNIQUE INDEX channels_one_claim_per_line_bot ON channels(line_bot_user_id) WHERE platform_id = %L::uuid AND line_claimed_at IS NOT NULL', line_id);
  28:   EXECUTE format('ALTER TABLE channels ADD CONSTRAINT channels_line_identity_check CHECK (platform_id <> %L::uuid OR status IN (''disconnected'', ''disabled'') OR (external_channel_id IS NOT NULL AND external_channel_id ~ ''^[0-9]{1,255}$''))', line_id);
  29:   -- NOT VALID preserves the seeded unverified CONNECTED row without endorsing it.
  30:   -- New/updated rows must comply. Validation is a separate approved remediation gate.
  31:   EXECUTE format('ALTER TABLE channels ADD CONSTRAINT channels_line_connection_proof_check CHECK (platform_id <> %L::uuid OR (
  32:     credential_revision >= 0
  33:     AND is_connected = (status = ''connected'')
  34:     AND (status NOT IN (''credentials_verified'', ''webhook_pending'', ''connected'') OR (
  35:       access_token_encrypted IS NOT NULL AND channel_secret_encrypted IS NOT NULL
  36:       AND credentials_verified_at IS NOT NULL AND line_claimed_at IS NOT NULL
  37:       AND line_bot_user_id IS NOT NULL AND line_bot_user_id ~ ''^U[0-9a-f]{32}$''
  38:     ))
  39:     AND (status <> ''connected'' OR (webhook_verified_at IS NOT NULL AND line_bot_user_id IS NOT NULL))
  40:   )) NOT VALID', line_id);
  41: END $$;
  42: 
  43: CREATE UNIQUE INDEX platforms_canonical_line_key ON platforms(lower(btrim(code)))
  44:   WHERE lower(btrim(code)) = 'line';
  45: 
  46: CREATE FUNCTION chatto_preserve_line_identity() RETURNS trigger LANGUAGE plpgsql AS $$
  47: BEGIN
  48:   IF EXISTS (SELECT 1 FROM platforms WHERE id IN (OLD.platform_id, NEW.platform_id)
  49:       AND lower(btrim(code)) = 'line')
  50:     AND (OLD.merchant_id IS DISTINCT FROM NEW.merchant_id
  51:       OR OLD.platform_id IS DISTINCT FROM NEW.platform_id
  52:       OR OLD.external_channel_id IS DISTINCT FROM NEW.external_channel_id) THEN
  53:     RAISE EXCEPTION 'LINE channel identity cannot be transferred' USING ERRCODE = '23514';
  54:   END IF;
  55:   RETURN NEW;
  56: END $$;
  57: CREATE TRIGGER channels_preserve_line_identity BEFORE UPDATE ON channels
  58:   FOR EACH ROW EXECUTE FUNCTION chatto_preserve_line_identity();
  59: 
  60: CREATE FUNCTION chatto_preserve_line_platform() RETURNS trigger LANGUAGE plpgsql AS $$
  61: BEGIN
  62:   IF lower(btrim(OLD.code)) = 'line' AND NEW.code IS DISTINCT FROM OLD.code THEN
  63:     RAISE EXCEPTION 'Canonical LINE platform identity is immutable' USING ERRCODE = '23514';
  64:   END IF;
  65:   RETURN NEW;
  66: END $$;
  67: CREATE TRIGGER platforms_preserve_line_identity BEFORE UPDATE ON platforms
  68:   FOR EACH ROW EXECUTE FUNCTION chatto_preserve_line_platform();
  69: COMMIT;
```

### `apps/api/prisma/migrations/20261006010000_merchant_ai_activation/migration.sql`

```text
   1: -- Additive only: every existing settings row starts with automatic AI disabled.
   2: BEGIN;
   3: SET LOCAL lock_timeout = '5s';
   4: SET LOCAL statement_timeout = '120s';
   5: ALTER TABLE ai_settings
   6:   ADD COLUMN ai_enabled BOOLEAN NOT NULL DEFAULT false,
   7:   ADD COLUMN ai_activated_at TIMESTAMP(3),
   8:   ADD COLUMN ai_activated_by_user_id UUID;
   9: ALTER TABLE ai_settings ADD CONSTRAINT ai_settings_activation_actor_fkey
  10:   FOREIGN KEY (ai_activated_by_user_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE;
  11: ALTER TABLE ai_settings ADD CONSTRAINT ai_settings_enabled_activation_proof_check
  12:   CHECK (NOT ai_enabled OR ai_activated_at IS NOT NULL);
  13: COMMIT;
```

