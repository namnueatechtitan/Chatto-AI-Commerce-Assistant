# Phase 6 — Dashboard Initialization

## ภาพรวมและเหตุผล

Dashboard ใช้ Next Server Component ตรวจ session/membership ก่อน แล้ว hydrate client components ที่อ่านข้อมูลจริงผ่าน TanStack Query เพื่ออัปเดต inbox/status โดยไม่โหลดหน้าใหม่ ไม่มี initial AI generation, order/sales API หรือ Google profile fetch อีกครั้งใน render นี้

## Source traceability

| File | Function | Lines | Responsibility / Called by / Calls | Input → Output | Database impact / Next execution |
|---|---|---|---|---|---|
| `apps/web/app/dashboard/layout.tsx` | DashboardLayout | 12–26 | Next route → getCurrentUser/getMyMerchants | cookie → providers/shell หรือ redirect | R AuthSession/User/MerchantUser ผ่าน API → hydration |
| `apps/web/app/dashboard/page.tsx` | DashboardPage | 3–5 | route → MerchantOwnerDashboard | ไม่มี → root view | ไม่มี direct DB → client queries |
| `apps/web/app/dashboard/providers.tsx` | DashboardProviders/suspend/refreshActivation | 24–53 | layout → QueryClientProvider/session context | userId → shared client/session | ไม่มี → query subscriptions |
| `apps/web/components/dashboard/dashboard-shell.tsx` | DashboardShell/selectMerchant | 23–77 | layout → membership query/selection/Sidebar/TopNavbar | memberships + URL → selected context | revalidate merchants → children |
| `apps/web/components/dashboard/merchant-owner-dashboard.tsx` | MerchantOwnerDashboard | 14–49 | page → readiness/inbox/issues hooks | selected merchant → dashboard sections | อ่าน API ต่าง ๆ → overview/Mini Chat |
| `apps/web/components/dashboard/store-profile.tsx` | StoreProfile | 10–25 | Sidebar → useStoreProfile | merchant → OA name/avatar/fallback | profile GET อาจ cache write → Sidebar |
| `apps/web/hooks/use-dashboard-readiness.ts` | useDashboardReadiness | 8–26 | TopNavbar+page → readActivation | scoped merchant → readiness state | readiness reads → AI/LINE indicators |
| `apps/web/hooks/use-conversation-inbox.ts` | useConversationInbox/useConversationHistory | 26–67 | page/Mini Chat → getInbox/getInboxHistory | merchant/search/cursor/room → normalized pages | read rooms/messages + schedule profile refresh → chat |
| `apps/web/components/dashboard/conversation-inbox.tsx` | HistoryPanel/ConversationSummary/ConversationInbox | 26–115 | feed → first/selected room, history/management detail | room → messages,notes/issue/controls | API reads → workspace |
| `apps/api/src/modules/conversations/conversations.service.ts` | list/history | 26–97 | ConversationsController → requireMerchantPermission/scoped SQL/profile.schedule | user/merchant/cursor/room → items/cursor | R rooms/messages; conditional customer cache refresh → JSON |
| `apps/api/src/modules/conversations/conversation-management.service.ts` | member/room/detail/issues | 19–35,69–98,303–326 | management controller → tenant joins/RepeatableRead | user/merchant/room/status → detail/issues | R member/customer/ticket/note/preference → UI |

## Fetching order จริง

| ลำดับเชิง dependency | Request (browser `/api`; SSR เรียก backend โดยตรง) | เงื่อนไข / Component / data |
|---|---|---|
| S1 | GET `/auth/profile` | getCurrentUser ใน server layout; user/session invalid → login |
| S2 หลัง S1 | GET `/merchants` | getMyMerchants; ไม่มี membership → onboarding |
| C1 หลัง hydration | GET `/api/merchants` | DashboardShell revalidation ใช้ SSR memberships เป็น initialData; poll5s/focus |
| C2 ทำขนานเมื่อเลือกร้าน | GET `/api/merchants/:id/line-channel/profile` | Sidebar StoreProfile; OA cached displayName,picture,basicId; stale5min/gc0 |
| C3 ทำขนาน | GET `/api/merchants/:id/activation/readiness` | TopNavbar และ MerchantOwnerDashboard ใช้ shared key จึง deduplicate; poll15s/stale3s |
| C4 ทำขนาน | GET `/api/conversations?merchantId=...&limit=20` | เฉพาะ chat permission; inbox list; search debounce300ms/filter/cursor; poll5s |
| C5 ทำขนาน | GET `/api/conversations/management/issues?merchantId=...&status=all&page=1&pageSize=15` | เฉพาะ chat permission; counts และ top3 issues; poll5s |
| C6 หลัง C4 มีห้อง | GET `/api/conversations/:conversationId/messages?merchantId=...&limit=50` | Mini Chat เลือกห้องแรก/ที่เลือก; history/cursor; poll5s |
| C7 หลังเลือกห้อง | GET `/api/conversations/management/:conversationId?merchantId=...` | permissions/assignee/notes/latest issue/favorite; HistoryPanel และ Summary shared key |

ลำดับ C2–C5 เป็น partial order ไม่รับประกัน network waterfall แบบตายตัว ถ้าหลายร้านและไม่เลือกร้านจะไม่มี selected-merchant feature calls; ถ้าไม่มีห้องจะไม่มี C6/C7 Retry/focus/poll ทำให้จำนวน request จริงมากกว่า unique endpoints นี้ได้ GET merchants ใช้ซ้ำทั้ง SSR/client จึงนับเป็น endpoint เดียวใน inventory

API ที่ **ไม่เรียกตอน root Dashboard โหลดครั้งแรก**: management/stats (All Chat ใช้), legacy conversations/messages/latest, management POST actions, AI settings/faqs/support/playground, merchant store-edit/staff endpoints, LINE configure/verify/disconnect, AI inference และ outbound LINE reply/push

## DB → UI และ cached external reads

| Data | Source จริง | แสดงที่ |
|---|---|---|
| user.name/email/role | User + MerchantUser/Role | Navbar/profile menu |
| shopName | Merchant | selector/fallback profile/chat merchant label |
| OA displayName/picture | Channel verified profile fields; conditional LINE GET bot/info | Sidebar StoreProfile; รูป fail fallback initials |
| connected / aiEnabled | activation readiness จาก DB proofs/settings | connection note / AiRuntimeStatus |
| customer/avatar/last message/unread | Customer/Conversation/Message/ConversationPreference | conversation list |
| thread messages | Message รวม canonical/historical threads แบบ scoped | Mini Chat HistoryPanel |
| issues/counts | HandoverTicket join same-tenant canonical conversation/customer/member | CustomerIssues + waiting count |
| notes/favorite/assignee | ConversationNote/ConversationPreference/MerchantUser | Mini Chat summary/control data |
| sales/orders/trend | unavailable/null series ไม่ใช่ external API | metric เป็น `—`, chart ว่าง และ orders Coming Soon |

StoreProfile GET อาจขอ LINE bot/info และเขียน profile lease/cache (`merchant-line.service.ts:107–151`); inbox/history schedule customer profile GET `/v2/bot/profile/:userId` แล้วเขียน Customer cache เมื่อหมดอายุ (`line-customer-profile.service.ts:19–79`) จึงไม่ถือ authenticated GET ทุกตัวเป็น read-only ต่อฐานข้อมูล

## State, cache, merchant switching และ errors

QueryClient ผูก userId ที่ providers key; suspend บน 401 หรือ logout cancel ทุก query และ clear cache; unmount clear; feature keys รวม userId+merchantId(+conversation/search/filter) ไม่ใช่ merchant-independent shared key response บาง hook ตรวจ returned merchantId ซ้ำ (`use-store-profile.ts:13–15`, readiness hook)

selectMerchant ตรวจ id อยู่ใน memberships, set merchantId ใน URL, ล้าง activation/preview/conversation/issue/status/page/pageSize/filter/search/view, ใช้ transition และระหว่างเปลี่ยนซ่อน selected/children หลังเปลี่ยน keyed inbox reset room/search; backend ตรวจสิทธิ์ใหม่ทุก feature request cached list ไม่มีอำนาจอนุญาตแทน DB

Loading/readiness error มีข้อความ retry; invalid selection เตือนให้เลือกใหม่; denied chat ไม่เรียก inbox/issue queries; membership revalidation error ซ่อน memberships; session invalid suspend data อย่าคิดว่าการซ่อน Sidebar เพียงอย่างเดียวคือ authorization

## Code และตัวอย่าง response

```ts
// merchant-owner-dashboard.tsx:21–24
const canChat=selected?.role.name==="Owner"||selected?.permissions?.["chat.manage"]===true;
const feed = useConversationInbox(canChat?merchantId:null, search);
const issues = useCustomerIssues(canChat?merchantId:null, "all", 1, 15);
```

รูปแบบตัวอย่าง: inbox `{items:[{conversationId,customerId,displayName,pictureUrl,lastMessageAt,...}],nextCursor:null}`; detail `{merchantId,conversationId,status,controlRevision,customer,favorite,assignee,members,notes,issue,permissions}`; issues `{merchantId,counts,total,page,pageSize,pages,items}` ไม่มี customer/order rows ถูกสร้างจากการแสดง empty state

## Sequence diagram

```mermaid
sequenceDiagram
  actor U as Browser
  participant W as Dashboard server layout
  participant C as Client providers and hooks
  participant A as Nest API
  participant D as PostgreSQL
  participant L as LINE
  U->>W: /dashboard?merchantId=...
  W->>A: GET auth/profile then merchants
  A->>D: session and membership reads
  W-->>U: SSR shell + initial memberships
  U->>C: hydrate
  par access revalidate
    C->>A: GET merchants
  and selected tenant profile/readiness
    C->>A: GET line-channel/profile and activation/readiness
  and chat permission
    C->>A: GET conversations and management/issues
  end
  A->>D: scoped reads
  opt profile cache due
    A->>L: bot/info or customer profile
    A->>D: conditional scoped cache update
  end
  A-->>C: tenant data
  C->>A: first room history + management/detail
  A->>D: scoped room/message/detail reads
  A-->>C: messages and permissions
  C-->>U: render Mini Chat and status
```

## Security และสิ่งที่ควรเข้าใจ

root Dashboard ไม่บังคับ onboarding.complete; Session+membership ยังจำเป็น Readiness ป้าย AI เป็น enabled flag พร้อม timestamp ไม่ใช่ health check ของ model การเปิดหน้าไม่เรียก AI ตอบหรือส่ง LINE และ Mini Chat initial load ไม่ POST markRead โดยอัตโนมัติ พฤติกรรม All Chat อาจต่างกัน ต้องอ่านหน้าที่ถูกใช้งานจริง ไม่ใช้ legacy `dashboard-overview.tsx` แทน default MerchantOwnerDashboard

## คำถามสัมภาษณ์ 10 ข้อ

1. **SSR ทำอะไรบ้าง?** ตรวจ user และ membership แล้วสร้าง initial shell
2. **CSR อ่านอะไรเพิ่ม?** profile/readiness/inbox/issues และห้องแรก
3. **ทำไมบาง GET เขียน DB?** best-effort persisted profile lease/cache
4. **Readiness ถูกเรียกสอง component จะยิงซ้ำเสมอหรือไม่?** shared key ช่วย deduplicate
5. **Poll5s คือ WebSocket หรือไม่?** ไม่ใช่ periodic HTTP query
6. **Dashboard สั่ง model generate ตอนโหลดหรือไม่?** ไม่สั่ง
7. **เปลี่ยนร้านเก็บที่ไหน?** URL query + selected context
8. **คีย์ cache ต้องมีอะไร?** user/merchant/resource/query parameters ตาม feature
9. **Orders มาจาก API ไหน?** default view ยัง unavailable ไม่มี initial order API
10. **Mini Chat โหลดแล้ว mark read หรือไม่?** ไม่เห็น POST markRead ใน initial root flow นี้

## Traceability record (รูปแบบเต็ม)

File: `apps/web/components/dashboard/merchant-owner-dashboard.tsx`  
Function: `MerchantOwnerDashboard`  
Lines: `14–49`  
Responsibility: ประกอบ root dashboard จาก scoped live queries  
Called by: DashboardPage  
Calls: useDashboardMerchant/useDashboardReadiness/useConversationInbox/useCustomerIssues/ConversationInbox  
Input: merchant context/session/URL  
Output: React view ของ metrics/issues/Mini Chat/LINE note  
Database impact: ไม่มี direct DB; API reads และ profile-cache side effects ตามที่อธิบาย  
Next execution: เลือกห้องแล้ว load history/detail หรือเลือก merchant ใหม่  

