# P1 local AI boundary

The rebuild currently implements P1 contracts and unavailable ingress. The Backend remains the sole tenant/data/authorization/decision/send authority. P1 has no QA engine, model transport, execution persistence, resource admission or operational MCP SDK endpoint.

## Current flow

    private service request
      -> existing P service token and production distinct-token policy
      -> exact Origin allowlist if present
      -> bounded JSON parser (5MiB)
      -> shared strict chatto.local.v1 merchant/general union
      -> required private header formats and body equality
      -> validated DEPENDENCY_UNAVAILABLE503

/mcp/chat, /ai/chat and /mock-reply share this validator. Missing/unsupported schema fails400; unknown nested security fields are rejected. No inline downgrade, generated reply, confidence, source receipt or successful handover is manufactured. Metadata/tool/resource/debug/MCP routes authenticate and remain unavailable. /health is process liveness only with ready=false. Private readiness remains unavailable.

The API producer is still legacy and intentionally cannot submit accepted v1 work until P3/P7. Its compile-compatible interfaces are explicitly Legacy*; strict request/response types derive from @chatto/shared/ai-contract. No security fields are made optional to accommodate old producers.

## Model and configuration boundary

Generation and embedding facades never instantiate a transport. Every execution method throws AiExecutionUnavailableError, even with Ollama configured. Configuration accepts disabled/ollama only, rejects active obsolete cloud settings and rejects arbitrary model URLs. Allowed local URL hosts are loopback, host.docker.internal and ollama, on HTTP11434 with no credentials/path/query/fragment.

Future selected model identities remain qwen3.5:9b and bge-m3/1024. P1 does not probe them, download weights, re-embed data or claim readiness. Only pure M normalizeVector is reused; BGE cache/inflight/batch3 and the full retrieval/QA pipeline integrate in P5. P0 Compose profile/exit/LINE guards remain intact.

## Strict contracts

The [P1 wire amendment](../api-contract/phase-2-draft.md) defines exact shapes/bounds/nullability, new decisions, cross-field invariants and compatibility.

- CB01: closed semantic operations, descriptors, UTF8 question spans, entity states, required facts, requested scope and Backend-issued plan binding. Query/receipt/result digests and references must agree. No model descriptor grants access.
- CB02: independent authorization/decision/resource/delivery state; fenced runtime owner/epoch; bounded operation registration, uncertain/terminal observations and proof references; per-kind concurrency and shared-build ownership. Caller zero counts/HTTP completion never authorize release. Durable ledger and CAS checks remain P3.
- CB03: merchant_qa/general_knowledge strict union. General model projection contains only question and finite language/tone/length/emoji preferences. No merchant context/history/rules/names/IDs/credentials/permissions enter that projection. General has only checkpoint/general.generate permission, empty merchant claims/sources and acceptance-gate confidence.

Runtime schemas are the single implementation authority; wrappers re-export them. Shared ESM and CommonJS/declarations are built explicitly. No app-to-app dist import or SDK/model/Prisma dependency enters shared or Web.

## Preserved protocol, pending integration

Pinned M source 604ffb6035f84efd9e74d935d5fab5b7f639c054 retains all original capabilities:

- chatto.classify_intent
- chatto.build_context
- chatto.retrieve_knowledge
- chatto.load_customer_memory
- chatto.evaluate_guardrails
- chatto.draft_mock_reply
- chatto.evaluate_reply
- chatto.create_embedding
- chatto.calculate_confidence
- chatto.validate_output

Static resources: chatto://ai/guardrails/default and chatto://handover/policy/default.
Templates: chatto://merchants/{merchant_id}, chatto://merchants/{merchant_id}/knowledge-base and chatto://merchants/{merchant_id}/vector-documents.

These are preserved source capabilities, not claimed operational P1 endpoints. P6 must integrate the official SDK through the Backend session/member gateway, consumer inventory and approved principal mechanism. Deterministic mock/confidence tools stay distinct from the future primary Backend QA acceptance gate.

M chunk1200/overlap160, Thai ICU, dense cosine, BM25(1.2,.75), RRF60, existing hybrid/rerank and RAM index remain unchanged in pinned source. P utility modules and original mixed tests/gold are unchanged; no database vectors are deleted.

## Verification limits

New persistent contract tests check all76 documented schema shapes, cross-field/security negatives, Unicode digests and import/declaration modes. The isolated boundary test intercepts transports and observes zero outbound generation/embedding attempts on its declared paths. This is separate from actual deployment egress, tenant authorization, semantic safety, terminal proof and model readiness, which remain pending. See README for actual final commands/results and deferred tests.
