# Conversation management

The [bidirectional handover update](bidirectional-handover.md) adds manual takeover from AI, explicit return with readiness gates, revision-aware controls and delivered human context, superseding the waiting-only/manual-return limitations below.

Implemented 2 December 2026 for Phase C0–C8. This supersedes the earlier dashboard's read-only human-chat limitation. It adds no commerce, payment, order, inventory or replacement AI architecture.

## Modules and identity

The existing DashboardLayout/Shell owns session authentication, active merchant, sidebar, OA identity, user identity and header. `/dashboard/conversations` is All Chat; `?tab=issues` is Customer Issues. Query parameters `merchantId`, `conversation` and optional `issue` support exact links and browser history. Dashboard uses the same inbox, permissions, composer and ticket queries.

Existing canonical rooms use merchant/channel/customer identity and `mainConversationId=null`. The prior partial unique index, signed webhook ingestion, duplicate-event/message protection, historical-thread links, customer profile cache and history remain authoritative. Read paths include linked historic threads; no records are merged/deleted. Names and avatars are never grouping keys.

- `ConversationsService`: existing inbox/history/latest reads, now including personal unread/favorite and sanitized sender/type/receipt fields.
- `ConversationManagementService`: permissions, preferences, notes, assignment, atomic takeover, resolution and human delivery.
- `LineProviderAdapter`: bounded server-side LINE transport; credentials never enter browser responses.
- `components/conversations`: page navigation, issues, room/customer details and shared composer; existing session-scoped React Query lifecycle.

## API

Paths are under `/conversations/management`; browsers use the existing same-origin `/api` proxy. Authentication uses the existing HttpOnly session cookie. Mutations require configured web origin. Inputs are validated/bounded, responses are no-store and infrastructure errors sanitized.

| Method/path | Contract |
| --- | --- |
| GET `stats?merchantId` | Whole-store canonical LINE room total and personal unread total. |
| GET `issues?merchantId&status&page&pageSize` | Actual tickets, whole-store status counts and deterministic creation-time pagination. Status all/waiting/handling/resolved; size 15/30/50. |
| GET `:id?merchantId&issueId` | Canonical room, customer, assignee, permitted members, latest 50 private notes, exact/latest ticket, cached summary and permissions. |
| POST `:id/favorite` | `{favorite:boolean}`; personal to the merchant membership. |
| POST `:id/read` | `{messageId}`; advance receipt watermark to a stored scoped message. |
| POST `:id/note` | `{content,requestId}`; append-only, <=4000 characters, UUID idempotency. |
| POST `:id/takeover` | Optional `{issueId}`; atomically claim a permitted room/case. |
| POST `:id/assign` | `{memberId}`; Owner assigns an active same-store Owner/Staff membership. |
| POST `:id/resolve` | `{issueId}`; explicit case resolution by assignee or Owner. |
| POST `:id/send` | `{content,requestId}`; <=5000 characters, UUID identity and persisted outcome. |

Existing `/conversations`, history and `/messages/latest` remain available. Search is debounced/server-scoped. Unread is a separate personal concept. Sales outcome, independent response-due classification, order search and product associations are unavailable.

## Permissions and state transitions

Reads require active merchant membership and user. Writes additionally require active Owner/Staff role and ACTIVE/TRIAL merchant. Owner alone may assign, and targets must be authorized active same-store members. `Conversation.assignedStaffId` stores the merchant **membership ID**, matching `HandoverTicket.assignedMerchantUserId`. Existing audit agent fields store user IDs.

Takeover follows existing merchant LINE advisory lock order, membership/role/user/merchant locks, channel lock and canonical-room lock. It transitions `HANDOVER_REQUESTED → HUMAN_ACTIVE`, sets HUMAN ownership/responsible membership, and changes selected OPEN/ASSIGNED tickets to IN_PROGRESS. A request without case identity claims open cases in that room. Concurrent users cannot both win. Winner retries are idempotent. The current human assignee may claim another open case in the same room. Changes persist actual SYSTEM messages and HandoverAssignment audits.

Takeover revokes pending AI authorizations and suppresses accepted reserved executions/messages; existing delivery checks remain. An old authorization cannot become usable if a later interaction reopens the room. Locks serialize against already-running provider sends; they cannot recall messages LINE has already accepted.

Resolution changes only the ticket from IN_PROGRESS to RESOLVED, leaving conversation handling and control revision unchanged. Owner or the ticket assignee with chat.manage can resolve it, including while AI handles new messages. The confirmed return-to-ai action independently permits any authorized Owner/Staff, preserves unresolved tickets and waits for new customer input. Existing ingest still reopens legacy RESOLVED/CLOSED rooms on the next customer input. See [current bidirectional control](bidirectional-handover.md).

## Human delivery

Only the current HUMAN_ACTIVE assignee may send. The customer must be unblocked and the LINE channel connected, verified and enabled for replies. The API reserves a persistent message before transport. The existing runtime lock revalidates channel revision, membership, assignee and room state immediately before provider I/O. Changed authorization suppresses delivery.

Push uses a fixed LINE HTTPS endpoint, bounded timeout, no redirects, bearer credentials and `X-Line-Retry-Key`. Repeated client submissions with the same UUID do not call LINE again. Timeout/crash/ambiguous reservation stays uncertain; no automatic resend occurs. Rejected/unknown outcomes remain visible and retain the draft. UI wording **LINE รับข้อความแล้ว** means request acceptance, not guaranteed customer receipt. A 409 is accepted only with LINE's accepted-request header; see [official retry semantics](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/).

Notes use a separate table, never enter history/LINE/AI context, and render escaped. They are shared only with authorized same-merchant members; latest 50 are shown. Favorites/read watermarks are personal to a membership. Assignment options currently show up to 100 authorized members.

## Persistence and updates

Additive migration `20261202000300_conversation_management` adds receipt timestamps/index, preferences, notes, composite tenant foreign keys, a membership scoped unique key and ticket pagination index. Existing messages receive a receipt timestamp during migration. Existing history starts unread until a member views it. No records are deleted/merged and no workflow status is reset.

`messages.received_at` defaults to database `clock_timestamp()` to detect delayed receipts without changing original message time. Runtime grants add only required preference/note/audit access; API remains a restricted non-owner login.

Existing five-second foreground polling updates rooms, previews, history, permissions, counts, assignment and tickets. Reconnect/focus refetch catches missed messages; UUIDs deduplicate rendering. Mutations invalidate matching user+merchant queries, including Dashboard. Session expiry/context changes hide outgoing data. Older history preserves scroll; new messages autoscroll only near the bottom. Visible selected rooms advance their read watermark; mini-chat does not mark unseen history read. The selected-room draft/request identity survives a transient room read error, and is discarded when that room unmounts/context changes.

Summary uses stored selected/latest `HandoverTicket.aiSummary` with unavailable/stale wording. No new summarizer contract or render-triggered LLM call was added. Existing OA/customer profiles are reused with safe fallbacks. Stored message types have readable labels; existing live ingest remains text-only. Attachment delivery, order/product associations and independent sales/response-due metrics remain unavailable.

See the [implementation and validation report](../validation/conversation-management.md).
