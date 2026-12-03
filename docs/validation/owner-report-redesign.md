# Merchant Owner Dashboard redesign — 2026-12-02

## Architecture discovered

The project uses Next.js App Router, strict TypeScript, CSS modules, lucide icons, Recharts and TanStack Query. The route is `/dashboard`, inside the existing authenticated `DashboardLayout` and `DashboardShell`. Active stores come from authorized memberships and the `merchantId` query parameter. The existing 281px sidebar already has server-side LINE OA profile synchronization and safe fallbacks; it is reused.

The previous main page mixed real conversation history with labeled example revenue, orders, trends and a separate preview conversation workspace. The new production dashboard removes those examples from its rendered tree, including when `preview=1` is supplied. Historical preview components remain in the repository, but the redesigned page does not import or render them.

The working tree already contained the preceding sidebar/LINE profile work. Those changes were preserved. This task changes frontend presentation and its validation harness only; it adds no backend endpoint, database migration, status enum, credential operation or commerce feature.

## Files created

- `apps/web/components/dashboard/reporting-overview.tsx`: reporting status cards, analytics cards, seven-day chart shell, actual conversation issues and unavailable orders panel.
- `apps/web/components/dashboard/owner-report.module.css`: compact reporting layout and responsive grids.
- `apps/web/tests/owner-report-ui.cjs`: isolated production browser test entry point.
- `apps/web/tests/owner-report-interactions.cjs`: actual inbox-contract, search, selection, store switching, profile and read-only workflow assertions.
- This implementation report.

## Files modified

- `apps/web/components/dashboard/merchant-owner-dashboard.tsx`: composes reporting, trends/issues and inbox/orders rows, preserves store selection and activation feedback, removes example datasets.
- `apps/web/components/dashboard/conversation-inbox.tsx`: adds the summary column and issue-to-chat selection, preserves real inbox/history queries and composer restrictions, formats times in Asia/Bangkok.
- `apps/web/components/dashboard/merchant-dashboard.module.css`: IBM Plex Sans Thai, page/header tokens, compact independently scrolling three-column chat workspace, mobile list/detail layout.
- `apps/web/components/dashboard/top-navbar.tsx`: page title, compact authenticated account menu with accessible name. Existing AI configuration status and notification popover are retained.
- `apps/web/package.json`: adds `test:owner-report:ui`.
- `apps/web/tests/dashboard-owner-ui.cjs`: keeps the existing `test:dashboard:ui` entry point pointed at the redesigned production dashboard.
- `apps/web/tests/responsive-ui.cjs`: adds isolated inbox/history fixtures, OA profile fixtures, exact viewport capture and element-overflow diagnostics. The dashboard-specific run does not execute unrelated onboarding fixture mutations or require the old proportional rem sizing of fluid dashboard panels.
- `docs/architecture/merchant-owner-dashboard.md`: links this record and marks the older example-data implementation as historical.

## APIs reused and real data

| Display | Existing source | Interpretation |
| --- | --- | --- |
| Logged-in account, store selector, role | Authenticated layout and membership APIs | Existing authorization retained |
| Store name/image in sidebar | `/api/merchants/:id/line-channel/profile` | Existing server-side token handling, per-user/store query keys and avatar fallback |
| AI configured on/off, LINE connected | `/api/merchants/:id/activation/readiness` | Configured automation state; not a new LLM health probe |
| Conversation list, customer profile, latest message, ownership | `/api/conversations?merchantId=...` | Existing merchant-scoped identities, search, pagination and five-second polling |
| Selected conversation history and sender/delivery status | `/api/conversations/:id/messages?merchantId=...` | Existing stored customer, AI, human and system messages |
| Waiting handover value | `HANDOVER_REQUESTED` in loaded unfiltered inbox pages | Marked `*` as a loaded-page sample, not a whole-store total; `≥` appears when more pages exist |
| Customer issues rows | Existing recorded conversation statuses and latest messages | Not an inferred issue classification or a new LLM summary |

Searching the chat list uses its existing query and does not change the separate unfiltered issue sample. Clicking **ดูแชท** selects that actual conversation and opens its mobile detail view. An already resolved/closed row never triggers an invented state transition. The header status does not claim an unknown or disabled AI is running.

## Unavailable features and data

The five requested order cards, sales, refund, packing, shipping, cancellation and recent-order fields have no supported merchant order API in this Phase 2 application. They show `—` or Coming Soon and have no fake link or invented filter.

Daily AI answers, successful autonomous resolution rate, AI sales, low stock, product demand/reviews, total/new customers and repeat purchase metrics cannot be reliably calculated from existing dashboard contracts; they show `—`. An AI message is never counted as a resolved conversation. No stock, order, payment or inventory implementation was introduced.

The seven-day chart uses Recharts, the requested four series colors/styles, Thai currency formatting and dual axes. Its calendar uses Asia/Bangkok. All series values are `null` because no historical reporting endpoint exists; the empty overlay explicitly says data is unavailable. Axis ticks are scale markings, not reported sales/counts. There are no fabricated lines or random data, and no reporting fetch to fail or fall back to examples.

The summary column explains that no stored summary, product/order association or shipping status is available. No new LLM call is made. Existing human handover and merchant-send operations are unavailable in the current API, so the actual-history handover button and composer stay disabled. The notification API is also unavailable, so no unread dot/count is fabricated.

## Verification

The following checks were executed with frozen pnpm dependencies inside isolated Node 22 Docker containers:

- Production Next build and its built-in type/lint validation: PASS. There is no standalone lint command in this package.
- Strict frontend `tsc --noEmit`: PASS.
- Existing frontend tests for dashboard selection, scoped LINE/profile requests, activation, latest-message client and webhook URL validation: **20/20 PASS**.
- Production browser checks: **PASS at 1920, 1440, 1280, 1024, 768, 390 and 320px**, with no page overflow, component overflow or unhandled runtime exceptions in the final run.
- Interaction checks: real inbox/history contract, recorded AI sender, unavailable metrics, disabled handover/composer, customer search/empty results, search reset, issue selection, actual store selector navigation, OA profile update, no outgoing-store message remaining after switching, error/unselected states, and mobile list/detail/back: PASS. No fixture writes occurred.
- `git diff --check`: PASS.

The screenshot inspection found and corrected narrow-screen table overflow, including the off-screen positioned screen-reader-only heading. The issues table now scrolls inside its panel. The production `test:dashboard:ui` entry point invokes the new suite; the old preview-only interaction script is no longer that command's test target.

Browser data and messages are synthetic API fixtures. This is not a claim of a real LINE delivery, actual merchant profile refresh with provider credentials, or actual human handover. Backend authorization/SQL code was not changed, and backend/database suites were not rerun for this frontend-only task.

## Screenshots and differences from the reference

- [Exact 1440 × 1024 viewport](../../build/owner-report/dashboard-1440-viewport.png)
- [Full desktop page](../../build/owner-report/dashboard-1440.png)
- [1920px desktop](../../build/owner-report/dashboard-1920.png)
- [768px tablet](../../build/owner-report/dashboard-768.png)
- [390px mobile](../../build/owner-report/dashboard-390.png)
- [Final browser results](../../build/owner-report/results.json)

The layout follows the supplied image: white fixed sidebar, 70px desktop header, light page background, five compact order cards, three pale analytics cards, trends/issues row and three-column inbox beside recent orders. It uses Grid/Flex rather than absolute coordinates. Readability and unavailable-state explanations take priority over the reference's smallest text and sample values.

Intentional differences: unknown metrics replace the reference numbers and lines; unsupported orders display an empty panel; summaries remain empty; handover/send stay read-only; notification counts are omitted; the store selector and scope explanation remain visible. Content can scroll below 1024px rather than being clipped to a fixed canvas. The existing sidebar includes Coming Soon labels and authorized sub-navigation from the preceding task.

The final local web image was rebuilt and its web container replaced. The website and API returned HTTP 200 afterward, and the existing ngrok domain still forwards to the LINE-only gateway on port 4001 with inspection disabled. Database, backend and AI containers were not restarted. No commit, push or merge was performed. Real provider availability remains an external runtime dependency.

## Subsequent conversation update

The [Conversation Management implementation report](conversation-management.md) supersedes this task's read-only handover/composer and issue-preview limitations. Dashboard now uses the same ticket counts, permissions and human composer as All Chat.

