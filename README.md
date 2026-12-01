# Chatto Platform

Chatto is a Phase 2 multi-merchant assistant. Merchants sign in with Google or LINE, set up their shops, manage FAQ and catalog information, and connect separate LINE Official Accounts. The NestJS backend uses existing merchant and channel records to scope each LINE reply. The local AI service uses Ollama with Qwen3.5 9B and BGE-M3 for merchant FAQ and catalog answers.

Local AI starts automatically with the local Docker stack. Live LINE replies require separate configuration and activation for each merchant.

## Start locally with Docker

With Docker Desktop running, open a terminal in the repository root and run the following command.

```sh
docker compose up --build -d
```

This creates persistent local secrets and an isolated `chatto_local` database, applies the checked-in Prisma migrations, and provisions the restricted API role. It also starts Ollama on the Docker network, downloads Qwen3.5 9B and BGE-M3 when missing, and warms both models. The first run can take longer while Docker builds images and downloads models. Later runs reuse the volumes. [Local Compose configuration](docker-compose.yml)

Open the website at `http://localhost:3000`. The API listens on loopback port `4000`, and the LINE webhook gateway listens on loopback port `4001`. PostgreSQL and Ollama use the Compose network. `docker compose ps -a` shows the running services and completed setup jobs. `docker compose logs db-init ollama-init` shows database and model startup progress. Set `AI_RUNTIME_ENABLED=false` in `.env` to start the site without downloading or warming the models.

If another local project uses one of those ports, set `CHATTO_WEB_PORT`, `CHATTO_API_PORT`, or `CHATTO_WEBHOOK_PORT` in `.env`. Use the selected web port in the OAuth callback URLs.

On a machine with NVIDIA GPU support in Docker, use the GPU override to run Ollama on the GPU.

```sh
docker compose -f docker-compose.yml -f docker-compose.gpu.yml up --build -d
```

Use `docker compose down` to stop the local stack and `docker compose up -d` to start it again. Reuse the GPU file flags on later starts if you use that option. The normal stop command preserves the database, secrets, and model cache. The local project uses separate PostgreSQL volumes from the manual deployment.

## Sign in, set up a shop, and test LINE

1. Put the account-specific settings for at least one OAuth provider in a private root `.env` file. For Google, set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback`. For LINE Login, use `LINE_LOGIN_CHANNEL_ID`, `LINE_LOGIN_CHANNEL_SECRET`, and `LINE_LOGIN_REDIRECT_URI=http://localhost:3000/api/auth/line/callback`. Register the matching callback with the provider. Run `docker compose up -d` to apply the settings, then open `/login`. The first successful sign-in creates a Chatto account. [Google OAuth](docs/integrations/google-oauth.md) · [LINE Login](docs/integrations/line-login.md)
2. Complete onboarding and add a different active FAQ to each shop. Local QA uses those FAQs and active catalog records. New catalog imports start as drafts. Use **ร้านค้าของฉัน** in the dashboard profile menu to manage additional shops.
3. Set up an HTTPS tunnel to the local webhook gateway at `http://127.0.0.1:4001`. Set `LINE_PUBLIC_WEBHOOK_URL` to the public HTTPS prefix ending in `/webhooks/line` and set `LINE_CREDENTIAL_VERIFICATION_ENABLED=true` in `.env`. Run `docker compose up -d`, then save each shop’s own **Messaging API** credentials during onboarding and register the shop-specific URL shown there in the LINE Developers Console. These credentials are separate from LINE Login. [LINE setup and verification](docs/deployment/phase-cd-runbook.md)
4. Once the test account’s webhook verifies, set `LINE_REPLY_ENABLED=true` in `.env`, run `docker compose up -d`, and activate AI for that shop. Ask both test accounts the same question to verify that each replies with its own FAQ or catalog data.

## Manual deployment with an existing database

Use `docker-compose.manual.yml` with a private `deployment.private.env` copied from the runtime template. Set the maintenance and restricted API database URLs for the same database, the two distinct service tokens, and the existing LINE encryption keys if the database contains encrypted LINE credentials. When reusing an existing Compose PostgreSQL volume, add `--project-name` with the original project name to each command below. Back up the existing database and rehearse the migration on a restored copy first. [Manual environment template](docs/deployment/runtime.env.example) · [Backup and role provisioning](docs/deployment/local-database-preparation.md)

With PostgreSQL available, run the maintenance job, apply the API runtime grants as the maintenance login, and then start the manual stack. [API runtime grants](apps/api/prisma/provisioning/api-runtime-grants.sql)

```sh
docker compose -f docker-compose.manual.yml --env-file deployment.private.env --profile maintenance run --build --rm db-init
docker compose -f docker-compose.manual.yml --env-file deployment.private.env up -d --build api ai-service web
```

The manual stack connects to host Ollama through `http://host.docker.internal:11434`. Pull `qwen3.5:9b` and `bge-m3`, warm both models with synthetic input, then set `AI_RUNTIME_ENABLED=true` with both providers set to `ollama`. The first Qwen load took about 57 seconds on the test machine, longer than the LINE work budget. Authenticated `GET /readiness` checks model tags, and `GET /health` reports process liveness. [Local AI architecture](docs/architecture/mcp-phase-2.md)

## Develop without Docker Compose

Use Node.js 22 and pnpm 9.12.0. Point the host environment at a migrated PostgreSQL instance and export the relevant settings from `.env.example`. Then run the following commands from the repository root. On Windows, `pnpm.cmd` also works. [Host development settings](.env.example)

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm prisma:generate
pnpm --filter @chatto/shared build
pnpm --filter @chatto/config build
pnpm dev
```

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

The local Docker startup passed from a fresh database with all 14 migrations and a restricted API login. A Compose stop and start preserved the migration history and generated credentials. The website, API, private AI readiness, and webhook gateway were checked after startup. Both models warmed successfully on CPU and NVIDIA GPU.

## Earlier rebuild work

The rebuild started from the multi-tenant application at `d936580`. Kiw's MCP confidence and guardrail branch at `604ffb6` is the source for the local QA, retrieval, and text-to-SQL work. The P1 records describe the earlier unavailable AI boundary, with 85 passing checks. The P2 records cover the additive execution and knowledge-revision schema, fresh migrations, upgrades, and backup/restore. [P1 validation record](https://github.com/namnueatechtitan/Chatto-AI-Commerce-Assistant/blob/ea393fc1f72ee939b2b55679131970e166836d00/README.md) · [P2 database record](docs/database/phase-2-schema.md) · [Rebuild study](docs/rebuild-study/06_IMPLEMENTATION_ROADMAP.md)

The historical AI suites for Gemini behavior, deadlines, fallback, policy, and legacy MCP authentication remain in `apps/ai-service/scripts` for reference. The package test command runs the local QA and strict ingress suites.
