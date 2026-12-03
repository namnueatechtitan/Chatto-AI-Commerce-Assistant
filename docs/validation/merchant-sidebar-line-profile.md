# Sidebar implementation report — 2026-12-02

The original implementation, new architecture, route mapping, profile synchronization, database/API additions and security model are described in [merchant-sidebar-line-profile.md](../architecture/merchant-sidebar-line-profile.md).

## Changed files

Backend and database:

- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/20261202000200_line_oa_profile/migration.sql`
- `apps/api/src/modules/merchant-line/line-provider.adapter.ts`
- `apps/api/src/modules/merchant-line/merchant-line.service.ts`
- `apps/api/src/modules/merchant-line/merchant-line.controller.ts`
- `apps/api/tests/line-store-profile.test.cjs`
- `apps/api/tests/line-store-profile-db.test.cjs`
- `apps/api/tests/merchant-line-configure.test.cjs`
- `apps/api/tests/phase-b.test.cjs` (bot-info fixture now includes the OA display name)

Frontend:

- `apps/web/app/dashboard/layout.tsx`
- `apps/web/app/dashboard/conversations/page.tsx`
- `apps/web/components/dashboard/dashboard-shell.tsx`
- `apps/web/components/dashboard/merchant-dashboard.module.css`
- `apps/web/components/dashboard/sidebar.tsx`
- `apps/web/components/dashboard/sidebar.module.css`
- `apps/web/components/dashboard/store-profile.tsx`
- `apps/web/hooks/use-store-profile.ts`
- `apps/web/lib/merchant-line-api.ts`
- `apps/web/package.json` (`test:sidebar:ui` command)
- `apps/web/tests/sidebar-ui.cjs`
- `apps/web/tests/sidebar-interactions.cjs`
- `apps/web/tests/merchant-line-api.test.cjs`
- `apps/web/tests/responsive-ui.cjs` (profile fixtures, Linux Chromium support, fixed rail/fluid content measurements, sidebar screenshots)
- `apps/web/tests/dashboard-interactions.cjs` (mobile menu and merchant profile link expectations)

Documentation: this report, its architecture companion and a link/update in `docs/architecture/merchant-owner-dashboard.md`.

## Verification

Checks ran inside isolated Node 22 Docker containers using the repository's frozen pnpm dependencies. No host dependency installation was required. Production Next builds performed their built-in lint/type validation; this repository has no separate lint script.

| Check | Result |
| --- | --- |
| Shared/config/API TypeScript builds | PASS |
| Web strict `tsc --noEmit` | PASS |
| Production Next build and local API/web Docker images | PASS |
| `line-store-profile`, `merchant-line-configure`, `phase-cd`, `inbox-profile` unit/HTTP regressions | 45/45 PASS |
| Web `merchant-line-api` and `dashboard-model` regressions | 13/13 PASS |
| Existing auth, tenant-security, latest-messages, onboarding, store-information and catalog-parser regressions | 36/36 PASS |
| New real PostgreSQL profile integration test | 1/1 PASS |
| Fresh disposable PostgreSQL migrations, followed by migrate deploy again | 16 applied; second run has no pending migrations |
| New sidebar production browser suite | PASS at 1440, 1280, 1024, 768, 390 and 320px; zero overflow and zero unhandled runtime errors in final run |
| Baseline screenshot run | PASS at 1440 and 390px |
| Local deployed website and API health | HTTP 200 |
| Local profile endpoint without authentication | HTTP 401 |
| `git diff --check` | PASS |

The 95 passing backend/frontend/database checks cover verified profile persistence, existing-store synchronization, TTL/lease deduplication, invalid/missing images, provider and credential failures, cached-data preservation, scoped encrypted credential use, cross-tenant denial, Staff read/Owner-only writes, and disconnect/revision/membership changes during provider requests.

Browser assertions cover the 281px rail, 48px avatar, exact active colors, section order, Coming Soon items, correct profile link, real existing route/submenu accessibility, Staff management restrictions, in-flight store switching, fallback states and mobile focus wrap/Escape restoration. Browser API/profile data is synthetic. Screenshots use the dashboard's existing labeled preview mode; they are not evidence of real LINE delivery or new commerce features.

## Known limitations and existing failures

- Live Bot Info retrieval with the user's actual OA credentials has not been exercised. No existing user session was impersonated. The connected profile browser tests and database tests inject synthetic provider data. The deployed app will attempt lazy synchronization for the authenticated selected store when the user opens its dashboard.
- The old Dashboard UI suite times out at `A messages`: it populates the historical latest-message fixture, while the current dashboard uses the conversation inbox endpoint. The exact failure was reproduced against both the original HEAD build and the redesigned build. This task does not change conversation grouping or replace the inbox fixture contract.
- The broader Phase B suite retains a pre-existing AI bootstrap expectation failure (`AI production bootstrap refuses unsafe configuration before serving`, status 3 vs 0). Its test expects a thrown legacy message; the unchanged AI entry point catches configuration errors and sets its exit code. Other cases in that combined run pass. No AI runtime behavior was modified to satisfy this unrelated assertion.
- Existing product, knowledge and Handover scaffold pages and existing labeled dashboard example metrics remain as they were. This task adds navigation and OA profile synchronization only.
- Visual comparison uses the supplied exported CSS. No actual Figma screenshot was available in the attachments.

## Screenshot artifacts

All images/results are stored in ignored local `build/sidebar-redesign/`:

- [Before — desktop](../../build/sidebar-redesign/before/dashboard-1440.png)
- [Before — mobile](../../build/sidebar-redesign/before/dashboard-390.png)
- [After — desktop fallback](../../build/sidebar-redesign/after/dashboard-1440.png)
- [After — connected OA fixture](../../build/sidebar-redesign/after/connected-desktop.png)
- [After — mobile drawer 390px](../../build/sidebar-redesign/after/drawer-390.png)
- [After — mobile drawer 320px](../../build/sidebar-redesign/after/drawer-320.png)
- [Final sidebar browser results](../../build/sidebar-redesign/after/results.json)

No commit, push or merge was performed.
