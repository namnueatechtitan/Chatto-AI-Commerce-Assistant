# AI Settings and isolated AI Playground

Implemented 2026-12-03. Phase 2 extension to the existing local AI pipeline. This adds no commerce implementation or cloud AI provider.

## Entry points and saved configuration

`/dashboard/settings` renders `components/ai-settings/ai-settings-page.tsx` inside the existing dashboard shell. Four independently saved sections edit personality, supported capabilities, merchant rules and FAQs. `/dashboard/faq` remains a route and redirects to the FAQ section. Existing activation controls remain available.

The existing `MerchantAiSettingsService` and policy resolver remain the settings authority. Reads include `policyRevision`, `configured` and `canEdit`; clients must strip response metadata from mutation payloads. A store without an AI settings row reads the Chatto defaults without creating a row; explicitly saving defaults creates the configuration. Existing saved assistant names are retained. Sensitive AI configuration and Playground access retain the current Owner-only `ai.configure` policy.

Policy writes optionally compare `policyRevision` under the existing transaction lock. FAQ writes compare `knowledgeRevision`, use the existing `StoreInformationService.saveFaqs` writer, archive removed FAQs and advance the merchant information revision so stale onboarding drafts cannot overwrite new FAQs. They do not rewrite contact, business or schedule fields. Existing knowledge revision triggers invalidate retrieval snapshots.

Authenticated, tenant-scoped API extensions:

| Endpoint under `/merchants/:merchantId` | Responsibility |
| --- | --- |
| `GET/PATCH ai-settings` | Existing settings read/write plus revision metadata |
| `GET/PATCH ai-settings/faqs` | Existing published FAQ knowledge with revision checking |
| `GET ai-settings/support` | Actual data/service availability for capability controls |
| `GET ai-playground/readiness` | Local AI availability without requiring LINE reply activation |
| `POST ai-playground/sessions` | Create a bounded test-only session |
| `GET ai-playground/sessions/:sessionId` | Read the current actor's test history |
| `POST ai-playground/sessions/:sessionId/messages` | Execute against saved configuration only |
| `POST ai-playground/sessions/:sessionId/reset` | Reset/revoke only this test session |

Mutations require the existing authenticated cookie and allowed web Origin. Raw field guards reject unsupported fields before global validation can strip them. The browser cannot submit tenant/actor IDs, draft policy, tool permissions or production conversation identity as request-body authority.

## Execution flow and isolation

1. The API validates active merchant membership, current Owner permission, the real authenticated session and ownership of the Playground session. Binding includes merchant, user, membership and auth-session IDs.
2. A transaction locks the test session, checks quotas/idempotency, loads current saved policy, and issues an `AiExecution` with explicit purpose `ai_playground`. The session records the pending request/question/execution atomically.
3. The separate strict `PlaygroundChatRequestSchema` carries test-session identity. It cannot masquerade as a LINE request. The API calls the existing AI service at `/local/playground` using the existing service token and bounded deadline.
4. The same `QaEngine`, planner, Ollama Qwen, BGE-M3 retrieval and authenticated read-only backend callbacks are used. Backend authorization revalidates execution purpose, owner/fence/deadline, current actor/session/policy and the pending test question. Knowledge/query operations retain the existing evidence and version checks.
5. The final acceptance transaction rechecks authority and policy/knowledge versions before storing the test turn. Retry uses the same request UUID for idempotency; a different question with the same UUID is rejected.
6. Reset, logout, expiry or disconnect revoke pending test authority. Late results cannot enter another session or the visible timeline. The UI ignores stale responses after a store/session change.

Playground creates only `ai_playground_sessions` and purpose-scoped `ai_executions`. Production customer, conversation, message, issue, memory, order, inventory and payment writers are not called. Handover is displayed as a test result; it creates no ticket and sends no LINE reply. Execution channel/customer/conversation/inbound/activation/credential fields are null and `delivery_state` is `not_applicable`. Production reservation and delivery queries explicitly select `chat_line`.

Read-only callback allowlists and existing database SQL protections remain enforced on the server. Valid transport types do not grant knowledge or tool authority. Unsupported stock, price and long-term interest-memory services remain unavailable. Published promotions can only be answered from saved FAQ evidence; no promotion-management feature is introduced. Existing short-term conversation history semantics are unchanged and independent of the unavailable long-term memory toggle.

## Budgets and resource behavior

| Limit | Value |
| --- | --- |
| Test-session TTL | 1 hour |
| Session creation | 20/hour/user |
| Test execution | 12/minute/user |
| Stored test history | 40 messages / 20 turns |
| Input | 2,500 characters, nonblank, no unsupported control characters |
| Global concurrent Playground execution | 1 live test; fail busy instead of queueing |
| Playground API/AI service budget | 45 seconds |
| Browser request timeout | 50 seconds |

The existing LINE execution budget remains 30 seconds. The same AI admission controller is reused; production keeps its existing queue behavior and Playground cannot queue ahead of production. Tests do not create another Ollama server, change GPU allocation or replace models. A cold model load can still time out; the UI offers a retry and reports busy/unavailable states without fabricating an answer.

## Personality and evidence

Saved merchant preferences and rules are consumed by the existing planner/selector as lower-priority policy, never as evidence or tool authority. `qa/personality.ts` adds bounded identity/tone/pronoun/emoji/length presentation around verified fact quotes. Exact evidence is verified before and after presentation; preference settings cannot authorize unsupported claims. Safety, clarification and handover templates retain their existing wording, so stylistic preferences do not override those guarded responses.

## Database and logout compatibility

Migration `20261203000200_ai_playground` is additive: it introduces a test-session table with composite merchant/member/user/auth-session and pending-execution foreign keys, status/history/pending-field checks and lookup indexes. It extends the execution scope constraint with a separate Playground branch, preserving existing LINE/MCP requirements. The existing execution ledger validator is amended only to apply its MCP-specific callback branch to MCP purposes; ledger immutability, sequence, budget and fencing checks remain active. The migration verifies the expected existing function text before replacement and fails on unexpected definitions.

API grants add scoped test-table operations and auth-session expiry updates; they grant no new production business or memory permissions. Logout expires an auth session instead of deleting an execution-referenced row, immediately revoking access while preserving audit foreign keys. Cleanup removes only expired sessions without execution or Playground references.

## Presentation and verification

`ChattoAIAvatar` reuses `/images/onboarding/hero.png`, byte-identical to the requested `apps/web/images/Onboarding Progress/hero.png` (SHA-256 `9efa5b5803d54069388500a36412a98aa85de28cecc94af12b295587e8b8f674`). Images use square containers and `object-fit: contain`. AI Settings, Playground, actual AI messages and AI summaries share this presentation. Customer, merchant and authenticated-user avatars and historical message text are preserved.

The desktop Playground is sticky with `height: calc(100dvh - 184px)`; its timeline scrolls and composer remains at the bottom. Mobile stacks the layout and supports collapse without retaining an empty tall panel. The existing sidebar/header are reused.

Test fixtures require explicitly confirmed disposable databases and are excluded from production images. Browser fixtures use a controlled model double for predictable UI failures and retries. A separate opt-in smoke test asserts actual-local-model mode and calls real Qwen/BGE-M3 through the same execution authority. Full evidence, boundaries and runtime status are in [the Thai implementation report](../validation/ai-settings-playground-progress.md). Logs/screenshots are under ignored `build/ai-settings-playground`; that folder also contains a private local database backup and must not be published as a bundle.
