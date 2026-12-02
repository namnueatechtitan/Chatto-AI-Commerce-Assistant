# Conversation inbox and LINE customer profiles

Implemented on `integration/local-llm-multi-tenant` above `38739a7`. This is Phase 2 inbox work, with no commerce, manual reply or handoff implementation.

## Identity and historical data

Reuse `Customer`, `Conversation`, and `Message`. The customer key remains `(channelId, externalUserId)` with a composite tenant/channel FK; a LINE user ID is never a global lookup key.

`Conversation.mainConversationId = NULL` identifies the canonical room. A partial unique index enforces one canonical room per `(merchantId, channelId, customerId)`. Historical threads point to that room through a composite FK covering all four identity columns. History and search include that room and its historical threads. Old links resolve to the canonical room.

Migration `20261202000100_conversation_inbox_profiles` groups existing identities and prefers HUMAN_ACTIVE, HANDOVER_REQUESTED, AI_ACTIVE, then resolved/closed threads. Original message IDs, text, timestamps, AI executions, decisions, and tickets remain in their original rows. Physical message reassignment would conflict with the existing immutable execution authority. The grouping becomes immutable after backfill. Existing human ownership is preserved; a new inbound message may reopen a resolved/closed canonical room but does not reopen a human/handover room. Invalid or incomplete LINE IDs keep their existing customer identities and receive no provider profile fetch.

The message insert trigger advances canonical `lastMessageAt` using `greatest`, including AI messages and late writes to historical threads. New LINE customer messages use the signed event timestamp for `createdAt`; historical timestamps are unchanged. In-flight jobs on historical aliases cannot initiate/deliver AI responses after upgrade. AI history retains its existing delivered-only outbound filter and now reads the same scoped room family.

## API and UI

| Endpoint | Behavior |
| --- | --- |
| `GET /conversations?merchantId=&channelId=&search=&cursor=&limit=` | One row per canonical LINE room; literal case-insensitive name/message search; newest activity first; default 20, maximum 50 |
| `GET /conversations/:conversationId/messages?merchantId=&cursor=&limit=` | Latest page returned in ascending chronological order; cursor loads older messages; default/maximum 50 |
| `GET /conversations/messages/latest?merchantId=` | Existing 20-customer-message contract retained for compatibility and the channel summary |

Authentication precedes input validation. Every read requires active membership and merchant/channel/customer ownership. Active Staff can read under the existing policy. Cursors bind to resource type, merchant, channel/conversation and search; they confer no authority. Responses are `private, no-store` and do not expose external LINE IDs, raw metadata, credentials, email or phone.

The old unauthenticated conversation CRUD placeholder is removed. No replacement write API is introduced. `/dashboard/conversations` redirects to the authenticated dashboard inbox and preserves the merchant selection. Existing explicit preview mode remains labelled as sample data.

`ConversationInbox` and `use-conversation-inbox` use the existing TanStack Query provider and five-second polling. Query keys include session user and merchant; history keys also include the conversation. Requests are aborted and caches removed when context changes. Logout/session expiry clears displayed messages. Search runs in the backend. Pagination is deduplicated by stable IDs. Customer messages align left, AI/merchant messages right, with timestamps and actual stored delivery state. No sent status is inferred when absent. Manual reply and handoff controls stay disabled.

## Profile module

`LineProfilesModule` owns the bounded background `LineCustomerProfileService`, shared by webhook ingestion and authenticated inbox reads. It uses the existing credential cipher and provider adapter, not LINE Login credentials. Profile calls use the originating channel's bearer with fixed-host `GET https://api.line.me/v2/bot/profile/{userId}`. Provider redirects are disabled, response size is limited to 16 KiB, timeout is two seconds, user identity must match, and optional pictures must use HTTPS without URL credentials.

Successful profiles cache for 24 hours in the existing name/picture columns. New `profileUpdatedAt`, `profileRefreshAfter`, and `profileRefreshFailures` fields implement refresh state. Three workers, a 100-entry pending queue, in-process deduplication, and an atomic two-minute DB lease bound work across processes. A dropped queue item or process crash retries on a later authenticated read/inbound event after the deadline. There is no persistent new queue infrastructure.

Failures preserve the previous profile. Retry minimum: timeout/transport/invalid body one minute, 429 fifteen minutes, 401 one hour, 403/404 twenty-four hours, with exponential backoff capped at twenty-four hours. Failure count caps at ten. No immediate retry loop runs. A credential revision change prevents an old fetch from persisting. Missing pictures and failed image loads use the default avatar. No provider error bodies or credentials are logged.

The provisioning SQL grants UPDATE only on profile cache/name/picture columns and `updated_at` for customers. Customer tenant, external identity and block state writes remain unavailable to the runtime role. No dependency version or environment variable was added. `.tmp` runtime artifacts are excluded from Docker image context.

Official provider reference: [LINE Get profile](https://developers.line.biz/en/reference/messaging-api/#get-profile).

## Validation and rollout

- API regression selection: 85 tests, covering OAuth fixtures, authorization, settings, activation, LINE HMAC/delivery, local AI policy, catalog and profile failures.
- Frontend existing model/API/LINE adapter selection: 14 tests.
- Existing AI local QA / P1 boundary selection: 15 tests, covering tenant-bound SQL/RAG/hybrid, evidence, MCP authentication and disabled-runtime behavior. The test-only P1 loopback agent now captures `net.createConnection` before its outbound-denial patch, matching newer Node 22 agent behavior; the original exact-host/port socket guard and zero-outbound assertions remain intact. No production AI service code changed.
- `inbox-db.test.cjs`: fresh and upgrade migrations plus repeat deploy; historical duplicate grouping with an immutable AI execution; ten concurrent messages; idempotency; out-of-order activity; tenant/channel separation; keyset pagination; scoped search; Staff access; runtime role column permissions; profile TTL/backoff; profile outage independent of AI delivery. All use a dedicated disposable PostgreSQL server and synthetic provider responses.
- `conversation-inbox-ui.cjs`: production Next plus synthetic Nest fixture in an isolated Chrome profile. Grouping, 60-message pagination, new-message polling, profile-image fallback, delivery labels, search, refresh, merchant switching, mobile navigation/overflow, session-expiry clearing and unhandled exceptions.

Run `pnpm --filter @chatto/api test:inbox` for the focused offline suite. The DB suite requires the explicitly named `chatto-inbox-db-test` disposable PostgreSQL host, `/run/chatto-admin/postgres-password`, and `CHATTO_INBOX_TEST_CONFIRMED=1`. It never reads application `.env`/`DATABASE_URL`. Browser tests require `inbox-ui-fixture.cjs`, the isolated `.next-inbox` build/server at port 3003, and synthetic fixture metadata. Test fixture/control endpoints are excluded from production Docker images.

Before local rollout, stop ingress/API briefly, create a custom-format database backup, restore it on the disposable PostgreSQL server, migrate that copy and compare original message/execution fingerprints. Only then apply `migrate deploy` plus the reviewed runtime grants through `db-init`; never reset the database. Keep the backup in ignored private runtime storage. Schema changes are additive; no automatic destructive down-migration is supplied. Rolling back application images requires retaining the additive schema and its canonical grouping constraints.

Real LINE delivery, provider consent and a new full customer-to-LINE-reply round trip require separate runtime evidence. Synthetic provider tests and a successful model health probe do not establish those outcomes. Existing handover conversations may correctly continue suppressing AI; no handover state is reset by this change.

## Local runtime verification — 2026-12-02, Asia/Bangkok

- Built API and web images successfully; postgres/API/web/AI service healthy, Ollama and webhook gateway running.
- Created `.tmp/runtime/chatto-before-inbox-20261202.dump` before live migration. Restored that actual backup on the disposable server, migrated it, then compared customer, conversation identity/status, message and execution fingerprints. All matched. Live migration and reviewed grants also passed the same comparison before requests reopened: one customer, one room, eight messages, two executions preserved. Temporary runtime files are ignored by Git and excluded from Docker.
- Real official LINE profile fetch returned HTTP 200, with nonempty name and picture URL, zero refresh failures and `profileUpdatedAt=2026-12-01T23:18:09.077Z`. No name, photo URL, raw LINE user ID or token is included in this report.
- Official LINE webhook test through the registered public tunnel returned HTTP 200, `success=true`, endpoint status 200, webhook active. This is an empty-event reachability/signature test, not an actual customer reply.
- User-confirmed real message at **06:19:12.075** persisted as `f57bb85c-422d-4a78-9b5a-1a9a9b7bb91b` in existing canonical room `1bd22db3-50ac-40f6-8d21-da07677515c2`. Room count stayed one; history increased from eight to nine; preview matched the newest stored message. Webhook phase `human_or_blocked` is consistent with the unchanged `HANDOVER_REQUESTED` state. No artificial inbound/outbound was inserted into the live conversation.
- Anonymous list/history requests through the deployed web proxy returned 401. Google OAuth start returned 302 to Google, expected localhost callback and S256 PKCE; a new real Google account-selection/callback round trip after this rollout was not exercised.
- Initial direct Qwen probe reached its 30-second deadline while Ollama was still loading tensors; logs show client cancellation, not a completed inference error. Ran the existing `ollama-init` warmup. The deployed production `OllamaClient.generateJson` and `embed` then passed together in 1,819 ms: Qwen structured JSON, finite BGE-M3 1,024-dimensional embedding, both models reporting 100% GPU offload. No LLM/embedding provider or model configuration changed. Idle unloading/cold-start latency remains an existing operational risk; configured keep-alive is 30 minutes for chat and 15 minutes for embeddings.
- Offline API regression: 85 passed. Existing frontend selection/API/LINE adapter tests: 14 passed. Disposable DB acceptance: eight groups passed (Node reports nine including the parent). Browser acceptance: six groups passed against production Next and synthetic Nest fixtures, including mobile and session expiry.
- AI local QA/P1 boundary: 15 passed after the test-only Node 22 loopback-agent compatibility fix. SQL/RAG/hybrid and evidence assertions used synthetic scoped provider/backend fixtures; they are not a live knowledge retrieval round trip for this merchant.

Implementation and the real inbound/profile paths are verified. A fresh real AI_ACTIVE customer-to-provider-reply round trip remains **Runtime Unverified**, because the tested real room belongs to the existing human-handover flow. Human handoff/manual reply implementation remains outside this change.
