# Chatto Platform

Chatto is a Phase 2 multi-merchant assistant. Merchants sign in with Google or LINE, set up their shops, manage FAQ and catalog information, and connect separate LINE Official Accounts. The NestJS backend uses existing merchant and channel records to scope each LINE reply. The local AI service uses Ollama with Qwen3.5 9B and BGE-M3 for merchant FAQ and catalog answers.

The runtime is opt-in. Public MCP operations, general-knowledge generation, and payment, order, subscription, and inventory operations are outside this integration.

## Local setup

1. Install Node.js 22, pnpm 9.12.0, and Docker Compose. Install Ollama on the host if you plan to enable AI. Production Compose requires two distinct 32-byte service tokens and a restricted PostgreSQL login for the API.
2. Fill a private copy of [runtime.env.example](docs/deployment/runtime.env.example) named `deployment.private.env`. Set the admin and restricted API database URLs for the same database. In Compose those URLs use the `postgres` host. Keep existing encryption keys when using previously configured LINE credentials.
3. Prepare a local database with the checked-in Prisma migrations and [API runtime grants](apps/api/prisma/provisioning/api-runtime-grants.sql). Use the maintenance login for schema changes and the restricted login for application traffic. For an existing database, follow the [backup and role provisioning record](docs/deployment/local-database-preparation.md) and rehearse the migration on a restored copy.

   ```sh
   docker compose --env-file deployment.private.env up -d postgres
   docker compose --env-file deployment.private.env --profile maintenance run --build --rm db-init
   ```

   Apply the runtime grants as the maintenance login after migrations and before starting the API. The [database notes](docs/database/phase-2-schema.md) record the role and privilege requirements.
4. Start the services. The website is at `http://localhost:3000`.

   ```sh
   docker compose --env-file deployment.private.env up -d --build api ai-service web
   ```

For development without Compose, point the host environment at a migrated PostgreSQL instance and export the AI settings from [.env.example](.env.example) into the launch shell. Run the following commands from the repository root.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm prisma:generate
pnpm --filter @chatto/shared build
pnpm --filter @chatto/config build
pnpm dev
```

On Windows, `pnpm.cmd` can be used in place of `pnpm`. A normal Next.js build downloads the configured Google Fonts.

## Enable local AI

Start the host Ollama daemon and install both model tags.

```sh
ollama pull qwen3.5:9b
ollama pull bge-m3
```

Set `AI_RUNTIME_ENABLED=true` with both providers set to `ollama`, then restart the API and AI service. Host development defaults to `http://127.0.0.1:11434`. Compose connects to the host through `http://host.docker.internal:11434`. Keep Ollama reachable only from the local AI service.

The AI service's `GET /health` reports process liveness. Its authenticated `GET /readiness` checks that Ollama lists both model tags. Use the private `AI_SERVICE_TOKEN` as the bearer token. A successful probe does not measure inference latency. [Local AI architecture](docs/architecture/mcp-phase-2.md)

Warm both models with synthetic local input before enabling customer replies. The first Qwen load on the test machine took about 57 seconds, longer than the LINE work budget. The runtime keeps Qwen loaded for 30 minutes and BGE-M3 loaded for 15 minutes after use. Keep Ollama's port private. [Ollama model API](https://docs.ollama.com/api)

## Sign in, set up a shop, and test LINE

1. Configure at least one OAuth provider with its exact Web callback URL. Open `/login` and choose that provider. The first successful sign-in creates a Chatto account. Returning users sign in through the same button, and accounts with multiple shops choose a shop after sign-in. [Google OAuth](docs/integrations/google-oauth.md) · [LINE Login](docs/integrations/line-login.md)
2. Complete store onboarding for each merchant. Add a distinct active FAQ to each shop so the first isolation check is easy to verify. The catalog import creates new products as DRAFT. Local QA uses active products and variants, plus active FAQ entries allowed by the merchant's policy. Use existing active catalog data or a disposable fixture for SQL price checks.
3. Connect each merchant's own **Messaging API** channel in LINE onboarding. These credentials are separate from the LINE Login OAuth credentials. With `LINE_CREDENTIAL_VERIFICATION_ENABLED=true`, verify the owner-entered credentials, then register the per-shop webhook URL from the UI. The HTTPS prefix in `LINE_PUBLIC_WEBHOOK_URL` must end in `/webhooks/line`. Expose only the channel webhook route to LINE. [LINE setup and verification](docs/deployment/phase-cd-runbook.md)
4. For a test OA that has verified its webhook, set `LINE_REPLY_ENABLED=true` and enable AI from that merchant's activation page. Send a question to each test OA and check that each reply cites content from its own shop. Dashboard conversations use the same merchant membership checks as the rest of the website. Use **ร้านค้าของฉัน** in the dashboard profile menu to manage additional shops.

## Verification

Run these after installing dependencies, generating Prisma Client, and building the shared, API, and AI service packages.

```sh
pnpm --filter @chatto/shared test:contracts
pnpm --filter @chatto/ai-service test
pnpm --filter @chatto/api test:auth
pnpm --filter @chatto/api test:security
pnpm --filter @chatto/api test:activation
pnpm --filter @chatto/api test:phase-cd
pnpm --filter @chatto/web typecheck
pnpm --filter @chatto/api test:local-line
```

`test:auth` stubs Google and LINE provider exchanges. For the real PostgreSQL variant, set `CHATTO_OAUTH_TEST_DATABASE_URL` to a migrated disposable loopback database named `chatto_oauth_test_*`. `test:local-line` uses disposable PostgreSQL and requires `CHATTO_LOCAL_QA_ADMIN_DATABASE_URL` and `CHATTO_LOCAL_QA_DATABASE_URL` for its maintenance and API roles. Keep these pointed at the test database.

Merchant sign-in and onboarding were checked with two synthetic owners and three stores against disposable PostgreSQL. The normal Next.js production build and the headless onboarding check passed. The signed LINE suite uses actual Qwen and BGE-M3 inference and restricted database access. It checks overlapping requests, SQL prices, FAQ retrieval, combined answers, price and FAQ edits, duplicate events, and handover. Login exchanges and outbound LINE delivery use test providers.

## Earlier rebuild work

The rebuild started from the multi-tenant application at `d936580`. Kiw's MCP confidence and guardrail branch at `604ffb6` is the source for the local QA, retrieval, and text-to-SQL work. The P1 records describe the earlier unavailable AI boundary, with 85 passing checks. The P2 records cover the additive execution and knowledge-revision schema, fresh migrations, upgrades, and backup/restore. [P1 validation record](https://github.com/namnueatechtitan/Chatto-AI-Commerce-Assistant/blob/ea393fc1f72ee939b2b55679131970e166836d00/README.md) · [P2 database record](docs/database/phase-2-schema.md) · [Rebuild study](docs/rebuild-study/06_IMPLEMENTATION_ROADMAP.md)

The historical AI suites for Gemini behavior, deadlines, fallback, policy, and legacy MCP authentication remain in `apps/ai-service/scripts` for reference. The package test command runs the local QA and strict ingress suites.
