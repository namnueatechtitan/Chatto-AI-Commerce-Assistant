# Conversation Management & Customer Issues implementation report

2 December 2026, Asia/Bangkok. Scope: supplied two screenshots, exported CSS and task specification. Automated writes used synthetic fixtures and disposable PostgreSQL. No automated test sent a message to a real customer.

## Feature status

| Capability | Status | Verification / limit |
| --- | --- | --- |
| Shared layout, identities, tabs and exact deep links | COMPLETE | Existing layout reused; soft tabs and browser Back/Forward pass. |
| Chat list/history/search/older history | COMPLETE | Actual controllers/database and production browser checks. |
| Canonical grouping and duplicate/concurrent inbound safety | COMPLETE | Signed synthetic webhook tests retain one room and unique messages. |
| Cached customer/OA profiles and fallbacks | COMPLETE | Existing cache integration retained; profile regressions and fixture UI pass. |
| Personal unread and favorites | COMPLETE | Receipt watermark, delayed input, separate users, persistence/reload and filtering pass. |
| Takeover, assignment, private notes | COMPLETE | Restricted-role DB/API and Owner/Staff browser workflows pass. |
| Human LINE delivery | RUNTIME_PENDING | Persistence/auth/idempotency and simulated provider success/failure pass; real provider not exercised. |
| In-flight AI fencing | COMPLETE | Real local authority authorization is revoked; actual reservation rejected after takeover and after reopening. |
| Ticket filters/counts/pagination/routing/resolution | COMPLETE | Actual HandoverTicket records, independent cases and valid transitions. |
| Dashboard synchronization | COMPLETE | Same pending count, assignment permission and exact issue link checked in browser. |
| Live updates/reconnect | COMPLETE | Existing five-second foreground polling, missed inbound and UUID deduplication verified. |
| AI summary | PARTIAL | Stored ticket summary shown with stale/unavailable caveat; no new generator. |
| Returning control to AI | PARTIAL | Existing next-input reopening preserved; no manual return endpoint existed. |
| Non-text display | PARTIAL | Stored type labels supported; live ingest is text-only. |
| Orders/payment/product association/sales outcomes | NOT_SUPPORTED | No reliable linked contracts; neutral unavailable states per Phase 2 scope. |
| Attachments, other social channels, address, notifications | NOT_SUPPORTED | Supporting workflows absent; no simulated delivery/counts. |
| Real merchant LINE round trip | RUNTIME_PENDING | Requires controlled merchant-operated input, external credentials and provider receipt. |

There is no independent implementation item blocked on another team's code. Unsupported contracts and runtime checks are explicit above.

## 1. Git branch

`integration/local-llm-multi-tenant`. Existing sidebar, OA profile, dashboard and unrelated working-tree changes were preserved. No commit, push, merge, branch switch, destructive reset or production conversation merge/deletion occurred.

## 2. Existing architecture discovered

Next.js 15/React 19/strict TypeScript, CSS Modules, lucide, TanStack Query, authenticated DashboardLayout/Shell. NestJS/Prisma/PostgreSQL with restricted runtime login. Existing signed LINE ingestion, encrypted channel credentials/revisions, customer profile cache, canonical inbox and AI authority/pipeline remain authoritative. No model/provider, Ollama, MCP, embedding, RAG or OAuth configuration was replaced.

## 3. Existing features reused

Canonical merchant/channel/customer room identity, historic-thread links and partial unique constraint; duplicate webhook/message protection; scoped paginated inbox/history/latest APIs; OA/customer profile caching; session/membership authorization; conversation status enums; HandoverTicket/HandoverAssignment; LINE runtime locks and AI delivery guards. Human takeover/send, issue listing, notes/preferences and assignment actions were missing and are added here.

## 4. Files created

- `apps/api/prisma/migrations/20261202000300_conversation_management/migration.sql`
- `apps/api/src/modules/conversations/conversation-management.controller.ts`
- `apps/api/src/modules/conversations/conversation-management.service.ts`
- `apps/api/tests/conversation-management-db.test.cjs`
- `apps/api/tests/human-line-provider.test.cjs`
- `apps/api/tests/helpers/conversation-management-ui-fixture.cjs`
- `apps/web/components/conversations/conversation-management-page.tsx`
- `apps/web/components/conversations/conversation-room.tsx`
- `apps/web/components/conversations/human-message-composer.tsx`
- `apps/web/components/conversations/conversations.module.css`
- `apps/web/hooks/use-conversation-management.ts`
- `apps/web/lib/conversation-management-api.ts`
- `apps/web/tests/conversation-management-api.test.cjs`
- `apps/web/tests/conversation-management-ui.cjs`
- `docs/architecture/conversation-management.md`
- This report.

## 5. Files modified for this task

API: `package.json`, `prisma/schema.prisma`, `prisma/provisioning/api-runtime-grants.sql`, `src/modules/conversations.module.ts`, `src/modules/conversations/{conversations.controller.ts,conversations.service.ts,inbox-types.ts}`, `src/modules/merchant-line/line-provider.adapter.ts`.

Web: `package.json`, `app/dashboard/conversations/page.tsx`, `types/inbox.ts`, `lib/api.ts`, `hooks/use-conversation-inbox.ts`, `components/dashboard/{conversation-inbox.tsx,dashboard-shell.tsx,merchant-dashboard.module.css,merchant-owner-dashboard.tsx,reporting-overview.tsx,top-navbar.tsx}`, `tests/responsive-ui.cjs`, `tests/owner-report-interactions.cjs`. ReportingOverview and its interaction suite were created by the preceding task and extended here. Existing unrelated edits in shared files remain intact.

Documentation: earlier dashboard architecture/validation pages link to this superseding workflow.

## 6. Frontend components

Page coordinates tabs, merchant context, scoped search/list and ticket table. ConversationRoom renders chronological history, actual events, cached summary, customer details, notes and assignment. Shared HumanMessageComposer serves full chat and Dashboard mini-chat with backend permissions, multiline text, keyboard submission, emoji insertion, idempotent request identity, failure feedback and retained drafts. Unsupported attachment actions are disabled. Grid/Flex, independent scrolling and mobile list/detail views replace absolute CSS.

## 7–8. Existing and new APIs

Existing `/conversations`, history and `/messages/latest` routes remain. New `/conversations/management` GET operations are stats/issues/detail and POST actions favorite/read/note/takeover/assign/resolve/send. All are cookie-authenticated, merchant-scoped, bounded/no-store; mutations verify web origin and errors are sanitized. See [complete API contracts](../architecture/conversation-management.md).

## 9. Database changes

Additive receipt time/index, preference and private-note tables with composite tenant foreign keys, scoped membership unique key and ticket pagination index. Existing enums/tickets/conversations are reused. Final SQL applied **17 migrations** to a fresh disposable database; a second deployment reported **no pending migrations**. Receipt default verified as `clock_timestamp()`, preserving historical event time while detecting delayed receipts. Runtime tests used actual grants with a non-owner role lacking database/schema creation rights.

## 10. Conversation grouping

Existing canonical room grouping stays merchant/channel/customer based, never name/avatar based. Signed synthetic duplicate/concurrent inbound tests retain one canonical room and unique message IDs. Historical-thread reads remain scoped to the same customer/channel/merchant. UI selection and reload create no room. Existing production records were not merged or deleted.

## 11. Human handover

Atomic lock order matches LINE ingestion/delivery. HANDOVER_REQUESTED → HUMAN_ACTIVE assigns one membership; selected OPEN/ASSIGNED cases become IN_PROGRESS. Winner retry is idempotent; concurrent another-user takeover cannot steal a human-active room. Owner may reassign only authorized same-store members. Changes record actual system events and audit assignments.

Pending AI authorizations are revoked and accepted reserved AI deliveries suppressed. Real local authority issuance/reservation tests show old authorization remains unusable after later reopening. Already-accepted provider sends cannot be recalled.

## 12. Real-time mechanism

Existing five-second foreground polling and focus/reconnect refetch update room ordering/previews, message history, permissions, counts, cases and assignees. UUIDs deduplicate results. Older pagination preserves scroll; autoscroll occurs near bottom. Mutations invalidate user+merchant caches including Dashboard. Context switches/session expiry hide old customer data. Visible full-chat selection marks read; mini-chat does not mark unseen history read.

## 13. LINE OA and messaging

Reuse server-cached OA/customer profiles with safe fallbacks, keeping OA/user/customer identities separate. Human push is added to the existing provider adapter because later merchant replies cannot depend on expired reply tokens. A persisted UUID reservation and immediate pre-send channel/membership/state/assignee recheck protect delivery. Fixed HTTPS endpoint, bearer header, bounded timeout, no redirects, no credential exposure.

Retries of the same client request do not re-send. Rejected/unknown results persist; no automatic retry occurs after ambiguity/crash. UI says LINE accepted the request, not guaranteed recipient delivery. A 409 requires LINE's accepted-request header, following [official retry semantics](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/).

## 14. Customer Issues lifecycle

Existing AI escalation policy creates tickets; no new escalation policy. Ticket filters use OPEN/ASSIGNED, IN_PROGRESS, RESOLVED/CLOSED and complete tenant totals, with deterministic creation-time/id pagination and exact case routing. Separate cases remain independent. Resolution sets IN_PROGRESS → RESOLVED, resolving the room only after all active cases finish. It does not immediately resume AI; next customer input follows existing reopening logic.

## 15. Dashboard synchronization

Pending metric/issue preview query the same ticket API, independent of chat search/page size. The mini-chat uses actual inbox/history, the same permission source, stored ticket summary and composer. Browser tests compare Dashboard pending count with authoritative counts, verify stored summary and assignment transfer disables Owner mini-send, and verify exact room/case navigation.

## 16. Authorization and tenant isolation

Tests cover unauthenticated/expired sessions, origin CSRF validation, active roles/users/memberships, assignee-only send, Owner-only assignment, cross-store case/room/customer/member access, concurrent claims and revocation. Composite foreign keys reject cross-merchant preferences/notes. Notes never enter history, provider calls or AI context, and injected HTML renders escaped. Personal favorites differ between Owner and Staff. Session expiry removes customer timeline data.

## 17. Test results

- New restricted-role DB/API and provider suite: **13/13 PASS** (parent suite, eleven workflow subtests and provider suite).
- Existing backend auth, tenant security, latest messages, onboarding, store/catalog, inbox/profile, channel configuration and Phase C/D regression: **72/72 PASS** in the isolated build.
- Final frontend management-client, dashboard selection, LINE, activation, latest-message and webhook URL selection: **22/22 PASS**.
- Production Chromium: **PASS**, 12 layout checks (both pages at **1920/1440/1280/1024/768/390px**), no page/component horizontal overflow and **0 unhandled runtime exceptions**.
- Existing Dashboard browser entry point updated for management read contracts: **PASS**, seven viewports including 320px, exact issue navigation and read-only permission fixture, zero unrelated mutations/runtime errors. Expected visible-message read acknowledgements are explicitly handled; takeover/send remain denied in that fixture. See [Dashboard regression result](../../build/owner-report/results.json).
- Browser workflows pass: tabs/Back/Forward, scoped search/empty/reset, personal unread, favorite/note persistence and reload, escaped private note, authoritative takeover, persisted human send/failure/draft, inbound polling and offline/reconnect catch-up, older history/deduplication, issue filter/pagination/exact-case takeover, resolution, Owner-to-Staff assignment, Staff permissions, cross-store denial, actual merchant selector, mobile list/detail/Back, session expiry and Dashboard synchronization.

Nest controllers and Prisma/PostgreSQL were real in the fixture service; provider transport was simulated. Tokens/credentials/data were synthetic. **Zero live provider calls.** Test fixtures/browser state are ignored artifacts, excluded from runtime images.

## 18. Build and local rollout

Strict API TypeScript and production Next build/type validation: PASS. Frozen dependencies retained. Non-blocking notice: Browserslist data is old; no unrelated dependency upgrade was introduced.

Both final Docker images built successfully. Before migration, `backups/conversation-management-before-20261202.dump` was saved using pg_dump custom format. Additive migration/runtime grants succeeded, then only API/web containers were replaced. Counts before and after migration were identical: **12 messages, 2 conversations, 1 ticket**. Migration completion verified. AI, Ollama, PostgreSQL, LINE gateway and ngrok were not restarted for this rollout.

Post-rollout: web root and API health HTTP **200**; new management endpoint without session **401**; API/web/AI/PostgreSQL containers healthy. Existing ngrok URL still forwards to `http://127.0.0.1:4001` with inspection disabled. These checks do not claim an authenticated real LINE round trip.

Final `git diff --check`: PASS. Disposable validation containers/databases were removed after verification; screenshots/results remain under ignored `build/`. Local runtime services remain running.

## 19. Screenshots and comparison

- [All Chat, exact 1440 × 1024](../../build/conversation-management/all-chat-1440.png)
- [Customer Issues, exact 1440 × 1024](../../build/conversation-management/customer-issues-1440.png)
- [All Chat, 390px](../../build/conversation-management/all-chat-390.png)
- [Customer Issues, 390px](../../build/conversation-management/customer-issues-390.png)
- [Final browser results](../../build/conversation-management/results.json)

Compared with both supplied screenshots/CSS: reused 281px sidebar/70px header, compact typography, white panels/light background, green active tabs/actions, three-column 680px workspace, gray customer/green outgoing bubbles, customer avatar/details, orange recorded escalation, six-column issue table, status filters and bottom pagination. Tablet details move below and mobile splits list/detail with internal table scrolling. Long content wraps.

Intentional differences: fixture identities rather than reference customers; neutral missing avatar/order/product/sales states; polling/context labels; existing authorized sub-navigation and Coming Soon labels. No fake Facebook/Instagram or commerce values. This is visual/geometry inspection, not pixel-diff certification.

## 20. Unsupported features

Orders/payment/refunds/inventory, linked product filters, order-number search, independent response-due/sales outcomes, attachment transport/non-text ingest, additional social channels, address and notification counts. No reliable Phase 2 contracts exist for them. Stored summaries may be stale; there is no new automatic generator or manual return-to-AI policy.

## 21. Pending runtime checks

Real authenticated merchant session; new real LINE input/profile refresh; actual provider acceptance and customer receipt; live AI escalation/human takeover with real credentials. These require a controlled merchant-operated round trip. Automated tests did not mutate real customer workflows or send test messages to customers.

## 22. Risks and practical limits

Polling adds up to about five seconds foreground latency; suspended tabs may refresh later. Unknown/crashed LINE reservations are not automatically resent; inspect history before intentionally sending a new message. Accepted provider messages cannot be recalled. Existing history starts unread until read. Latest 50 notes/up to 100 assignment options are displayed; older data is preserved. Receipt column/index migration can briefly lock a large table (five-second lock acquisition limit); local backup was taken before rollout. Selected-room draft/request identity survives transient detail read errors but is intentionally discarded on room/context unmount.
