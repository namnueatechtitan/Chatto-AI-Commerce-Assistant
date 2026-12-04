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

