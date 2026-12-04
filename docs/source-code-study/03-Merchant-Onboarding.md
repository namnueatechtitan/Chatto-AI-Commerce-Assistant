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

