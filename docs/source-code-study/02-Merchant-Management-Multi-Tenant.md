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

