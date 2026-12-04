# Phase 5 — Completion และการเปิด AI

## ภาพรวมและเหตุผล

ขั้นสุดท้ายเปิดสิทธิ์ตอบอัตโนมัติของร้านอย่างชัดเจน มีการยืนยันใน UI และตรวจความพร้อมซ้ำใน transaction หลักฐานสำเร็จอยู่ที่ `AiSetting.aiEnabled`, `aiActivatedAt`, `aiActivatedByUserId` และ `AiActionLog` **ไม่มี API `/onboarding/complete` และไม่มี `Merchant.onboardingCompletedAt`** Merchant.status ไม่ถูกเปลี่ยนจาก TRIAL เป็น ACTIVE ในขั้นนี้

## เงื่อนไขจาก Source

`apps/api/src/modules/merchant-activation/activation-readiness.ts:11–46` คืน 4 checks:

| Check | เงื่อนไข |
|---|---|
| store | Owner มีอยู่, Merchant ACTIVE/TRIAL, shopName/category/hours ถูกต้องตาม storeInformationReady |
| line | canonical LINE platform active เพียงหนึ่งตัว, active channel เพียงหนึ่ง, CONNECTED/isConnected, numeric externalChannelId, revision>0, encrypted secret/token, credentialsVerifiedAt,webhookVerifiedAt,lineBotUserId,lineClaimedAt ครบ |
| knowledge | เท่ากับ storeReady; product/FAQ count เป็นข้อมูลประกอบ มีศูนย์ได้ |
| aiContext | ต้องมี AiSetting จริงใน DB; botName valid<=80, language th/en, tone และ fallback อยู่ enum ที่แอปยอมรับ |

`ready = every(check.ready)` ต่างจาก `aiEnabled = settings.aiEnabled && settings.aiActivatedAt` readiness helper ไม่มี write หรือ provider call ไม่ตรวจ availability ของ Ollama/model/AI service และไม่ตรวจ LINE_REPLY_ENABLED ณ จุดนี้ ดังนั้นป้าย AI เปิดอยู่ไม่รับรองว่า inference และ outbound message สำเร็จได้ทุกขณะ

## Source traceability และ Execution

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | Database impact / Next execution |
|---|---|---|---|---|---|
| `apps/web/components/onboarding/activation-page.tsx` | `ActivationPage`, submit | 34–88 | step route → useMerchantActivation, checkbox | merchantId/confirmed → mutation/navigation | API mutation → Dashboard |
| `apps/web/hooks/use-merchant-activation.ts` | `refresh`, `change` | 14–44 | UI → readActivation/activateMerchant/pauseMerchant | merchant/enabled → readiness/bool | API → update query/readiness or error |
| `apps/web/lib/merchant-activation-api.ts` | request/readActivation/activateMerchant/pauseMerchant | 18–34 | hook → fetch same-origin/no-store | UUID/body{} → typed JSON | ไม่มี direct DB → controller |
| `apps/api/src/modules/merchant-activation/merchant-activation.guard.ts` | `canActivate` | 9–22 | activation routes → session/Origin/raw payload validation | request → authenticated identity | session read → controller |
| `apps/api/src/modules/merchant-activation/merchant-activation.controller.ts` | readiness/activate/pause | 5–20 | routes → service | merchant UUID/user → readiness/result | service → JSON |
| `apps/api/src/modules/merchant-activation/merchant-activation.service.ts` | `readinessIn`, `readiness` | 20–30 | reads → Owner existence/helper | authorized merchant → checks | R Merchant/Owner/Channel/AiSetting/Product/KnowledgeBaseDocument → UI |
| ไฟล์เดียวกัน | `writeAccess`, `activate`, `deactivate` | 32–66 | write → merchant-line/merchant locks, membership lock, authorize, readiness | user/merchant → success flags/timestamp | U AiSetting/C AiActionLog → success route |

1. UI โหลด readiness; ต้องเป็น Owner, ready, ยังไม่ enabled, ไม่ loading/pending และติ๊ก confirmed จึงกดเปิดได้
2. ส่ง POST activation `{}` ข้อมูล aiEnabled/merchant ใน body ไม่ได้รับอนุญาต guard ไม่รับ query หรือ nonempty body
3. `writeAccess` lock ลำดับ merchant-line → merchant → membership/user/role rows แล้ว authorize Owner/merchant state
4. `activate` โหลด readiness ใหม่ ไม่เชื่อ readiness ที่ browser เคยอ่าน ถ้าไม่ครบ 409 `MERCHANT_NOT_READY` พร้อม checks
5. ถ้าเปิดแล้วคืน `alreadyEnabled:true` ไม่สร้าง activation/log ซ้ำ ถ้ายังไม่เปิด update enabled/actor/time และ log `AI_ACTIVATED` ใน transaction เดียว
6. epoch timestamp ใหม่อย่างน้อยเก่าบวก 1ms ช่วยให้ downstream ปฏิเสธงาน AI จากก่อน pause/resume
7. hook ตรวจ success และ enabled จาก response; step6 ใช้ `refreshAfter:false` ไม่รอ GET เพิ่มก่อนนำทาง; router.replace `/dashboard?merchantId=...&activation=success`
8. pause ใช้ DELETE และตั้ง false พร้อม AI_DEACTIVATED log ไม่ล้าง activatedAt; รอบ activate ถัดไปได้ epoch ใหม่

## Code / Request / Response

```ts
// merchant-activation.service.ts:45–48
const readiness = await this.readinessIn(db, merchantId);
if (!readiness.ready) throw new ConflictException({ code: "MERCHANT_NOT_READY", message: "Merchant is not ready for AI activation.", checks: readiness.checks });
if (readiness.aiEnabled) return { success: true, aiEnabled: true, alreadyEnabled: true, activatedAt: readiness.activatedAt };
```

```http
GET /api/merchants/<merchant-uuid>/activation/readiness
→ 200 {"merchantId":"<uuid>","ready":true,"aiEnabled":false,"activatedAt":null,"checks":{...},"channel":{...},"aiSummary":{...}}

POST /api/merchants/<merchant-uuid>/activation
Origin: <WEB_URL origin>
Cookie: chatto_session=<opaque-token>
Content-Type: application/json

{}
→ 200 {"success":true,"aiEnabled":true,"alreadyEnabled":false,"activatedAt":"<ISO timestamp>"}
```

## Diagram

```mermaid
sequenceDiagram
  actor O as Owner
  participant P as ActivationPage
  participant A as Activation API
  participant D as PostgreSQL
  O->>P: review checks + confirm
  P->>A: GET readiness
  A->>D: membership + readiness reads
  A-->>P: ready / checks
  O->>P: activate
  P->>A: POST activation {}
  A->>D: lock + reauthorize + recheck
  alt not ready
    A-->>P: 409 MERCHANT_NOT_READY
  else ready
    A->>D: update AiSetting + insert audit log
    A-->>P: success + activation epoch
    P-->>O: Dashboard navigation
  end
```

## Route protection, errors และ Security

Dashboard layout ตรวจ User session และอย่างน้อยหนึ่ง membership แต่ **ไม่ได้บังคับ complete** ผู้ใช้จึงเปิด Dashboard ด้วย incomplete settings ได้พร้อมสถานะจริง/ข้อความที่ยังไม่พร้อม ถือเป็นพฤติกรรมที่มีใน code ไม่ใช่หลักฐาน auth bypass หาก skip LINE จะ complete ไม่ได้และ activate 409 แต่ยังดู Dashboard ของร้านที่มีสิทธิ์ได้

readiness เป็น snapshot; mutation rechecks ใน transaction ป้องกันเปลี่ยน LINE/ข้อมูลร้านระหว่างหน้า review กับกดเปิด การล็อกไม่ได้รับรอง provider availability หลัง commit หาก DB error ที่ไม่ใช่ HttpException ถูกแปลง 503 คงที่; P2034 เป็น 409 ไม่มี application fixes ในรายงานนี้

## สิ่งที่ควรเข้าใจและคำถามสัมภาษณ์ 10 ข้อ

1. **Complete บันทึก field ไหน?** derived progress; activation บันทึก AiSetting และ log
2. **Merchant เปลี่ยนเป็น ACTIVE หรือไม่?** ไม่เปลี่ยนใน activate
3. **Product/FAQ ศูนย์เปิดได้หรือไม่?** ได้ถ้า checks อื่นครบ
4. **LINE credentials valid อย่างเดียวพอหรือไม่?** ยังต้อง signed webhook proof
5. **ready กับ aiEnabled ต่างกันอย่างไร?** ความพร้อม config เทียบกับ Owner เปิดใช้งานแล้ว
6. **POST ซ้ำทำอะไร?** revalidate แล้วคืน alreadyEnabled หากพร้อมและเปิดแล้ว
7. **ทำไม timestamp monotonic?** invalidate งานค้างจาก epoch เก่า
8. **Pause ล้างวันที่เปิดหรือไม่?** ไม่ล้าง
9. **ป้าย AI ทำงานรับรอง model online หรือไม่?** ไม่รับรอง เป็น DB activation state
10. **Dashboard เปิดก่อน complete ได้หรือไม่?** ได้ แต่การตอบอัตโนมัติมีกฎ readiness/activation ของตนเอง

## Traceability record (รูปแบบเต็ม)

File: `apps/api/src/modules/merchant-activation/merchant-activation.service.ts`  
Function: `MerchantActivationService.activate`  
Lines: `42–55`  
Responsibility: revalidate readiness และเปิด AI ของร้าน  
Called by: MerchantActivationController.activate  
Calls: writeAccess/readinessIn/aiSetting.update/aiActionLog.create  
Input: userId/merchantId; client command{}  
Output: success/aiEnabled/alreadyEnabled/activatedAt  
Database impact: transaction U AiSetting + C AiActionLog + policy trigger หากเปลี่ยนจริง  
Next execution: useMerchantActivation.change → ActivationPage.confirmActivation → Dashboard  

