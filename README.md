# Chatto Platform - local rebuild P1

This Phase 2 candidate uses the existing P Web/NestJS/PostgreSQL foundation. P1 adds strict shared contracts and a local-only unavailable AI boundary. Customer AI, SDK operations and model execution remain disabled. The normal application stack has not been started.

Google OAuth, LINE Login, merchant settings, onboarding, catalog imports, channel proofs, existing frontend, database schema/migrations and historical study reports are preserved. Product payments/orders/subscriptions/inventory operations remain outside scope.

## P1 behavior

- /mcp/chat, /ai/chat and /mock-reply use the same strict chatto.local.v1 validator. Missing/legacy versions fail400; malformed nested/security fields fail400; mismatched transport bindings fail403. Valid inputs return a validated DEPENDENCY_UNAVAILABLE503.
- Every operational/debug/MCP route requires service authentication. The public /health reports liveness with ready=false and execution_enabled=false. Authenticated readiness is unavailable.
- Generation and embedding boundaries throw unavailable, including when configured for Ollama. No model transport, Backend callback or legacy inline pipeline is instantiated. Unsupported providers, active stale cloud settings and arbitrary model URLs are rejected.
- Compose retains the accepted P0 disabled profile, exit command and false LINE verification/reply flags. Source behavior also fails closed when those Compose controls are bypassed.
- API legacy producer/diagnostic types remain explicitly marked compatibility aliases until P3/P7 migration. They are never accepted by strict AI ingress.

The [wire amendment](docs/api-contract/phase-2-draft.md) resolves CB01 operation/fact references, CB02 typed control/release observations and CB03 merchant/general separation. It records all new technical selections, exact shapes, bounds, compatibility and future responsibilities. Schema validity never supplies Backend authorization, evidence or terminal proof.

## Packages and verification

Node22.14.0 / pnpm9.12.0. On Windows use pnpm.cmd without changing execution policy.

    pnpm.cmd install --frozen-lockfile --ignore-scripts --store-dir .pnpm-store
    pnpm.cmd --filter @chatto/shared build
    pnpm.cmd --filter @chatto/config build
    pnpm.cmd --filter @chatto/api build
    pnpm.cmd --filter @chatto/ai-service build
    pnpm.cmd --filter @chatto/shared test:contracts
    pnpm.cmd --filter @chatto/ai-service test:p1

API compilation requires the generated Prisma5.22.0 client. This task generated it from a byte-identical P schema copy in a temporary project with no .env and a sanitized child environment. Only official Prisma build engines were downloaded. No database connection, migration or seed ran. Existing Prisma workspace wrappers load private .env files, so those wrappers were not used for this isolated check.

Dependency installation used ignore-scripts. Lifecycle inventory was inspected; telemetry/donation, native installation and automatic client generation hooks were not run. Prisma Client generation was explicit. The lockfile retains all original P resolutions and adds only shared workspace links and Zod4.5.4. MCP SDK1.30.0 and SQL parser12.0.1 remain pinned source candidates for P6/P4, not unused P1 dependencies.

Shared exports support actual ESM and CommonJS plus both declaration modes; root domain exports stay separate from the pure AI subpath. Shared has no SDK, Prisma or model dependency. Docker builds shared/config before API/AI/Web, excludes private/study/evaluation artifacts, and preserves private port bindings. Docker images were not built or started in P1.

## Validation evidence - 2026-11-28

| Actual command/check | Final result |
|---|---|
| pnpm.cmd install --offline --ignore-scripts --frozen-lockfile --store-dir .pnpm-store | PASS; unchanged lock/resolutions, hooks disabled |
| pnpm.cmd --filter @chatto/shared build | PASS; clean output, strict TypeScript |
| pnpm.cmd --filter @chatto/config build | PASS; clean output, strict TypeScript |
| pnpm.cmd --filter @chatto/api build | PASS; clean output, strict TypeScript |
| pnpm.cmd --filter @chatto/ai-service build | PASS; clean output, strict TypeScript |
| pnpm.cmd --filter @chatto/shared test:contracts | PASS; 13/13, all76 schema shapes and ESM/CJS/types |
| pnpm.cmd --filter @chatto/ai-service test:p1 | PASS; 6/6, zero outbound generation/embedding attempts |
| API node --test --test-concurrency=1 tests/tenant-security.test.cjs tests/latest-messages.test.cjs tests/onboarding.test.cjs tests/store-information.test.cjs tests/catalog-parser.test.cjs tests/merchant-ai-settings.test.cjs tests/merchant-activation.test.cjs | PASS; 66/66 unchanged offline tests, mocked persistence and guarded loopback only |
| Preservation/allowlist/report hashes/git diff --check | PASS; no unexpected/protected edits; all6 reports identical in both workspaces; original tracked diff empty |

Build outputs and API incremental metadata were explicitly removed after absolute-path/reparse-point checks before the final clean build. Clean API compilation used the generated full Prisma Client (not the earlier failed no-engine download attempt). The isolated child environment used the installed pnpm9.12.0 CLI directly; its global bootstrap first failed EPERM under sanitized environment and was bypassed without installing/updating a package manager or changing machine configuration. A read-only Git audit also required forward-slash canonical safe.directory paths; only command-local configuration was used.

P1 mandatory checks pass. Status: OFFLINE_COMPLETE_RUNTIME_PENDING. Earlier failures above are resolved; deferred gates below remain explicit.

Earlier attempts retained in the task evidence: sandbox package/Prisma downloads failed with EACCES and passed on authorized network retries; one unsupported pnpm option was removed. Initial shared build exposed a binding type mismatch; initial API build lacked generated Prisma Client. Contract tests caught PowerShell Unicode fixture encoding, an aggregate validation branch and an aliased synthetic span fixture; all were corrected before the final checks. No existing assertion/gold file was changed.

New tests use synthetic untrusted JSON, not real Backend grants, receipts, evidence or terminal observations. The boundary suite uses one disposable loopback server with fetch/http/https/DNS/socket guards. Zero outbound generation/embedding attempts is a test result for that declared matrix, not deployment egress certification.

Protected old AI suites still import removed cloud clients and expect the old HTTP flow. Their migration is scheduled by Part06 section24/TD01/TD02/TD06/TD09 in P5. They remain unchanged and unexecuted, not claimed passed. DB/browser/model/live LINE suites, full legacy AI test, full root Web build and Docker/runtime gates are deferred. The stale API test:auth target remains unexecuted because its referenced file is absent.

| Gate | P1 evidence | Remaining runtime gate |
|---|---|---|
| V01 | clean build/import/config/strict-contract/zero-attempt matrix | deployment/image egress and full integrated flows |
| V05 | nested/class/descriptor/decision contract validation | Qwen QA, guards, held-out semantic purity/quality |
| V06 | header/body/owner/reference rejection and unavailable ingress | durable Backend tenant/member/capability/receipt authorization |
| V13 | local config rejection, sanitized errors, live != ready | actual Ollama/model digest/readiness/start order |

## Work and provenance

Workspace branch integration/local-llm-rebuild starts at P d936580c06f7af8ef27fc14da7c57a2edf5a28e7. M source is feature/mcp-confidence-guardrail at 604ffb6035f84efd9e74d935d5fab5b7f639c054. No M branch checkout, wholesale lock/schema transfer or history change occurred.

P1A: RM01-RM05, RM08, RM14, AI25/AI26. P1B: BE02, AI27/AI28, RM15, X01/X04/X05, S03/S04/S16. P1C: IN01-IN04, IN07-IN10, IN14, S05. IN11/IN12/IN13/IN16/IN24/IN25 were reviewed and preserved without unnecessary edits; no P1 provider registration is needed in AppModule. IN26 wholesale M config transfer remains deferred. Structure docs updated in the same phase.

| Changed path/group | Treatment / pinned source blob |
|---|---|
| apps/ai-service/src/app.ts | New unavailable createApp; M entry pattern d1744b7feec63636b3ba8b93106827006b1b5523, not wholesale QA/SDK import |
| apps/ai-service/src/index.ts | Replace P monolith 878b47ddd71da14d424033db80dfe9efb436a57f; M startup reference 115bdb09780629ccad95b11e7332b7fc3978fcdf |
| modules/llm/index.ts, llm.types.ts | Local unavailable facade/types; P 74bbe8d3d8712146b13b872fc92bd0b2414fcc67 / e0d9af0aafcb347e89a33430e84be6a3f3e6bc46 |
| modules/embeddings/index.ts | Replace P 918dd021515cb72220336131a586c9750d9bb993 with unavailable boundary; pure normalizeVector reused from M b51a172df4534b99af289520d540f75de78eeabc |
| modules/llm/gemini-client.ts | Removed P 34a1486e9b8f0493097eb35ee0c573ad2df7a330 after runtime callers replaced |
| modules/openai-client/index.ts | Removed P 53f035da541337875af957b7768e2fedb4fb1ba6 |
| modules/vector-store/index.ts | Removed P ff90006ec38a90a28bac44feba5b7d909cee5062; no DB records deleted |
| AI types/ai-contract.types.ts | Strict shared re-export; dormant P utility types retained from e30300a769498ecdd4483bcdc9cf0dcbb6758bc2 |
| API ai-integration/ai-contract.types.ts | Strict re-export plus named legacy producer aliases; P 0c95ab9cfb0cd5155c02db32bcdcbeff7a74c160 |
| AI modules/mcp/schemas.ts | Thin shared wrapper; M schema reference bb496f552c52e433e3c89838f12612a0f57a75bd |
| packages/shared/src/ai-contract.ts | New X01 runtime schemas/types and pure comparisons from Part05 shapes plus Part06 AR01-AR08 and the newly selected amendment |
| packages/shared/scripts/build-runtime.cjs; tsconfig.runtime-cjs.json | New X05/X04 dual build, generated CJS package boundary |
| packages/shared/package.json; tsconfig.json | P df791763da5ebbb196c55b51e0cb107b3ab6fbd7 / 284e7a632a905be414543989f7ed65be68b65185; dual exports and noEmitOnError |
| packages/shared/scripts/ai-contract.test.cjs; AI scripts/p1-local-boundary.test.cjs | Newly authorized persistent P1 regression paths; original tests untouched |
| apps/api/package.json; apps/ai-service/package.json | P f95ad7ef22820e670a48066102dae637bc75f70a / c9896ea7616541812eea8cfe7df858976f41a573; workspace dependency and new test registration only |
| pnpm-lock.yaml | Generated from P 9b230ed005437487bff5f30cbadc5b67b14a57b3 with pnpm9.12.0; no M lock copy |
| packages/config/src/index.ts | P d9436d5d6efc557048f1773b96b144cd903a07e6; remove active cloud catalogue, local-only examples |
| .env.example; docker-compose.yml | Preserve accepted P0 guards, remove obsolete AI settings; P 45356e5e5d05eb38d19fbf4a162d55f48e4485ff / d4ed2c1eb2c14035da51b94c656bf58c4c81c812 |
| Dockerfile; .dockerignore | P ac43d19946ce105c0790d48925284e9f1f056423 / 44f76918ae866b21120467c1f91c4145cbda3bba; shared build order/source-only exclusions |
| docs/deployment/runtime.env.example | P f238d6493d7b3b731469171887afdc0ccc522c12; preserve OAuth/LINE credentials, local AI fields |
| docs/api-contract/phase-2-draft.md | P b638f6e22b304b39f974fec3cee12451e27bc4b0; amendment precedes implementation, historical sections retained as superseded |
| docs/architecture/mcp-phase-2.md; repo-structure.md | P bb8a080972819c4966f22afffc6ade119d7faf89 / f5a422ad523fe55a570d513da7ea71f095118d97; actual P1 boundaries and package structure |
| README.md | P a5b39fe0207993c8f5c59482cb6ab03b9e54bec3; current candidate instructions/evidence/provenance |

AI-relative module paths in this table are under apps/ai-service/src. M original BGE1024/cache/inflight/batch3/chunker/Thai/cosine/BM25/RRF/hybrid/RAM and all10 tools/2 static resources/3 templates remain preserved at the pinned commit. Only the pure normalization function is reused now; full local QA/SDK integration remains P5/P6. P deterministic protocol utilities are dormant and unchanged.

## Platform references and next checkpoint

[Google OAuth](docs/integrations/google-oauth.md), [repository structure](docs/architecture/repo-structure.md), [P1 AI architecture](docs/architecture/mcp-phase-2.md) and existing deployment/LINE guides remain reference material. They do not authorize starting this candidate.

No P2 work, Prisma schema/migration/data change, model inference/download, normal stack startup, live LINE, commit, push, merge or deployment occurred. Future release still requires consumer inventory/non-browser principal decisions, live tenant authority, exact-role DB validation, real terminal/reset proof, model/digest readiness, held-out quality and measured operational thresholds. Stop after P1 for Project Owner review.

## Final preserved working state

integration/local-llm-rebuild HEAD=d936580c06f7af8ef27fc14da7c57a2edf5a28e7; staged diff empty. There are31 changed paths (21 modified,3 deleted,7 new), all authorized, plus the6 pre-existing untracked study reports. The3 deleted paths are inactive cloud/sync clients. No commit/push/merge/deploy. Original workspace remains dev at 8e7a82eae0c9605663dcd97252e715fb7b19459b with only its pre-existing untracked reports and no tracked changes. P/M source refs and all study hashes are unchanged.

Final status for Project Owner review:

     M .dockerignore
     M .env.example
     M Dockerfile
     M README.md
     M apps/ai-service/package.json
     M apps/ai-service/src/index.ts
     M apps/ai-service/src/modules/embeddings/index.ts
     D apps/ai-service/src/modules/llm/gemini-client.ts
     M apps/ai-service/src/modules/llm/index.ts
     M apps/ai-service/src/modules/llm/llm.types.ts
     D apps/ai-service/src/modules/openai-client/index.ts
     D apps/ai-service/src/modules/vector-store/index.ts
     M apps/ai-service/src/types/ai-contract.types.ts
     M apps/api/package.json
     M apps/api/src/modules/ai-integration/ai-contract.types.ts
     M docker-compose.yml
     M docs/api-contract/phase-2-draft.md
     M docs/architecture/mcp-phase-2.md
     M docs/architecture/repo-structure.md
     M docs/deployment/runtime.env.example
     M packages/config/src/index.ts
     M packages/shared/package.json
     M packages/shared/tsconfig.json
     M pnpm-lock.yaml
    ?? apps/ai-service/scripts/p1-local-boundary.test.cjs
    ?? apps/ai-service/src/app.ts
    ?? apps/ai-service/src/modules/mcp/schemas.ts
    ?? docs/rebuild-study/01_MULTI_TENANT_SOURCE_ANALYSIS.md
    ?? docs/rebuild-study/02_MCP_SOURCE_ANALYSIS.md
    ?? docs/rebuild-study/03_COMPATIBILITY_ANALYSIS.md
    ?? docs/rebuild-study/04_IMPACT_ANALYSIS.md
    ?? docs/rebuild-study/05_TARGET_ARCHITECTURE.md
    ?? docs/rebuild-study/06_IMPLEMENTATION_ROADMAP.md
    ?? packages/shared/scripts/ai-contract.test.cjs
    ?? packages/shared/scripts/build-runtime.cjs
    ?? packages/shared/src/ai-contract.ts
    ?? packages/shared/tsconfig.runtime-cjs.json
