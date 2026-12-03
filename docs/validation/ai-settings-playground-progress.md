# AI Settings / Playground progress — 2026-12-03

## Final checkpoint — 2026-12-03, 15:55 Asia/Bangkok

Canonical Thai report: [AI Settings & Playground implementation report](ai-settings-playground-report.md). Architecture: [isolated Playground](../architecture/ai-settings-playground.md). Earlier entries below are historical checkpoints; their pending statements are superseded by this checkpoint.

| Phase | Implementation | Runtime verification |
| --- | --- | --- |
| AS0 | COMPLETE | Existing architecture and asset inspected |
| AS1 | COMPLETE | Four settings cards/shared avatar verified in the existing shell |
| AS2 | PARTIAL | Personality persistence/supported flags verified; stock/prices/long-term memory NOT_SUPPORTED |
| AS3 | COMPLETE | Rules/FAQ persistence, retrieval and revision checks passed |
| AS4 | COMPLETE | UI flow and four viewport sizes passed |
| AS5 | COMPLETE | Restricted DB/authority tests plus actual Qwen/BGE-M3 smoke passed |
| AS6 | COMPLETE | All Chat and Mini Chat AI avatars passed; other identities retained |
| AS7 | COMPLETE | Relevant automated checks 63/63; local service health/readiness passed |
| AS8 | PARTIAL | Screenshots captured/inspected; original design PNG/Figma URL unavailable |

Final builds: shared, API, AI service, frontend TypeScript and production Next build passed; all three Docker application images built and deployed locally. Migration `20261203000200_ai_playground` applied after a database backup. Four core services healthy, AI readiness true, protected routes redirect/deny correctly. Production domain counts unchanged, production Playground session count zero. Evidence: `build/ai-settings-playground/local-runtime-results.json`, `live-qwen-results.json`, `ui-results.json` and suite logs/screenshots.

Current branch remains `integration/local-llm-multi-tenant`; observed HEAD is now `b60da6a` after a change outside this task's commands (initial audit recorded `e0ea6d6`). No commit/push/merge/branch switch/reset was issued by this task. Existing changes are retained.

Late compatibility checks passed: no-settings reads do not create a row; explicit default Save works; metadata cannot leak into onboarding mutation bodies; test-session access binds the exact auth session; invalid control characters/oversize input rejected. FAQ edits invalidate stale onboarding information drafts. Final cleanup removed only the two named test containers, leaving the running local stack intact.

Remaining independent external verification: original design overlay comparison; real-account Owner browser acceptance and real LINE/provider delivery (not exercised against customers). No authorized Phase 2 implementation remains blocked. Unsupported Phase 3 capabilities must wait for an explicitly authorized supported backend.

Branch `integration/local-llm-multi-tenant`, HEAD `e0ea6d6`; all pre-existing dirty changes retained. No commit/push/branch switch/reset.

AS0 COMPLETE: existing AI Settings only exposes activation on `/dashboard/settings`; onboarding already has persisted personality/capabilities/rules. FAQ uses existing knowledge documents and revisions. Local QA uses one `QaEngine`, Ollama `qwen3.5:9b`, BGE-M3, bounded admission, exact evidence quotes, authenticated read-only backend callbacks and `AiExecution` fencing. Production authority is LINE-only; there is no safe existing Playground endpoint. A dedicated test purpose/session binding is required; it must not fabricate customer/channel/conversation records or call production reservation/delivery/handover.

Inspected actual `apps/web/images/Onboarding Progress/hero.png`; reuse through a static import/shared avatar. No AI Settings screenshot PNG or Figma URL is present in supplied attachment folders; CSS export and task content are available. Screenshot comparison remains limited until source image is supplied. User authorizes implementing from these supplied references; no external Figma asset fetch is needed.

Plan AS1–AS3: existing dashboard shell + four compact numbered settings cards, saved/draft state, optimistic policy/FAQ versions, reuse existing settings/FAQ writers. Preserve unsupported capabilities with clear data/service availability. Consume saved personality/rules in the existing QA prompts while retaining exact evidence validation.

Plan AS4–AS5: sticky Playground, official avatar, persistent bounded test-only sessions, saved configuration, cancellation/reset/retry. Extend existing authority with explicit `ai_playground` execution scope, actor/session/membership validation, read-only callback allowlist, existing QA engine and admission (tests fail busy rather than queue ahead of production). No LINE/customer/issues/orders/memory writes.

Plan AS6–AS8: shared AI avatar only in actual AI message presentation; disposable PostgreSQL/security tests, actual local Qwen smoke test without customers, production builds and browser screenshots at requested sizes. Update after each phase.

AS1–AS4 implemented, verification pending: new `components/ai-settings` page/editors/CSS/Playground, shared ChattoAIAvatar, real FAQ editor and existing activation controls retained in a collapsed section. The public onboarding hero file is SHA-256 identical to the requested source (3,091,826 bytes); reuse that existing served asset, no extra image copy. Windows absolute paths are absent from runtime code.

AS5 implemented, verification pending: explicit `ai_playground` wire schema/DB execution purpose, actor+auth-session+membership binding, read-only allowlist, global bounded test admission, same QaEngine and authenticated knowledge callbacks. New test-only session table and additive scope-constraint extension preserve existing LINE/MCP branches. Logout expires authority rows instead of deleting referenced sessions; cleanup deletes only unreferenced expired rows. No production reservation/delivery service is called by Playground.

AS6 implemented, verification pending: All Chat and Mini Chat actual AI message labels/avatars use the shared mascot. Human/customer/store identities unchanged; no persisted message rewrite. Default name is Chatto only for configurations without a saved name. Saved personality/rules are consumed by the existing QA planner/selector; exact fact spans remain unchanged, with bounded persona formatting after evidence checks. Existing P-history semantics remain independent of long-term memory; interest-memory has no supported service and is unavailable, rather than changing the established conversation-context contract.

AS7 first verification: all 20 migrations applied to disposable `chatto_playground_test`, restricted API grants applied. `ai-settings-playground-db.test.cjs` passes 6/6 (five substantive subcases): optimistic settings/FAQ persistence, same-session multi-turn/idempotency, wrong user/store and Staff denial, no production customer/conversation/message/issue/memory/product/decision writes, write SQL rejected, bounded global test admission, reset and logout revocation with existing execution FKs retained. Fixed raw-body allowlists before the global whitelist can strip unsupported fields. No privilege grants added for customer memory merely to make tests pass; admin connection observes negative side-effect counts.

Current environment: `chatto-ai-settings-validation` (source-only image, build bind, readonly source/tests); `chatto-ai-settings-db` is disposable and has no published ports. Shared/API/AI service builds, frontend typecheck and production Next build pass. Chromium installing in test container. Next: existing unit regressions, actual local Qwen smoke with authenticated read-only callbacks, browser checks/screenshots, docs/final report and local rollout after backup/checks. Original Store Management files remain intact.
