# Local AI architecture

Chatto runs merchant QA from the verified, channel-specific LINE webhook. Next.js and LINE use their existing entry points. NestJS owns tenant resolution, data access, AI activation, and LINE delivery. The AI service owns model inference and evidence selection. Ollama stays on the local network.

## Request and reply flow

1. `POST /webhooks/line/:channelId` verifies the exact request bytes with the configured merchant channel's secret and checks the destination and credential revision. The API deduplicates incoming events and stores supported customer text in the channel's merchant conversation.
2. For an eligible merchant with active AI, the backend creates an `AiExecution` from the stored message and activation epoch. It sends the strict `chatto.local.v1` request to the private AI route `POST /local/chat`. The signed webhook and database relationships provide the tenant identity.
3. The AI service validates the private wire request and execution binding. It calls the backend's `/internal/ai/local` authorization, knowledge version, snapshot, and query routes with an internal token and the execution capability. The backend checks the scope and live merchant policy for the data operations. [Internal endpoint details](../../apps/api/src/modules/internal-ai/README.md)
4. Qwen plans a catalog or FAQ query, a retrieval search, a combined request, or a clarification. Tenant-scoped SQL and retrieval results become evidence. Qwen selects source passages and the service checks that each quote exists in its source. Unsupported or unsafe answers defer to clarification or handover.
5. The AI service sends a typed `chatto.local.qa.v1` response to the backend. Before reserving and sending a reply, the API checks the matching execution, current merchant scope, activation, credential revision, and knowledge version. The backend records delivery outcomes and uses the selected channel's credentials.

The local generation bound, execution deadlines, private service tokens, and merchant-scoped operations apply even when several merchants ask the same question concurrently. External MCP tool/resource operations remain dormant. See the [wire contract](../api-contract/phase-2-draft.md) for the original P1 design and shared schema foundations.

## Retrieval and SQL

- The backend builds a versioned merchant knowledge snapshot from policy-allowed active FAQ and catalog records. The AI service chunks prose, ranks it with Thai-aware BM25 and BGE-M3 dense similarity, and combines rankings with reciprocal rank fusion. Its bounded RAM caches are keyed by merchant and knowledge identity. Lexical results can still be used when embedding work is unavailable within budget.
- Model-generated SQL passes through the backend parser and a restricted `SELECT` compiler. PostgreSQL receives only the compiler's allowlisted projections and bound values, in a read-only transaction with limits and a statement timeout. The authorized merchant comes from the backend execution. Catalog prices use permitted structured price/currency fields; inventory quantities are excluded.
- Replies use verified passages from the selected evidence. Confidence is a binary acceptance gate. When facts are missing, stale, disallowed, or ambiguous, the pipeline seeks clarification or hands over under the merchant policy.

## Runtime control

`AI_RUNTIME_ENABLED` defaults to false. Enabling it requires both providers set to Ollama, the exact model names `qwen3.5:9b` and `bge-m3`, and 1,024-dimensional embeddings. The AI process validates the origin, local endpoint, and service authentication settings at startup. `GET /health` reports liveness, while authenticated `GET /readiness` checks the model tags. Live LINE credential verification and reply delivery have separate flags, and the owner activates AI per merchant. [Setup and configuration](../../README.md)

## Historical checks

The prior P1 branch validated strict request handling with the AI unavailable. The P2 branch added execution and revision storage while keeping the runtime disabled. Their recorded tests document those earlier snapshots. [P1 record](https://github.com/namnueatechtitan/Chatto-AI-Commerce-Assistant/blob/ea393fc1f72ee939b2b55679131970e166836d00/README.md) · [P2 database record](../database/phase-2-schema.md)
