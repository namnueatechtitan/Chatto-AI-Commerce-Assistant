# AI ↔ Human handover implementation report

Historical report for 2 December. Assignment-only return, unresolved-ticket blocking and final-ticket conversation resolution described below were superseded by the [4 December workflow change](human-to-ai-return-20261204.md). See [current architecture](../architecture/bidirectional-handover.md) for active rules.

2 December 2026, Asia/Bangkok. Implementation phases H0–H6 completed for the existing local deployment. Live customer delivery/generation checks remain explicitly pending.

## Feature status

| Feature | Status | Evidence / limit |
| --- | --- | --- |
| Manual AI_ACTIVE takeover without a Customer Issue | COMPLETE | DB/API, Staff concurrency and production browser tests. |
| Existing escalation acceptance | COMPLETE | Previous waiting/case regression retained. |
| Explicit return, confirmation, settings/restriction/readiness gates | COMPLETE | API errors, dialog cancel/failure/success, shared full/mini controls. |
| Ownership and pending outbound fencing | COMPLETE | Old AI generation/authorization, pre-issue job, human reservation, later ownership cycle and already-dispatched provider boundary tested. |
| Human context continuity | COMPLETE | Delivered human history reaches actual authority contract and planner; failed/private content excluded; fresh price evidence required. |
| Next eligible inbound after return | COMPLETE | Signed fixture webhook starts one new AI execution/reply; return itself starts none. |
| Independent issue lifecycle | COMPLETE | Manual claim creates no issue; return cannot hide/resolve pending cases; explicit resolution remains separate. |
| Dashboard/All Chat/Issues synchronization | COMPLETE | Shared permissions/revision/API/polling; cross-page browser workflow and reload. |
| Audit/tenant security | COMPLETE | Scoped actual persisted events, no LINE transition notices, active membership/role/assignee checks and concurrency tests. |
| Required local AI/model availability probe | COMPLETE | Deployed API's real internal `/readiness` probe PASS; no generation performed. |
| Real LINE recipient receipt and live Ollama follow-up answer | RUNTIME_PENDING | No automated test messages sent to customers and no live generation accuracy claim. |
| Context outside existing memory policy/window | PARTIAL | Existing history permissions, 8-message window and 500-character engine excerpts intentionally preserved. |
| Legacy cloud merchant-policy test | BLOCKED | Existing script imports removed `gemini-client`; unrelated to local runtime. See test limitations below. |

## 1. Branch

`integration/local-llm-multi-tenant`. All pre-existing sidebar/profile/dashboard/conversation changes and unrelated edits were preserved. No commit, push, merge, branch switch, database reset or destructive migration.

## 2–4. Architecture, states and previous transitions

Next.js/React/strict TypeScript, shared DashboardShell/session/merchant context, TanStack Query and CSS Modules; NestJS/Prisma/PostgreSQL; signed LINE ingestion and encrypted/revision-scoped channel runtime. Local AI uses Qwen3.5:9b, BGE-M3, Ollama, existing MCP/SQL/RAG, bounded execution authority and evidence checks.

Actual statuses: AI_ACTIVE, HANDOVER_REQUESTED, HUMAN_ACTIVE, RESOLVED, CLOSED. Before this change, automatic escalation and accepting a waiting case existed. Human send was assignee-only and protected at transport. Manual AI_ACTIVE takeover/explicit return did not exist. History building included customer/delivered AI, omitting human messages. Earlier pending AI authorizations were revoked on waiting-case takeover, but jobs not yet issued and reserved human messages needed additional fencing across return cycles.

## 5. Updated transitions

AI_ACTIVE → HUMAN_ACTIVE through authorized manual takeover; HANDOVER_REQUESTED → HUMAN_ACTIVE through existing acceptance; HUMAN_ACTIVE → AI_ACTIVE through confirmed authorized return. RESOLVED with HUMAN owner may explicitly return after all active cases finish. Existing automatic escalation and next-input reopening remain. Manual takeover creates no ticket. Any unresolved case blocks return instead of being silently resolved. Assignment is cleared on return; subsequent input uses the same room/history.

## 6. Files created

- `apps/api/prisma/migrations/20261202000400_conversation_control/migration.sql`
- `apps/api/src/modules/conversations/ai-availability.service.ts`
- `apps/api/tests/bidirectional-handover.test.cjs`
- `apps/web/components/conversations/conversation-control.tsx`
- `docs/architecture/bidirectional-handover.md`
- This report.

## 7. Files modified for this task

API: `prisma/schema.prisma`, `src/modules/conversations.module.ts`, `src/modules/conversations/{conversation-management.controller.ts,conversation-management.service.ts}`, `src/modules/ai-integration/local-ai-authority.service.ts`, `src/modules/line-webhooks/line-webhooks.service.ts`, `tests/conversation-management-db.test.cjs`, `tests/helpers/conversation-management-ui-fixture.cjs`, `package.json`.

Web: `lib/conversation-management-api.ts`, `components/conversations/{conversation-management-page.tsx,conversation-room.tsx,human-message-composer.tsx,conversations.module.css}`, `components/dashboard/conversation-inbox.tsx`, `tests/{conversation-management-api.test.cjs,conversation-management-ui.cjs}`. Architecture/validation documents link the superseding behavior. Existing edits in shared files remain intact.

## 8–9. API and schema

Existing takeover POST gains AI_ACTIVE support and required nonnegative `expectedRevision`. New same-origin authenticated POST action `return-to-ai` takes `{expectedRevision}`. Detail and issue responses provide `controlRevision`; detail adds `permissions.canReturnToAi`. Finite codes explain disabled/unready/unavailable AI, blocked customer, unresolved case or changed control. Cookie auth, web-origin CSRF checks, tenant scope, safe errors and no-store remain.

One additive nonnegative integer column, default 0, tracks room control revision. No new enum, duplicate issue model or execution revision replaces the existing mechanisms. Revision increments on ownership/assignment/lifecycle changes. The fresh disposable database applied all **18 migrations**; repeat deployment reported **no pending migrations**.

## 10. AI execution protection

Transitions and authority issuance share the existing merchant LINE advisory lock. Pending source webhook events become ineligible, pending execution authorization is revoked and reserved outbound records suppressed. Original pre-issue jobs cannot become valid when the room later returns to AI. Existing reservation/delivery policy and evidence guards remain. No model daemon restart or cross-room invalidation.

Human sending now checks its persisted reserved status and captured room revision immediately before provider I/O. Suppression survives return followed by another takeover. A provider call already dispatched holds the lock until its result is reconciled; tests confirm return waits and does not falsify delivered/unknown outcomes. Accepted external messages cannot be recalled.

## 11. Context continuity

The same canonical conversation and historical links remain. Delivered HUMAN_AGENT messages map to `human_agent` and join customer/delivered AI text within existing policy/window limits. Failed/pending/uncertain human text, notes and system events are excluded. Existing planner instructions treat history as untrusted reference context; current catalog/evidence supplies facts. Deterministic QaEngine test verifies product/color/size reference and a fresh 250 THB catalog price rather than a 9999 THB historical claim. Model and retrieval algorithms are unchanged.

## 12–13. UI and synchronization

Shared compact green takeover/outlined bot return control in All Chat and mini-chat. Responsible member shown when present. Native modal uses requested Thai title/description and cancel/confirm; captures the revision at opening, prevents repeated submit, handles pending/failure and retains backend state. Composer remains locked until confirmed takeover and locks after return. Case acceptance supplies the same revision contract.

Existing user+merchant-scoped five-second polling/cache invalidation updates both chat views, lists, issue status/counts and readiness. Browser tests verify manual takeover and return from both pages, reload persistence, safe failure, exact case navigation and actual merchant switches. No frontend-only ownership toggle.

## 14. Customer Issues

Manual takeover creates no issue. Existing escalated acceptance may mark selected cases IN_PROGRESS. Unresolved OPEN/ASSIGNED/IN_PROGRESS cases prevent return. Return never resolves/closes/removes a case. Resolution remains explicit and does not immediately resume AI; resolved human-owned rooms have a separate return action. The actual issue table/count source is retained.

## 15–16. Security and concurrency

Restricted database runtime role with actual grants; active users/memberships/roles and current merchant/assignee validated server-side. Owner and Staff policies, CSRF, missing/invalid revisions, stale later-cycle requests, cross-store return/send/takeover, same-store other rooms and other merchants tested. Revocation affects only the intended room.

Two concurrent Staff claims produce one winner/one conflict and one event. Winner retry is idempotent. Other Staff cannot send/return. Invalidated AI cannot reserve/reissue after return. Reserved human text cannot send after return/re-takeover. An already-dispatched LINE simulation reconciles before control changes. All transition events are real internal stored messages, with actor/from/to/reason/revision and scope; none are sent to LINE.

## 17. Tests and builds

- **21/21 PASS**: restricted-role DB/API workflows, existing conversation regression, readiness/provider units and context/evidence test.
- **72/72 PASS**: existing API auth, tenant security, messages, onboarding, catalog/store, inbox/profile, LINE configuration and Phase C/D regression selection.
- **23/23 PASS**: frontend client/dashboard/LINE/activation/messages/webhook URL selection, including new safe return-error mapping and revision transport.
- **15/15 PASS**: current local QA endpoint and local-only contract boundary, including model readiness, scoped SQL/RAG/evidence, stale evidence, unsupported providers and auth gates.
- Production Chromium: **PASS**, both pages at 1920/1440/1280/1024/768/390px (12 geometry checks), no page/component horizontal overflow and zero unhandled exceptions. Full prior conversation workflows plus new manual AI takeover, dialog cancel, unavailable-AI failure, successful return/reload, mini-chat return and zero transition-triggered provider calls.
- Strict API build, AI-service build, production Next type/build validation and final Docker API/web builds: **PASS**. `git diff --check`: PASS. There is no separate lint script; production Next runs its configured type/lint validation. Non-blocking stale Browserslist notice retained; dependencies were not upgraded.

Tests use actual Nest controllers, Prisma/PostgreSQL and authority/pipeline services in a disposable database. LINE/model transports are simulated. They verify contracts, ordering and evidence enforcement, not live model semantics or customer receipt.

One pre-existing legacy suite, `apps/ai-service/scripts/merchant-policy.test.cjs`, cannot load because it imports deleted `../dist/modules/llm/gemini-client`. This was identified when running broader AI tests. The current local QA and boundary suites passed separately. The removed cloud path was not restored or changed to hide this failure.

Screenshots/artifacts:

- [Return confirmation, 1440 × 1024](../../build/bidirectional-handover/return-confirmation.png)
- [Returned to AI in All Chat](../../build/bidirectional-handover/returned-to-ai.png)
- [Dashboard after return](../../build/bidirectional-handover/dashboard-returned-to-ai.png)
- [Final browser results](../../build/bidirectional-handover/results.json)

## 18. Local deployment and runtime checks

Backed up `backups/bidirectional-handover-before-20261202.dump` (pg_dump custom format). Additive migration and restricted grants succeeded. Only API/web replaced; Ollama, AI service, PostgreSQL, LINE gateway and ngrok remained running. Before/after: **18 messages, 2 conversations, 1 ticket**, identical hash of existing room identities/statuses; no test transitions performed on real rooms. Migration completion verified.

Web/API health HTTP 200; API/web/AI/PostgreSQL healthy. Existing ngrok remains on gateway port 4001 with inspection disabled. Deployed API's actual authenticated internal readiness probe **PASS**, verifying local service/model availability without generation or customer sends.

Unauthenticated management access remains HTTP 401. Disposable test containers/databases were removed after verification; screenshot/results artifacts remain under ignored `build/bidirectional-handover/`. The local application and AI services remain running.

RUNTIME_PENDING: real authenticated merchant round trip, new real LINE input after manual return, real customer receipt, live Ollama interpretation/answer quality and external provider behavior. Automated tests sent **zero messages to real customers** and did not use merchant credentials for tests.

## 19–20. Limits, risks and unresolved items

History remains governed by existing memory policy, eight-message selection and 500-character engine excerpts. Relevant context outside that window is not newly summarized. Only delivered human text is trusted as conversation context, and it never overrides evidence. Drafts are scoped to selected room/context and not persisted across full navigation.

Returning waits for the next eligible incoming customer message; it never replays old inputs. Every open case conservatively requires human resolution first because the current schema has no finer safe-to-resume classification. Already-dispatched LINE requests cannot be recalled; crash/timeouts remain uncertain without automatic retries. Polling introduces up to roughly five seconds foreground synchronization delay. The readiness probe establishes availability at transition time, not a guarantee against later outages; existing per-message safeguards continue to apply.

Old web tabs must refresh before using revision-required takeover. A failed/unavailable return leaves human control intact. Existing database/AI/channel credentials and model settings were not changed. The legacy cloud test remains a documented pre-existing test limitation; no new feature is blocked by it.
