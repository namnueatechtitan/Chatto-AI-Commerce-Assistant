# Repository and Runtime

??????????: 2026-12-03 (Asia/Bangkok) ? Scope: current Working Tree + deployed Docker snapshot

?????: PARTIALLY_VERIFIED ? runtime ??????????; source/image parity ????????????

Repository: Chatto-AI-Commerce-Assistant-2 (package chatto-platform). Branch **integration/local-llm-multi-tenant**; HEAD **d31c7ecd0a1d38750bb83d39fcf61a739df5c122**; latest subject feat: improve LINE OA connection UI; upstream origin/integration/local-llm-multi-tenant. Commit timestamp 2026-12-03T17:52:52+07:00. ??? fetch ???? checkout branch ????

Working Tree ?????? edits ?? AI pipeline, tracing ??? lockfile. ????????? current files ?????? HEAD ???????????????. ?????????????????????????????? audit ????:

```text
 M .gitignore
 M apps/ai-service/scripts/local-qa.test.cjs
 M apps/ai-service/src/app.ts
 M apps/ai-service/src/modules/llm/ollama-client.ts
 M apps/ai-service/src/modules/qa/backend.ts
 M apps/ai-service/src/modules/qa/engine.ts
 M apps/ai-service/src/modules/qa/local-embeddings.ts
 M apps/ai-service/src/modules/retrieval/index.ts
 M apps/api/src/modules/ai-integration/ai-integration.service.ts
 M apps/api/src/modules/ai-integration/local-ai-authority.service.ts
 M apps/api/src/modules/internal-ai/internal-ai.controller.ts
 M apps/api/src/modules/internal-ai/readonly-query.service.ts
 M apps/api/src/modules/line-webhooks/line-webhooks.service.ts
 M apps/api/tests/local-line-qa.test.cjs
 M apps/api/tests/phase-b.test.cjs
 M packages/shared/package.json
 M pnpm-lock.yaml
?? docker-compose.trace.yml
?? docs/source-code-study/
?? docs/system-audit/
?? packages/shared/scripts/ai-trace.test.cjs
?? packages/shared/src/ai-trace.ts
?? scripts/ai-trace.cjs
```

## Structure

| Directory | Responsibility |
| --- | --- |
| apps/web | Next.js React Dashboard + same-origin BFF |
| apps/api | NestJS auth, tenant policy, Prisma data authority, LINE delivery |
| apps/ai-service | Express local QA planner/retrieval/Ollama client |
| packages/shared | TypeScript domain + strict runtime contracts + opt-in trace |
| packages/config | shared configuration |
| apps/api/prisma | schema + migrations + seed (????????? audit) |
| scripts | deployment / QA / tracing tools |
| docs | architecture/validation; ???????? context ????????? code |
| backups / build / .tmp | local artifacts ?????????? current source evidence |

## Runtime observed

Host Node v22.14.0; pnpm.cmd 9.12.0 (PowerShell pnpm.ps1 ??? execution policy ???); API container Node v22.23.5 ??? @prisma/client 5.22.0. Source packageManager pnpm@9.12.0. PostgreSQL 16.15; DB chatto_local/public, role chatto_api_runtime ?? rolsuper/rolbypassrls/rolcreatedb/rolcreaterole=false ????? 6 idle connections ??? role ????? snapshot.

Running stack: chatto-local-ai-web-1 (127.0.0.1:3000), api-1 (127.0.0.1:4000), webhook-gateway-1 (127.0.0.1:4001), postgres-1 (internal 5432), ai-service-1 (internal 5000 ??? compose), ollama-1 (internal 11434), prisma-studio (127.0.0.1:5555). ?? trace-check ??? trace-postgres ??? ??????????????????? production audit.

API image sha256:72159005d818d8f8ab44f95ca4a9618f61160ffec709451987a76e6d4a19ec6b; AI image sha256:68b520d13c1e336c871febc49d8d11c846424086a313c2c4c7d174ad4fb14fbb. API/AI start 2026-12-03T13:07:03Z. API command node scripts/docker-local-env.cjs api; ???? deployed startup script ????????? DATABASE_URL ???? role chatto_api_runtime, host postgres, database chatto_local ??????????/???? password. Docker exec process ????????? env ??? startup JS ?????? parent ??????? process.env.DATABASE_URL ??? exec ????????????.

Ollama GET /api/tags ?? qwen3.5:9b Q4_K_M 9.0B ???? 6550825550 bytes ??? bge-m3:latest F16 embedding_length=1024 ???? 1157672605 bytes. Tags ?????? installed model ???????????? historical execution ??? model ?????????.

GET API /health 200, web / 200, /api/docs-json 200 (164 operations). ???????? restart/build/pull/init. Compose ?? secrets-init ??? db-init ?????????????? ?????????????? docker compose up. Source: [docker-compose.yml:1](../../docker-compose.yml#L1), [docker-compose.manual.yml:1](../../docker-compose.manual.yml#L1), [scripts/docker-local-env.cjs:1](../../scripts/docker-local-env.cjs#L1).

## Backend module inventory

??? 40 .module.ts files (??? infrastructure/nested), 21 ??? placeholder factory. ???????????????????? business capabilities ???? imports ????????? AppModule.

| Module file | Kind |
| --- | --- |
| [apps/api/src/app.module.ts:1](../../apps/api/src/app.module.ts#L1) | Explicit module |
| [apps/api/src/auth/auth.module.ts:1](../../apps/api/src/auth/auth.module.ts#L1) | Explicit module |
| [apps/api/src/health/health.module.ts:1](../../apps/api/src/health/health.module.ts#L1) | Explicit module |
| [apps/api/src/modules/ai-action-logs.module.ts:1](../../apps/api/src/modules/ai-action-logs.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/ai-integration/ai-integration.module.ts:1](../../apps/api/src/modules/ai-integration/ai-integration.module.ts#L1) | Explicit module |
| [apps/api/src/modules/ai-integration/local-ai-authority.module.ts:1](../../apps/api/src/modules/ai-integration/local-ai-authority.module.ts#L1) | Explicit module |
| [apps/api/src/modules/ai-playground/ai-playground.module.ts:1](../../apps/api/src/modules/ai-playground/ai-playground.module.ts#L1) | Explicit module |
| [apps/api/src/modules/ai-settings.module.ts:1](../../apps/api/src/modules/ai-settings.module.ts#L1) | Explicit module |
| [apps/api/src/modules/catalog-imports/catalog-imports.module.ts:1](../../apps/api/src/modules/catalog-imports/catalog-imports.module.ts#L1) | Explicit module |
| [apps/api/src/modules/channels.module.ts:1](../../apps/api/src/modules/channels.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/conversations.module.ts:1](../../apps/api/src/modules/conversations.module.ts#L1) | Explicit module |
| [apps/api/src/modules/customer-memories.module.ts:1](../../apps/api/src/modules/customer-memories.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/customers.module.ts:1](../../apps/api/src/modules/customers.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/guardrail-events.module.ts:1](../../apps/api/src/modules/guardrail-events.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/handover-assignments.module.ts:1](../../apps/api/src/modules/handover-assignments.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/handover-messages.module.ts:1](../../apps/api/src/modules/handover-messages.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/handover-tickets.module.ts:1](../../apps/api/src/modules/handover-tickets.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/internal-ai/internal-ai.module.ts:1](../../apps/api/src/modules/internal-ai/internal-ai.module.ts#L1) | Explicit module |
| [apps/api/src/modules/knowledge-base-documents.module.ts:1](../../apps/api/src/modules/knowledge-base-documents.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/line-profiles/line-profiles.module.ts:1](../../apps/api/src/modules/line-profiles/line-profiles.module.ts#L1) | Explicit module |
| [apps/api/src/modules/line-webhook-events.module.ts:1](../../apps/api/src/modules/line-webhook-events.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/line-webhooks/line-webhooks.module.ts:1](../../apps/api/src/modules/line-webhooks/line-webhooks.module.ts#L1) | Explicit module |
| [apps/api/src/modules/merchant-activation/merchant-activation.module.ts:1](../../apps/api/src/modules/merchant-activation/merchant-activation.module.ts#L1) | Explicit module |
| [apps/api/src/modules/merchant-line/merchant-line.module.ts:1](../../apps/api/src/modules/merchant-line/merchant-line.module.ts#L1) | Explicit module |
| [apps/api/src/modules/merchant-users.module.ts:1](../../apps/api/src/modules/merchant-users.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/merchants.module.ts:1](../../apps/api/src/modules/merchants.module.ts#L1) | Explicit module |
| [apps/api/src/modules/messages.module.ts:1](../../apps/api/src/modules/messages.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/onboarding/onboarding.module.ts:1](../../apps/api/src/modules/onboarding/onboarding.module.ts#L1) | Explicit module |
| [apps/api/src/modules/permissions.module.ts:1](../../apps/api/src/modules/permissions.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/platforms.module.ts:1](../../apps/api/src/modules/platforms.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/product-images.module.ts:1](../../apps/api/src/modules/product-images.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/product-variants.module.ts:1](../../apps/api/src/modules/product-variants.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/products.module.ts:1](../../apps/api/src/modules/products.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/prompt-versions.module.ts:1](../../apps/api/src/modules/prompt-versions.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/roles.module.ts:1](../../apps/api/src/modules/roles.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/store-information/store-information.module.ts:1](../../apps/api/src/modules/store-information/store-information.module.ts#L1) | Explicit module |
| [apps/api/src/modules/users.module.ts:1](../../apps/api/src/modules/users.module.ts#L1) | Scaffold factory |
| [apps/api/src/modules/vector-documents.module.ts:1](../../apps/api/src/modules/vector-documents.module.ts#L1) | Scaffold factory |
| [apps/api/src/prisma/prisma.module.ts:1](../../apps/api/src/prisma/prisma.module.ts#L1) | Explicit module |
| [apps/api/src/security/credential-encryption.module.ts:1](../../apps/api/src/security/credential-encryption.module.ts#L1) | Explicit module |
