# P1 wire amendment — 2026-11-28

2026-12-03 additive extension: the AI Settings Playground has a separate, closed `PlaygroundChatRequestSchema` with purpose `ai_playground`; it does not relax the production LINE request schema below. Actor/session authority, endpoint details and test-only side-effect limits are documented in [AI Settings and isolated AI Playground](../architecture/ai-settings-playground.md). The implementation source of both request schemas is `packages/shared/src/ai-contract.ts`.

This amendment records NEW technical selections authorized by the P1 blocker-resolution request. They are not historical approvals in reports 01–06. Behavioral authority remains Part06 AR01–AR08, A01–A11, PD01–PD04 and G01–G11. CB01 follows AR02; CB02 follows AR01/AR06; CB03 follows AR05/AR08/PD01. Historical AI sections below are superseded; other product scope is unchanged.

P1 implements validation and unavailable boundaries only. No valid schema grants tenant authority, proves evidence, releases capacity or permits inference. Backend persistence, policy authorization, entity resolution, SQL, receipts, resource admission and ledger writers remain P2–P7 responsibilities.

## New selections, compatibility and tests

The exact JSON shape bundle will follow this section before schema implementation. Every object is closed recursively. Properties are required except those explicitly absent from required arrays. Null is accepted only where specified. No coercion, trimming, defaults or field stripping.

| Selection | Rationale and compatibility | Required tests |
|---|---|---|
| UUID lowercase canonical; SHA256 lowercase hex; revisions canonical decimal strings 0..9223372036854775807 | Stable identity and signed PostgreSQL BigInt; reject unsafe numbers/casing rather than normalize security bindings | format/overflow negatives |
| Local references ASCII 1..64; entities/candidates≤16, facts≤32, condition refs≤16; operations/subquestions≤8 retained | Finite compound coverage; new bounds reject oversize plans | duplicates, missing refs, cycles, compound coverage |
| Descriptor adds question_text≤10000; half-open UTF8 byte spans≤40000 for input and≤800000 for evidence | Verify exact offsets/digests without normalizing source; Backend still checks immutable persisted question | Thai/emoji/CRLF, invalid boundaries/digest |
| Requested scope has mode, entities, nullable top_n, currencies and completeness; optional fact entity_ref/unit | Whole-set/top-N and count/money units cannot silently change | domain/aggregate/unit/currency/route negatives |
| AuthorizedPlan carries issuer=backend plus descriptor and exact approved operation/fact sets | Structural consistency is not authorization; callbacks/results/receipts bind plan/digest/revision | SQL/descriptor/source/fact binding |
| Root purpose/response_class plus matching ai_options class; general ai_context contains only current question/language/tone/responseLength/useEmoji | Explicit union retains transport identity. backend_retrieval=true identifies Backend orchestration, grants no retrieval permission. Legacy payloads rejected | every prohibited general field, mismatch/downgrade |
| Owner runtime_id/worker_id≤64; epoch/fence UUID; CPU≤1/build≤1; provider sum≤3 | Per-kind concurrency separate from cumulative ledger; parent shared build does not consume provider slot; children do | counts, owner/parent substitution |
| Explicit ledger/proofs/observations≤256, monotonic safe-integer sequences and compacted terminal summary; shared build≤1/32 waiters/6 live children | Finite control body; compaction never forgets outstanding work | lying zero counts, partial/uncertain proof, sequence/ownership |
| Complete body, settled statement/CPU/build or sealed runtime reset proof | HTTP completion/cancel/lease/worker exit alone never proves terminal. Reset requires Backend/operator seal | proof-kind/body/recovery correlation |
| Original documents≤5000 and chunks≤5000 total; bodies≤5MiB; source text≤200000 | Preserve dual source/retrieval identity without changing M chunker. Selected receipt spans≤6 and≤2000 each | bytes/chunks/ownership/hash/spans |
| Source provenance discriminates original_span/canonical_row; source≤10/claim≤6/quote≤2000/reply≤4500 retained | Exact prose in both representations, SQL row/aggregate/filter/group/currency identity | wrong source/variant/span/condition/query |
| Canonical JSON recursively sorts object keys, preserves arrays and Unicode; SHA256 UTF8 | descriptor_digest hashes whole descriptor, sql_digest raw SQL, question_digest raw question; request_digest whole request excluding execution.request_digest | independent crypto vectors, mutation/order |
| Shared ESM dist and explicit CJS dist/runtime-cjs with type=commonjs; ./ai-contract subpath and legacy typesVersions | Preserve root Web domain exports without eager model/SDK/Prisma/Zod imports | clean import/require/type resolution |
| P1 provider disabled/ollama only, both unavailable; local URL HTTP11434 loopback/host.docker.internal/ollama only, no credentials/path/query/fragment | Configuration cannot enable unfinished generation or embedding | cloud/stale config/URL, intercepted transports |

## Required cross-field invariants

- All values finite and bounded; sets/IDs unique. Spans have start<end and UTF8 byte length=end-start. Input spans must slice question_text exactly at code-point boundaries. Question/SQL/descriptor/request digests bind the exact text/canonical object described above.
- Entity unresolved has no canonical identity/candidates; unique has one identical canonical candidate; ambiguous has no canonical identity and≥2 distinct candidates. Product identity=product_id only, variant=product_id+variant_id, knowledge=source_id only. No guessing or first-row resolution occurs in P1.
- Every subquestion/entity/fact reference resolves. Each fact appears exactly in its owning subquestion. Every listed operation is represented, factual subquestions require facts, all entities are used. Conditions reference same-subquestion conditions/exceptions with no cycles. Scope covers all entities; whole-set/top-N and completeness agree. Domain/field/evidence/operation/unit/currency and comparison≥2 entities agree. General has no merchant facts/entities/SQL. SQL/hybrid require sql_digest; other routes forbid it. Backend independently verifies semantic compound completeness and AST before disclosure.
- Planner route/SQL matches descriptor; candidate SQL digest and QueryRequest raw SQL digest match. AuthorizedPlan contains exactly descriptor operations/facts and canonical digest. Cross-envelope comparisons require trusted Backend records, never model-supplied authorization.
- Execution work≤decision≤delivery deadlines; execution owner ID, purpose, policy identity/revision agree. Merchant settings legacy fields match normalized profile and conservative policy gates. General question equals message.text, allowed_operations exactly execution.checkpoint/general.generate, evidence/history permissions false. No merchant context fields accepted or silently stripped. Merchant QA cannot upgrade after failure.
- Registration/proof/observation IDs and sequences unique and referenced correctly. Parent is shared build. Outstanding counts recomputed from uncompacted registrations without terminal observations; uncertain remains outstanding. Proof kind/operation/body/recovery agree. generation≤1, embedding≤3, sum≤3, SQL/callback/CPU/build≤1 each. Live build children belong to exactly one ownership anchor. Released requires all settled and no shared ownership. Caller zero never authorizes release; Backend must check durable ledger, fence, epoch, CAS and reset seal. State transitions/admission/recovery remain future work.
- Source enclosing execution/merchant/policy/plan/version/view bindings agree. RAG original+normalized spans match exact quote and registered receipt spans; SQL canonical identity agrees. Satisfied fact set equals claim-bound union; accepted merchant factual answers require evidence. Nonanswers have no accepted claims and score0. General/deterministic have empty claims/sources, evidence signal0, merchant_evidence_verified=false. Reply/score/level/decision/flags/source_count and guard results agree. Generation local-only, max4 merchant/max1 general/0 deterministic. Valid JSON never proves source truth or semantic completeness; Backend must verify current content and re-render later.
- Snapshot nested merchant/product/variant/source identities agree; no duplicate IDs/chunks. stock_known reflects onhand presence; available_qty null when onhand/reserved unknown, otherwise max(onhand-reserved,0). Known zero stays zero; no currency defaults. Query columns match row keys; complete cannot coexist with truncation/has_more/unknown values. Actual SQL/fact completeness remains future work.
- Private headers retain Authorization, X-Request-Id, X-Merchant-Id, X-AI-Execution-Id, X-AI-Execution-Capability, X-AI-Owner-Fence, X-AI-Worker-Id. Capability is canonical base64url32 bytes, transport-only. P1 checks shape/equality then returns strict DEPENDENCY_UNAVAILABLE503; it never verifies tenant authorization from IDs alone.
- Strict error envelope/code/status mapping retains Part05; no raw inputs/stack/provider messages. Service authentication precedes parsing, malformed/oversize JSON fails closed, Origin absent or exact allowlisted origin. Unsupported/legacy schemas fail400. All operational aliases/debug/MCP paths require service authentication and stay unavailable; health is sanitized liveness, private readiness unavailable.

## Deferred responsibilities and regression preservation

P2 persistence/migrations; P3 live authority/admission/ledger; P4 SQL/receipts/current-source checks; P5 Qwen/BGE and semantic held-out tests; P6 SDK10+2+3, consumer inventory/non-browser decisions; P7 H-A/LINE/history; P8 deployment egress/readiness remain pending. P1 cannot certify these gates.

Original M BGE1024/L2/cache/inflight/batch3, chunker/Thai/cosine/BM25/RRF/hybrid/RAM stays pinned and unchanged for later selective integration. No vector deletion or re-embedding. Explicit Legacy* interfaces remain solely for protected producers/utilities pending migration; strict wire fields are never optionalized. Existing tests/gold stay intact; new P1 contract/boundary suites are separate. Protected cloud-coupled mixed tests remain deferred to P5, not claimed passed.

## Exact replacement shape bundle

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:chatto:local:v1",
  "description": "PROPOSED normative bundle; resolve refs locally; never fetch schema URIs at runtime",
  "$defs": {
    "Uuid": {
      "type": "string",
      "format": "uuid",
      "pattern": "^[0-9a-f-]{36}$"
    },
    "Hash": {
      "type": "string",
      "pattern": "^[a-f0-9]{64}$"
    },
    "Time": {
      "type": "integer",
      "minimum": 0,
      "maximum": 8640000000000000
    },
    "Timestamp": {
      "type": "string",
      "format": "date-time",
      "maxLength": 40
    },
    "DecimalNumber": {
      "type": "number",
      "minimum": -9999999999.99,
      "maximum": 9999999999.99
    },
    "Capabilities": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "recommendProducts": {
          "type": "boolean"
        },
        "checkStock": {
          "type": "boolean"
        },
        "compareProducts": {
          "type": "boolean"
        },
        "answerFaq": {
          "type": "boolean"
        },
        "showPrices": {
          "type": "boolean"
        },
        "rememberCustomerInterest": {
          "type": "boolean"
        },
        "showPromotions": {
          "type": "boolean"
        },
        "recommendRelatedProducts": {
          "type": "boolean"
        }
      },
      "required": [
        "recommendProducts",
        "checkStock",
        "compareProducts",
        "answerFaq",
        "showPrices",
        "rememberCustomerInterest",
        "showPromotions",
        "recommendRelatedProducts"
      ]
    },
    "Rule": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "text": {
          "type": "string",
          "minLength": 1,
          "maxLength": 500
        },
        "sortOrder": {
          "type": "integer",
          "minimum": 0,
          "maximum": 19
        }
      },
      "required": [
        "text",
        "sortOrder"
      ]
    },
    "Profile": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "assistantName": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80
        },
        "pronoun": {
          "type": "string",
          "minLength": 0,
          "maxLength": 80
        },
        "tone": {
          "enum": [
            "friendly",
            "polite",
            "professional",
            "concise"
          ]
        },
        "language": {
          "enum": [
            "th",
            "en"
          ]
        },
        "useEmoji": {
          "type": "boolean"
        },
        "responseLength": {
          "enum": [
            "short",
            "medium",
            "detailed"
          ]
        },
        "capabilities": {
          "$ref": "#/$defs/Capabilities"
        },
        "rules": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Rule"
          },
          "minItems": 0,
          "maxItems": 20
        },
        "fallbackBehavior": {
          "enum": [
            "notify_and_handoff",
            "handoff_immediately",
            "general_knowledge"
          ]
        }
      },
      "required": [
        "assistantName",
        "pronoun",
        "tone",
        "language",
        "useEmoji",
        "responseLength",
        "capabilities",
        "rules",
        "fallbackBehavior"
      ]
    },
    "Policy": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "identity": {
          "$ref": "#/$defs/Hash"
        },
        "mode": {
          "const": "conservative-v1"
        },
        "denied": {
          "type": "boolean"
        },
        "allowed_operations": {
          "type": "array",
          "items": {
            "enum": [
              "knowledge.version",
              "knowledge.snapshot",
              "knowledge.query",
              "evidence.use",
              "execution.checkpoint",
              "general.generate",
              "tool.classify_intent",
              "tool.build_context",
              "tool.retrieve_knowledge",
              "tool.load_customer_memory",
              "tool.evaluate_guardrails",
              "tool.draft_mock_reply",
              "tool.evaluate_reply",
              "tool.create_embedding",
              "tool.calculate_confidence",
              "tool.validate_output",
              "resource.guardrail_policy",
              "resource.handover_policy",
              "resource.merchant_profile",
              "resource.knowledge_documents",
              "resource.vector_documents"
            ]
          },
          "minItems": 0,
          "maxItems": 21,
          "uniqueItems": true
        },
        "disabled_capabilities": {
          "type": "array",
          "items": {
            "enum": [
              "recommendProducts",
              "checkStock",
              "compareProducts",
              "answerFaq",
              "showPrices",
              "rememberCustomerInterest",
              "showPromotions",
              "recommendRelatedProducts"
            ]
          },
          "minItems": 0,
          "maxItems": 8,
          "uniqueItems": true
        },
        "allows_product_evidence": {
          "type": "boolean"
        },
        "allows_knowledge_evidence": {
          "type": "boolean"
        },
        "allows_history": {
          "type": "boolean"
        },
        "general_knowledge_allowed": {
          "type": "boolean"
        },
        "revision": {
          "$ref": "#/$defs/Revision"
        }
      },
      "required": [
        "identity",
        "mode",
        "denied",
        "allowed_operations",
        "disabled_capabilities",
        "allows_product_evidence",
        "allows_knowledge_evidence",
        "allows_history",
        "general_knowledge_allowed",
        "revision"
      ]
    },
    "Settings": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "store_name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "bot_name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80
        },
        "default_language": {
          "enum": [
            "th",
            "en"
          ]
        },
        "ai_tone": {
          "enum": [
            "friendly",
            "polite",
            "professional",
            "concise"
          ]
        },
        "rules": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 500
          },
          "minItems": 0,
          "maxItems": 20
        },
        "enabled_features": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "product_qa": {
              "type": "boolean"
            },
            "recommendation": {
              "type": "boolean"
            },
            "checkout": {
              "const": false
            },
            "memory": {
              "type": "boolean"
            },
            "human_handover": {
              "const": true
            }
          },
          "required": [
            "product_qa",
            "recommendation",
            "checkout",
            "memory",
            "human_handover"
          ]
        },
        "ai_profile": {
          "$ref": "#/$defs/Profile"
        }
      },
      "required": [
        "merchant_id",
        "store_name",
        "bot_name",
        "default_language",
        "ai_tone",
        "rules",
        "enabled_features",
        "ai_profile"
      ]
    },
    "History": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "sender_type": {
          "enum": [
            "customer",
            "ai",
            "human_agent",
            "system"
          ]
        },
        "content": {
          "type": "string",
          "minLength": 1,
          "maxLength": 12000
        },
        "created_at": {
          "$ref": "#/$defs/Timestamp"
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover",
            null
          ]
        },
        "response_class": {
          "enum": [
            "merchant_qa",
            "general_knowledge",
            "deterministic",
            null
          ]
        }
      },
      "required": [
        "id",
        "sender_type",
        "content",
        "created_at",
        "decision",
        "response_class"
      ]
    },
    "Execution": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "decision_deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "delivery_deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "activation_epoch": {
          "$ref": "#/$defs/Timestamp"
        },
        "credential_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "request_digest": {
          "$ref": "#/$defs/Hash"
        },
        "purpose": {
          "const": "chat_line"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "owner": {
          "$ref": "#/$defs/RuntimeOwner"
        }
      },
      "required": [
        "id",
        "deadline_at_ms",
        "decision_deadline_at_ms",
        "delivery_deadline_at_ms",
        "activation_epoch",
        "credential_revision",
        "policy_identity",
        "request_digest",
        "purpose",
        "policy_revision",
        "owner"
      ]
    },
    "ChatRequest": {
      "oneOf": [
        {
          "$ref": "#/$defs/MerchantChatRequest"
        },
        {
          "$ref": "#/$defs/GeneralChatRequest"
        }
      ]
    },
    "Guard": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "allowed": {
          "type": "boolean"
        },
        "severity": {
          "enum": [
            "low",
            "medium",
            "high"
          ]
        },
        "stage": {
          "enum": [
            "input",
            "context",
            "output"
          ]
        },
        "reasons": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "minItems": 0,
          "maxItems": 20
        },
        "requires_handover": {
          "type": "boolean"
        }
      },
      "required": [
        "allowed",
        "severity",
        "stage",
        "reasons",
        "requires_handover"
      ]
    },
    "Confidence": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "semantics": {
          "const": "acceptance_gate"
        },
        "score": {
          "enum": [
            0,
            1
          ]
        },
        "threshold": {
          "const": 0.65
        },
        "level": {
          "enum": [
            "high",
            "low"
          ]
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover"
          ]
        },
        "reasons": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "minItems": 0,
          "maxItems": 20
        },
        "signals": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "intent": {
              "type": "number",
              "minimum": 0,
              "maximum": 1
            },
            "evidence": {
              "type": "number",
              "minimum": 0,
              "maximum": 1
            },
            "source_count": {
              "type": "integer",
              "minimum": 0,
              "maximum": 10
            }
          },
          "required": [
            "intent",
            "evidence",
            "source_count"
          ]
        }
      },
      "required": [
        "semantics",
        "score",
        "threshold",
        "level",
        "decision",
        "reasons",
        "signals"
      ]
    },
    "Source": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "receipt_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "source_type": {
          "enum": [
            "product",
            "product_variant",
            "faq",
            "shipping_policy",
            "payment_policy",
            "return_policy",
            "store_info",
            "custom",
            "knowledge_base",
            "knowledge",
            "sql"
          ]
        },
        "source_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "product_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "variant_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "title": {
          "type": "string",
          "minLength": 0,
          "maxLength": 255
        },
        "origin": {
          "enum": [
            "rag",
            "sql"
          ]
        },
        "knowledge_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "snapshot_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "content_hash": {
          "$ref": "#/$defs/Hash"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        },
        "observed_at": {
          "$ref": "#/$defs/Timestamp"
        },
        "provenance": {
          "oneOf": [
            {
              "$ref": "#/$defs/ProseProvenance"
            },
            {
              "$ref": "#/$defs/RowProvenance"
            }
          ]
        }
      },
      "required": [
        "ref",
        "receipt_id",
        "merchant_id",
        "source_type",
        "source_id",
        "product_id",
        "variant_id",
        "title",
        "origin",
        "knowledge_version",
        "snapshot_id",
        "content_hash",
        "execution_id",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest",
        "observed_at",
        "provenance"
      ]
    },
    "Claim": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "source_ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "kind": {
          "enum": [
            "exact_span",
            "canonical_row"
          ]
        },
        "quote": {
          "type": "string",
          "minLength": 1,
          "maxLength": 2000
        },
        "required_fact_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 1,
          "maxItems": 32,
          "uniqueItems": true
        },
        "original_span": {
          "anyOf": [
            {
              "$ref": "#/$defs/EvidenceSpan"
            },
            {
              "type": "null"
            }
          ]
        },
        "normalized_span": {
          "anyOf": [
            {
              "$ref": "#/$defs/EvidenceSpan"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "source_ref",
        "kind",
        "quote",
        "required_fact_ids",
        "original_span",
        "normalized_span"
      ]
    },
    "Generation": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "provider": {
          "const": "ollama"
        },
        "model": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "used_external_provider": {
          "const": false
        },
        "inference_location": {
          "const": "local"
        },
        "model_call_count": {
          "type": "integer",
          "minimum": 0,
          "maximum": 4
        },
        "fallback_used": {
          "type": "boolean"
        },
        "fallback_reason": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "latency_ms": {
          "type": "integer",
          "minimum": 0,
          "maximum": 3600000
        },
        "timed_out": {
          "type": "boolean"
        },
        "stages": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "stage": {
                "enum": [
                  "authorize",
                  "planner",
                  "snapshot",
                  "document_embedding",
                  "query_embedding",
                  "sql",
                  "selector",
                  "repair",
                  "render",
                  "general"
                ]
              },
              "latency_ms": {
                "type": "integer",
                "minimum": 0,
                "maximum": 3600000
              },
              "outcome": {
                "enum": [
                  "completed",
                  "skipped",
                  "timed_out",
                  "cancelled",
                  "failed"
                ]
              }
            },
            "required": [
              "stage",
              "latency_ms",
              "outcome"
            ]
          },
          "minItems": 0,
          "maxItems": 20
        }
      },
      "required": [
        "provider",
        "model",
        "used_external_provider",
        "inference_location",
        "model_call_count",
        "fallback_used",
        "fallback_reason",
        "latency_ms",
        "timed_out",
        "stages"
      ]
    },
    "ChatResponse": {
      "oneOf": [
        {
          "$ref": "#/$defs/MerchantChatResponse"
        },
        {
          "$ref": "#/$defs/GeneralChatResponse"
        },
        {
          "$ref": "#/$defs/DeterministicChatResponse"
        }
      ]
    },
    "ScopeQuery": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "merchant_id",
        "schema_version",
        "execution_id",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest"
      ]
    },
    "SnapshotRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        },
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "merchant_id",
        "snapshot_id",
        "schema_version",
        "execution_id",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest"
      ]
    },
    "VersionResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "revision": {
          "$ref": "#/$defs/Revision"
        },
        "version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        },
        "updated_at": {
          "anyOf": [
            {
              "$ref": "#/$defs/Timestamp"
            },
            {
              "type": "null"
            }
          ]
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "schema_version",
        "merchant_id",
        "policy_identity",
        "revision",
        "version",
        "snapshot_id",
        "updated_at",
        "execution_id",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest"
      ]
    },
    "Variant": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "product_id": {
          "$ref": "#/$defs/Uuid"
        },
        "variant_name": {
          "type": "string",
          "minLength": 0,
          "maxLength": 255
        },
        "sku": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "color": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "size": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "price": {
          "anyOf": [
            {
              "$ref": "#/$defs/DecimalNumber"
            },
            {
              "type": "null"
            }
          ]
        },
        "currency": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 10
            },
            {
              "type": "null"
            }
          ]
        },
        "stock_known": {
          "type": "boolean"
        },
        "stock_qty": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": -9007199254740991,
              "maximum": 9007199254740991
            },
            {
              "type": "null"
            }
          ]
        },
        "reserved_qty": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": -9007199254740991,
              "maximum": 9007199254740991
            },
            {
              "type": "null"
            }
          ]
        },
        "available_qty": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 9007199254740991
            },
            {
              "type": "null"
            }
          ]
        },
        "low_stock_threshold": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": -9007199254740991,
              "maximum": 9007199254740991
            },
            {
              "type": "null"
            }
          ]
        },
        "status": {
          "const": "active"
        }
      },
      "required": [
        "id",
        "product_id",
        "variant_name",
        "sku",
        "color",
        "size",
        "price",
        "currency",
        "stock_known",
        "stock_qty",
        "reserved_qty",
        "available_qty",
        "low_stock_threshold",
        "status"
      ]
    },
    "Product": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "description": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 200000
            },
            {
              "type": "null"
            }
          ]
        },
        "category": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        },
        "brand": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 0,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        },
        "price": {
          "anyOf": [
            {
              "$ref": "#/$defs/DecimalNumber"
            },
            {
              "type": "null"
            }
          ]
        },
        "currency": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 10
            },
            {
              "type": "null"
            }
          ]
        },
        "image_urls": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2048
          },
          "minItems": 0,
          "maxItems": 100
        },
        "status": {
          "const": "active"
        },
        "variants": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Variant"
          },
          "minItems": 0,
          "maxItems": 500
        },
        "updated_at": {
          "$ref": "#/$defs/Timestamp"
        }
      },
      "required": [
        "id",
        "merchant_id",
        "name",
        "description",
        "category",
        "brand",
        "price",
        "currency",
        "image_urls",
        "status",
        "variants",
        "updated_at"
      ]
    },
    "Knowledge": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "type": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "content": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200000
        },
        "status": {
          "const": "active"
        },
        "updated_at": {
          "$ref": "#/$defs/Timestamp"
        }
      },
      "required": [
        "id",
        "merchant_id",
        "type",
        "title",
        "content",
        "status",
        "updated_at"
      ]
    },
    "SnapshotResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        },
        "content_hash": {
          "$ref": "#/$defs/Hash"
        },
        "complete": {
          "const": true
        },
        "products": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "merchant_id": {
              "$ref": "#/$defs/Uuid"
            },
            "products": {
              "type": "array",
              "items": {
                "$ref": "#/$defs/Product"
              },
              "minItems": 0,
              "maxItems": 1000
            }
          },
          "required": [
            "merchant_id",
            "products"
          ]
        },
        "knowledge_base": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "merchant_id": {
              "$ref": "#/$defs/Uuid"
            },
            "knowledge_base": {
              "type": "array",
              "items": {
                "$ref": "#/$defs/Knowledge"
              },
              "minItems": 0,
              "maxItems": 1000
            }
          },
          "required": [
            "merchant_id",
            "knowledge_base"
          ]
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        },
        "original_documents": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/OriginalDocument"
          },
          "minItems": 0,
          "maxItems": 5000
        }
      },
      "required": [
        "schema_version",
        "merchant_id",
        "policy_identity",
        "version",
        "snapshot_id",
        "content_hash",
        "complete",
        "products",
        "knowledge_base",
        "execution_id",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest",
        "original_documents"
      ]
    },
    "QueryRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "sql": {
          "type": "string",
          "minLength": 1,
          "maxLength": 8000
        },
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        },
        "descriptor": {
          "$ref": "#/$defs/OperationDescriptor"
        },
        "sql_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "merchant_id",
        "sql",
        "schema_version",
        "execution_id",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest",
        "descriptor",
        "sql_digest"
      ]
    },
    "QueryRow": {
      "type": "object",
      "minProperties": 1,
      "maxProperties": 30,
      "propertyNames": {
        "pattern": "^(product_id|variant_id|name|description|category|brand|sku|variant_name|color|size|price|currency|available_qty|status|id|type|title|content|count_catalog_rows|count_knowledge_rows|(count|sum|avg|min|max)_(distinct_)?(product_id|variant_id|name|description|category|brand|sku|variant_name|color|size|price|currency|available_qty|status|id|type|title|content))$"
      },
      "additionalProperties": {
        "anyOf": [
          {
            "type": "string",
            "minLength": 0,
            "maxLength": 200000
          },
          {
            "type": "number",
            "minimum": -9999999999.99,
            "maximum": 9999999999.99
          },
          {
            "type": "boolean"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "Completeness": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "status": {
          "enum": [
            "complete",
            "partial",
            "unknown"
          ]
        },
        "reasons": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "minItems": 0,
          "maxItems": 20
        },
        "has_more": {
          "type": "boolean"
        },
        "unknown_value_count": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 0,
              "maximum": 9007199254740991
            },
            {
              "type": "null"
            }
          ]
        },
        "currency_scope": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 10
          },
          "minItems": 0,
          "maxItems": 50
        }
      },
      "required": [
        "status",
        "reasons",
        "has_more",
        "unknown_value_count",
        "currency_scope"
      ]
    },
    "QueryResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "query_id": {
          "$ref": "#/$defs/Uuid"
        },
        "columns": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 63
          },
          "minItems": 1,
          "maxItems": 30
        },
        "rows": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/QueryRow"
          },
          "minItems": 0,
          "maxItems": 50
        },
        "truncated": {
          "type": "boolean"
        },
        "completeness": {
          "$ref": "#/$defs/Completeness"
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 0,
          "maxItems": 50
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "merchant_id",
        "query_id",
        "columns",
        "rows",
        "truncated",
        "completeness",
        "sources",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest"
      ]
    },
    "CheckpointRequest": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "schema_version": {
              "const": "chatto.local.v1"
            },
            "scope": {
              "$ref": "#/$defs/ExecutionScope"
            },
            "stage": {
              "enum": [
                "before_planner",
                "before_retrieval",
                "before_selector",
                "before_render",
                "before_return",
                "tool",
                "resource"
              ]
            },
            "knowledge_version": {
              "anyOf": [
                {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 255
                },
                {
                  "type": "null"
                }
              ]
            },
            "plan_binding": {
              "anyOf": [
                {
                  "$ref": "#/$defs/PlanBinding"
                },
                {
                  "type": "null"
                }
              ]
            }
          },
          "required": [
            "schema_version",
            "scope",
            "stage",
            "knowledge_version",
            "plan_binding"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "schema_version": {
              "const": "chatto.local.v1"
            },
            "scope": {
              "$ref": "#/$defs/ExecutionScope"
            },
            "stage": {
              "const": "authorize_operation"
            },
            "descriptor": {
              "$ref": "#/$defs/OperationDescriptor"
            },
            "candidate_sql_digest": {
              "anyOf": [
                {
                  "$ref": "#/$defs/Hash"
                },
                {
                  "type": "null"
                }
              ]
            }
          },
          "required": [
            "schema_version",
            "scope",
            "stage",
            "descriptor",
            "candidate_sql_digest"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "schema_version": {
              "const": "chatto.local.v1"
            },
            "scope": {
              "$ref": "#/$defs/ExecutionScope"
            },
            "stage": {
              "const": "operation_register"
            },
            "operation": {
              "$ref": "#/$defs/OperationRegistration"
            }
          },
          "required": [
            "schema_version",
            "scope",
            "stage",
            "operation"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "schema_version": {
              "const": "chatto.local.v1"
            },
            "scope": {
              "$ref": "#/$defs/ExecutionScope"
            },
            "stage": {
              "const": "operation_terminal"
            },
            "observation": {
              "$ref": "#/$defs/TerminalObservation"
            },
            "proof": {
              "anyOf": [
                {
                  "$ref": "#/$defs/TerminalProof"
                },
                {
                  "type": "null"
                }
              ]
            }
          },
          "required": [
            "schema_version",
            "scope",
            "stage",
            "observation",
            "proof"
          ]
        }
      ]
    },
    "CheckpointResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "authorized": {
          "const": true
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "deadline_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "knowledge_version": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        },
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "owner": {
          "$ref": "#/$defs/RuntimeOwner"
        },
        "authorization_state": {
          "$ref": "#/$defs/AuthorizationState"
        },
        "decision_state": {
          "$ref": "#/$defs/DecisionState"
        },
        "resource_state": {
          "$ref": "#/$defs/ResourceState"
        },
        "delivery_state": {
          "$ref": "#/$defs/DeliveryState"
        },
        "authorized_plan": {
          "anyOf": [
            {
              "$ref": "#/$defs/AuthorizedPlan"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "execution_id",
        "authorized",
        "policy_identity",
        "deadline_at_ms",
        "knowledge_version",
        "schema_version",
        "policy_revision",
        "owner",
        "authorization_state",
        "decision_state",
        "resource_state",
        "delivery_state",
        "authorized_plan"
      ]
    },
    "EvidenceUseRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "snapshot_id": {
          "$ref": "#/$defs/Uuid"
        },
        "knowledge_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "chunk_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Uuid"
          },
          "minItems": 1,
          "maxItems": 10
        },
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "merchant_id",
        "snapshot_id",
        "knowledge_version",
        "chunk_ids",
        "schema_version",
        "execution_id",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest"
      ]
    },
    "EvidenceUseResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 1,
          "maxItems": 10
        },
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "execution_id",
        "merchant_id",
        "sources",
        "schema_version",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest"
      ]
    },
    "ReleaseRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "owner": {
          "$ref": "#/$defs/RuntimeOwner"
        },
        "ledger_sequence": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "registered_operations": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/OperationRegistration"
          },
          "minItems": 0,
          "maxItems": 256
        },
        "terminal_observations": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/TerminalObservation"
          },
          "minItems": 0,
          "maxItems": 256
        },
        "terminal_proofs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/TerminalProof"
          },
          "minItems": 0,
          "maxItems": 256
        },
        "outstanding_by_kind": {
          "$ref": "#/$defs/OutstandingByKind"
        },
        "compacted_ledger": {
          "$ref": "#/$defs/CompactedLedger"
        },
        "shared_build_ownership": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/SharedBuildOwnership"
          },
          "minItems": 0,
          "maxItems": 1
        },
        "resource_state": {
          "enum": [
            "owned",
            "draining",
            "released"
          ]
        }
      },
      "required": [
        "schema_version",
        "owner",
        "ledger_sequence",
        "registered_operations",
        "terminal_observations",
        "terminal_proofs",
        "outstanding_by_kind",
        "compacted_ledger",
        "shared_build_ownership",
        "resource_state"
      ]
    },
    "ReleaseResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "owner": {
          "$ref": "#/$defs/RuntimeOwner"
        },
        "ledger_sequence": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "authorization_state": {
          "$ref": "#/$defs/AuthorizationState"
        },
        "decision_state": {
          "$ref": "#/$defs/DecisionState"
        },
        "resource_state": {
          "$ref": "#/$defs/ResourceState"
        },
        "delivery_state": {
          "$ref": "#/$defs/DeliveryState"
        },
        "outstanding_by_kind": {
          "$ref": "#/$defs/OutstandingByKind"
        },
        "verified_terminal_proof_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Uuid"
          },
          "minItems": 0,
          "maxItems": 256,
          "uniqueItems": true
        },
        "capacity_released": {
          "type": "boolean"
        }
      },
      "required": [
        "schema_version",
        "owner",
        "ledger_sequence",
        "authorization_state",
        "decision_state",
        "resource_state",
        "delivery_state",
        "outstanding_by_kind",
        "verified_terminal_proof_ids",
        "capacity_released"
      ]
    },
    "Error": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "error": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "code": {
              "enum": [
                "CONTRACT_UNSUPPORTED",
                "INVALID_REQUEST",
                "UNAUTHORIZED",
                "SCOPE_FORBIDDEN",
                "OPERATION_FORBIDDEN",
                "POLICY_CHANGED",
                "STALE_KNOWLEDGE",
                "EXECUTION_EXPIRED",
                "EXECUTION_REVOKED",
                "CAPACITY_EXCEEDED",
                "INDEX_CAPACITY_EXCEEDED",
                "INVALID_READONLY_QUERY",
                "INCOMPLETE_FACTS",
                "MODEL_UNAVAILABLE",
                "DEADLINE_EXCEEDED",
                "INVALID_MODEL_OUTPUT",
                "INVALID_AI_RESPONSE",
                "DEPENDENCY_UNAVAILABLE",
                "INTERNAL_FAILURE"
              ]
            },
            "request_id": {
              "anyOf": [
                {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 128
                },
                {
                  "type": "null"
                }
              ]
            },
            "execution_id": {
              "anyOf": [
                {
                  "$ref": "#/$defs/Uuid"
                },
                {
                  "type": "null"
                }
              ]
            },
            "retryable": {
              "const": false
            }
          },
          "required": [
            "code",
            "request_id",
            "execution_id",
            "retryable"
          ]
        }
      },
      "required": [
        "schema_version",
        "error"
      ]
    },
    "Revision": {
      "type": "string",
      "minLength": 1,
      "maxLength": 19,
      "pattern": "^(0|[1-9][0-9]*)$"
    },
    "LocalId": {
      "type": "string",
      "minLength": 1,
      "maxLength": 64,
      "pattern": "^[A-Za-z0-9][A-Za-z0-9._-]*$"
    },
    "SemanticOperation": {
      "enum": [
        "greeting",
        "catalog.describe",
        "catalog.price",
        "catalog.availability",
        "catalog.count",
        "catalog.aggregate",
        "catalog.recommend",
        "catalog.compare",
        "catalog.related",
        "knowledge.faq",
        "knowledge.policy",
        "knowledge.promotion",
        "memory.context",
        "general.explain",
        "clarify",
        "handover"
      ]
    },
    "InputSpan": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "encoding": {
          "const": "utf8"
        },
        "start": {
          "type": "integer",
          "minimum": 0,
          "maximum": 40000
        },
        "end": {
          "type": "integer",
          "minimum": 0,
          "maximum": 40000
        },
        "text": {
          "type": "string",
          "minLength": 1,
          "maxLength": 10000
        }
      },
      "required": [
        "encoding",
        "start",
        "end",
        "text"
      ]
    },
    "EvidenceSpan": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "encoding": {
          "const": "utf8"
        },
        "start": {
          "type": "integer",
          "minimum": 0,
          "maximum": 800000
        },
        "end": {
          "type": "integer",
          "minimum": 0,
          "maximum": 800000
        },
        "text": {
          "type": "string",
          "minLength": 1,
          "maxLength": 2000
        }
      },
      "required": [
        "encoding",
        "start",
        "end",
        "text"
      ]
    },
    "EntityConstraints": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "sku": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "color": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "size": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "brand": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 255
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "sku",
        "color",
        "size",
        "brand"
      ]
    },
    "EntityCandidate": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "product_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "variant_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "source_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "product_id",
        "variant_id",
        "source_id"
      ]
    },
    "EntityBinding": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "ref": {
          "$ref": "#/$defs/LocalId"
        },
        "kind": {
          "enum": [
            "product",
            "variant",
            "knowledge"
          ]
        },
        "mention": {
          "$ref": "#/$defs/InputSpan"
        },
        "resolution": {
          "enum": [
            "unresolved",
            "unique",
            "ambiguous"
          ]
        },
        "product_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "variant_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "source_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "constraints": {
          "$ref": "#/$defs/EntityConstraints"
        },
        "candidates": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/EntityCandidate"
          },
          "minItems": 0,
          "maxItems": 16
        }
      },
      "required": [
        "ref",
        "kind",
        "mention",
        "resolution",
        "product_id",
        "variant_id",
        "source_id",
        "constraints",
        "candidates"
      ]
    },
    "Subquestion": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/LocalId"
        },
        "span": {
          "$ref": "#/$defs/InputSpan"
        },
        "operation": {
          "$ref": "#/$defs/SemanticOperation"
        },
        "entity_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 16,
          "uniqueItems": true
        },
        "required_fact_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 32,
          "uniqueItems": true
        }
      },
      "required": [
        "id",
        "span",
        "operation",
        "entity_refs",
        "required_fact_ids"
      ]
    },
    "RequiredFact": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "id": {
          "$ref": "#/$defs/LocalId"
        },
        "subquestion_id": {
          "$ref": "#/$defs/LocalId"
        },
        "domain": {
          "enum": [
            "catalog",
            "knowledge",
            "general"
          ]
        },
        "entity_ref": {
          "$ref": "#/$defs/LocalId"
        },
        "field": {
          "enum": [
            "name",
            "description",
            "brand",
            "category",
            "variant_identity",
            "price",
            "currency",
            "available_qty",
            "product_count",
            "variant_count",
            "aggregate_value",
            "policy_text",
            "conditions",
            "exceptions",
            "general_explanation"
          ]
        },
        "quantifier": {
          "enum": [
            "single",
            "all",
            "top_n"
          ]
        },
        "aggregate": {
          "enum": [
            "none",
            "count",
            "sum",
            "avg",
            "min",
            "max"
          ]
        },
        "unit": {
          "enum": [
            "product",
            "variant",
            "catalog_row",
            "knowledge_row",
            "money",
            "quantity",
            "text",
            "general"
          ]
        },
        "currency_scope": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 10
          },
          "minItems": 0,
          "maxItems": 50,
          "uniqueItems": true
        },
        "completeness_required": {
          "type": "boolean"
        },
        "evidence_kind": {
          "enum": [
            "exact_span",
            "canonical_row",
            "none_general"
          ]
        },
        "conditions_required": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 16,
          "uniqueItems": true
        }
      },
      "required": [
        "id",
        "subquestion_id",
        "domain",
        "field",
        "quantifier",
        "aggregate",
        "currency_scope",
        "completeness_required",
        "evidence_kind",
        "conditions_required"
      ]
    },
    "RequestedScope": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "mode": {
          "enum": [
            "single",
            "all",
            "top_n"
          ]
        },
        "entity_refs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 16,
          "uniqueItems": true
        },
        "top_n": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 1,
              "maximum": 50
            },
            {
              "type": "null"
            }
          ]
        },
        "currency_scope": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 10
          },
          "minItems": 0,
          "maxItems": 50,
          "uniqueItems": true
        },
        "completeness_required": {
          "type": "boolean"
        }
      },
      "required": [
        "mode",
        "entity_refs",
        "top_n",
        "currency_scope",
        "completeness_required"
      ]
    },
    "OperationDescriptor": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "descriptor_version": {
          "const": "operation.v1"
        },
        "plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "question_digest": {
          "$ref": "#/$defs/Hash"
        },
        "question_text": {
          "type": "string",
          "minLength": 1,
          "maxLength": 10000
        },
        "route": {
          "enum": [
            "rag",
            "sql",
            "hybrid",
            "clarify",
            "general",
            "deterministic"
          ]
        },
        "operations": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/SemanticOperation"
          },
          "minItems": 1,
          "maxItems": 8,
          "uniqueItems": true
        },
        "subquestions": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Subquestion"
          },
          "minItems": 1,
          "maxItems": 8
        },
        "entity_bindings": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/EntityBinding"
          },
          "minItems": 0,
          "maxItems": 16
        },
        "required_facts": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/RequiredFact"
          },
          "minItems": 0,
          "maxItems": 32
        },
        "requested_scope": {
          "$ref": "#/$defs/RequestedScope"
        },
        "sql_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "descriptor_version",
        "plan_id",
        "question_digest",
        "question_text",
        "route",
        "operations",
        "subquestions",
        "entity_bindings",
        "required_facts",
        "requested_scope"
      ]
    },
    "RuntimeOwner": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "runtime_id": {
          "$ref": "#/$defs/LocalId"
        },
        "runtime_epoch": {
          "$ref": "#/$defs/Uuid"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "worker_id": {
          "$ref": "#/$defs/LocalId"
        },
        "owner_fence": {
          "$ref": "#/$defs/Uuid"
        }
      },
      "required": [
        "runtime_id",
        "runtime_epoch",
        "execution_id",
        "worker_id",
        "owner_fence"
      ]
    },
    "AuthorizationState": {
      "enum": [
        "issued",
        "live",
        "revoked",
        "expired",
        "closed"
      ]
    },
    "DecisionState": {
      "enum": [
        "pending",
        "validating",
        "accepted",
        "rejected",
        "failed",
        "suppressed",
        "not_applicable"
      ]
    },
    "ResourceState": {
      "enum": [
        "not_required",
        "queued",
        "owned",
        "draining",
        "released"
      ]
    },
    "DeliveryState": {
      "enum": [
        "not_applicable",
        "unreserved",
        "reserved",
        "sending",
        "delivered",
        "rejected",
        "unknown",
        "suppressed"
      ]
    },
    "OperationKind": {
      "enum": [
        "generation",
        "embedding",
        "sql_statement",
        "backend_callback",
        "cpu_stage",
        "shared_index_build"
      ]
    },
    "OperationRegistration": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "operation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "kind": {
          "$ref": "#/$defs/OperationKind"
        },
        "parent_operation_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "correlation_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "sequence": {
          "type": "integer",
          "minimum": 1,
          "maximum": 9007199254740991
        },
        "registered_at_ms": {
          "$ref": "#/$defs/Time"
        }
      },
      "required": [
        "operation_id",
        "kind",
        "parent_operation_id",
        "correlation_id",
        "sequence",
        "registered_at_ms"
      ]
    },
    "TerminalProof": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "proof_id": {
          "$ref": "#/$defs/Uuid"
        },
        "operation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "kind": {
          "$ref": "#/$defs/OperationKind"
        },
        "observation": {
          "enum": [
            "complete_body",
            "statement_settled",
            "cpu_settled",
            "build_settled",
            "runtime_reset_verified"
          ]
        },
        "observed_at_ms": {
          "$ref": "#/$defs/Time"
        },
        "body_digest": {
          "anyOf": [
            {
              "$ref": "#/$defs/Hash"
            },
            {
              "type": "null"
            }
          ]
        },
        "recovery_record_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "proof_id",
        "operation_id",
        "kind",
        "observation",
        "observed_at_ms",
        "body_digest",
        "recovery_record_id"
      ]
    },
    "TerminalObservation": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "operation_id": {
              "$ref": "#/$defs/Uuid"
            },
            "status": {
              "const": "terminal"
            },
            "proof_id": {
              "$ref": "#/$defs/Uuid"
            }
          },
          "required": [
            "operation_id",
            "status",
            "proof_id"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "operation_id": {
              "$ref": "#/$defs/Uuid"
            },
            "status": {
              "const": "uncertain"
            },
            "proof_id": {
              "const": null
            },
            "reason": {
              "enum": [
                "transport_closed",
                "partial_body",
                "cancel_requested",
                "lease_expired",
                "worker_exit",
                "unsettled_statement",
                "unknown"
              ]
            }
          },
          "required": [
            "operation_id",
            "status",
            "proof_id",
            "reason"
          ]
        }
      ]
    },
    "OutstandingByKind": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "generation": {
          "type": "integer",
          "minimum": 0,
          "maximum": 1
        },
        "embedding": {
          "type": "integer",
          "minimum": 0,
          "maximum": 3
        },
        "sql_statement": {
          "type": "integer",
          "minimum": 0,
          "maximum": 1
        },
        "backend_callback": {
          "type": "integer",
          "minimum": 0,
          "maximum": 1
        },
        "cpu_stage": {
          "type": "integer",
          "minimum": 0,
          "maximum": 1
        },
        "shared_index_build": {
          "type": "integer",
          "minimum": 0,
          "maximum": 1
        }
      },
      "required": [
        "generation",
        "embedding",
        "sql_statement",
        "backend_callback",
        "cpu_stage",
        "shared_index_build"
      ]
    },
    "CompactedLedger": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "through_sequence": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "terminal_count": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "digest": {
          "anyOf": [
            {
              "$ref": "#/$defs/Hash"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "through_sequence",
        "terminal_count",
        "digest"
      ]
    },
    "SharedBuildOwnership": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "anchor_operation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "waiter_execution_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Uuid"
          },
          "minItems": 0,
          "maxItems": 32,
          "uniqueItems": true
        },
        "child_operation_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Uuid"
          },
          "minItems": 0,
          "maxItems": 6,
          "uniqueItems": true
        }
      },
      "required": [
        "anchor_operation_id",
        "waiter_execution_ids",
        "child_operation_ids"
      ]
    },
    "SafeGeneralContext": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "question": {
          "type": "string",
          "minLength": 1,
          "maxLength": 10000
        },
        "language": {
          "enum": [
            "th",
            "en"
          ]
        },
        "tone": {
          "enum": [
            "friendly",
            "polite",
            "professional",
            "concise"
          ]
        },
        "responseLength": {
          "enum": [
            "short",
            "medium",
            "detailed"
          ]
        },
        "useEmoji": {
          "type": "boolean"
        }
      },
      "required": [
        "question",
        "language",
        "tone",
        "responseLength",
        "useEmoji"
      ]
    },
    "MerchantChatRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "request_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "channel": {
          "const": "line"
        },
        "channel_id": {
          "$ref": "#/$defs/Uuid"
        },
        "conversation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "customer": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "id": {
              "$ref": "#/$defs/Uuid"
            },
            "display_name": {
              "type": "string",
              "minLength": 0,
              "maxLength": 255
            }
          },
          "required": [
            "id"
          ]
        },
        "message": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "id": {
              "$ref": "#/$defs/Uuid"
            },
            "text": {
              "type": "string",
              "minLength": 1,
              "maxLength": 10000
            },
            "timestamp": {
              "$ref": "#/$defs/Timestamp"
            }
          },
          "required": [
            "id",
            "text",
            "timestamp"
          ]
        },
        "ai_options": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "backend_retrieval": {
              "const": true
            },
            "language": {
              "enum": [
                "th",
                "en"
              ]
            },
            "top_k": {
              "const": 5
            },
            "response_class": {
              "const": "merchant_qa"
            }
          },
          "required": [
            "backend_retrieval",
            "language",
            "top_k",
            "response_class"
          ]
        },
        "execution": {
          "$ref": "#/$defs/Execution"
        },
        "policy": {
          "$ref": "#/$defs/Policy"
        },
        "ai_context": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "policy_denied": {
              "type": "boolean"
            },
            "vector_sync_allowed": {
              "const": false
            },
            "merchant_settings": {
              "$ref": "#/$defs/Settings"
            },
            "conversation_history": {
              "type": "array",
              "items": {
                "$ref": "#/$defs/History"
              },
              "minItems": 0,
              "maxItems": 12
            },
            "business_hours": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "text": { "type": "string", "minLength": 1, "maxLength": 1200 },
                "knowledge_version": { "$ref": "#/$defs/Revision" },
                "evaluated_at": { "$ref": "#/$defs/Timestamp" }
              },
              "required": ["text", "knowledge_version", "evaluated_at"]
            }
          },
          "required": [
            "policy_denied",
            "vector_sync_allowed",
            "merchant_settings",
            "conversation_history"
          ]
        },
        "purpose": {
          "const": "chat_line"
        },
        "response_class": {
          "const": "merchant_qa"
        }
      },
      "required": [
        "schema_version",
        "request_id",
        "merchant_id",
        "channel",
        "channel_id",
        "conversation_id",
        "customer",
        "message",
        "ai_options",
        "execution",
        "policy",
        "ai_context",
        "purpose",
        "response_class"
      ]
    },
    "GeneralChatRequest": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "request_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "channel": {
          "const": "line"
        },
        "channel_id": {
          "$ref": "#/$defs/Uuid"
        },
        "conversation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "customer": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "id": {
              "$ref": "#/$defs/Uuid"
            },
            "display_name": {
              "type": "string",
              "minLength": 0,
              "maxLength": 255
            }
          },
          "required": [
            "id"
          ]
        },
        "message": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "id": {
              "$ref": "#/$defs/Uuid"
            },
            "text": {
              "type": "string",
              "minLength": 1,
              "maxLength": 10000
            },
            "timestamp": {
              "$ref": "#/$defs/Timestamp"
            }
          },
          "required": [
            "id",
            "text",
            "timestamp"
          ]
        },
        "ai_options": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "backend_retrieval": {
              "const": true
            },
            "language": {
              "enum": [
                "th",
                "en"
              ]
            },
            "top_k": {
              "const": 5
            },
            "response_class": {
              "const": "general_knowledge"
            }
          },
          "required": [
            "backend_retrieval",
            "language",
            "top_k",
            "response_class"
          ]
        },
        "execution": {
          "$ref": "#/$defs/Execution"
        },
        "policy": {
          "$ref": "#/$defs/Policy"
        },
        "ai_context": {
          "$ref": "#/$defs/SafeGeneralContext"
        },
        "purpose": {
          "const": "chat_line"
        },
        "response_class": {
          "const": "general_knowledge"
        }
      },
      "required": [
        "schema_version",
        "request_id",
        "merchant_id",
        "channel",
        "channel_id",
        "conversation_id",
        "customer",
        "message",
        "ai_options",
        "execution",
        "policy",
        "ai_context",
        "purpose",
        "response_class"
      ]
    },
    "ExecutionScope": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "purpose": {
              "const": "chat_line"
            },
            "execution_id": {
              "$ref": "#/$defs/Uuid"
            },
            "merchant_id": {
              "$ref": "#/$defs/Uuid"
            },
            "channel_id": {
              "$ref": "#/$defs/Uuid"
            },
            "customer_id": {
              "$ref": "#/$defs/Uuid"
            },
            "conversation_id": {
              "$ref": "#/$defs/Uuid"
            },
            "inbound_message_id": {
              "$ref": "#/$defs/Uuid"
            },
            "policy_identity": {
              "$ref": "#/$defs/Hash"
            },
            "policy_revision": {
              "$ref": "#/$defs/Revision"
            },
            "owner": {
              "$ref": "#/$defs/RuntimeOwner"
            }
          },
          "required": [
            "purpose",
            "execution_id",
            "merchant_id",
            "channel_id",
            "customer_id",
            "conversation_id",
            "inbound_message_id",
            "policy_identity",
            "policy_revision",
            "owner"
          ]
        },
        {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "purpose": {
              "enum": [
                "mcp_tool",
                "mcp_resource"
              ]
            },
            "execution_id": {
              "$ref": "#/$defs/Uuid"
            },
            "merchant_id": {
              "$ref": "#/$defs/Uuid"
            },
            "actor_user_id": {
              "$ref": "#/$defs/Uuid"
            },
            "actor_membership_id": {
              "$ref": "#/$defs/Uuid"
            },
            "session_authority_id": {
              "$ref": "#/$defs/Uuid"
            },
            "operation": {
              "enum": [
                "tool.classify_intent",
                "tool.build_context",
                "tool.retrieve_knowledge",
                "tool.load_customer_memory",
                "tool.evaluate_guardrails",
                "tool.draft_mock_reply",
                "tool.evaluate_reply",
                "tool.create_embedding",
                "tool.calculate_confidence",
                "tool.validate_output",
                "resource.guardrail_policy",
                "resource.handover_policy",
                "resource.merchant_profile",
                "resource.knowledge_documents",
                "resource.vector_documents"
              ]
            },
            "policy_identity": {
              "$ref": "#/$defs/Hash"
            },
            "policy_revision": {
              "$ref": "#/$defs/Revision"
            },
            "owner": {
              "$ref": "#/$defs/RuntimeOwner"
            }
          },
          "required": [
            "purpose",
            "execution_id",
            "merchant_id",
            "actor_user_id",
            "actor_membership_id",
            "session_authority_id",
            "operation",
            "policy_identity",
            "policy_revision",
            "owner"
          ]
        }
      ]
    },
    "PlanBinding": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "merchant_id",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest"
      ]
    },
    "AuthorizedPlan": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        },
        "authorized_plan_id": {
          "$ref": "#/$defs/Uuid"
        },
        "descriptor_digest": {
          "$ref": "#/$defs/Hash"
        },
        "issuer": {
          "const": "backend"
        },
        "descriptor": {
          "$ref": "#/$defs/OperationDescriptor"
        },
        "approved_operations": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/SemanticOperation"
          },
          "minItems": 1,
          "maxItems": 8,
          "uniqueItems": true
        },
        "approved_fact_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 32,
          "uniqueItems": true
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "merchant_id",
        "policy_identity",
        "policy_revision",
        "authorized_plan_id",
        "descriptor_digest",
        "issuer",
        "descriptor",
        "approved_operations",
        "approved_fact_ids"
      ]
    },
    "PlannerPlan": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "route": {
          "enum": [
            "rag",
            "sql",
            "hybrid",
            "clarify",
            "general",
            "deterministic"
          ]
        },
        "sql": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 8000
            },
            {
              "type": "null"
            }
          ]
        },
        "search_query": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 10000
            },
            {
              "type": "null"
            }
          ]
        },
        "operation_descriptor": {
          "$ref": "#/$defs/OperationDescriptor"
        }
      },
      "required": [
        "route",
        "sql",
        "search_query",
        "operation_descriptor"
      ]
    },
    "OriginalDocument": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "document_id": {
          "$ref": "#/$defs/Uuid"
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "source_type": {
          "enum": [
            "product",
            "product_variant",
            "faq",
            "shipping_policy",
            "payment_policy",
            "return_policy",
            "store_info",
            "custom",
            "knowledge_base",
            "knowledge",
            "sql"
          ]
        },
        "source_id": {
          "$ref": "#/$defs/Uuid"
        },
        "source_field_identity": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "builder_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "chunker_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "original_source_text": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200000
        },
        "original_source_hash": {
          "$ref": "#/$defs/Hash"
        },
        "normalized_chunks": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "properties": {
              "chunk_id": {
                "$ref": "#/$defs/Uuid"
              },
              "normalized_retrieval_text": {
                "type": "string",
                "minLength": 1,
                "maxLength": 2400
              },
              "normalized_chunk_hash": {
                "$ref": "#/$defs/Hash"
              }
            },
            "required": [
              "chunk_id",
              "normalized_retrieval_text",
              "normalized_chunk_hash"
            ]
          },
          "minItems": 0,
          "maxItems": 5000
        }
      },
      "required": [
        "document_id",
        "merchant_id",
        "source_type",
        "source_id",
        "source_field_identity",
        "builder_version",
        "chunker_version",
        "original_source_text",
        "original_source_hash",
        "normalized_chunks"
      ]
    },
    "ProseProvenance": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "kind": {
          "const": "original_span"
        },
        "source_field_identity": {
          "type": "string",
          "minLength": 1,
          "maxLength": 255
        },
        "builder_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "chunker_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "original_source_hash": {
          "$ref": "#/$defs/Hash"
        },
        "normalized_chunk_hash": {
          "$ref": "#/$defs/Hash"
        },
        "chunk_id": {
          "$ref": "#/$defs/Uuid"
        },
        "original_spans": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/EvidenceSpan"
          },
          "minItems": 1,
          "maxItems": 6
        },
        "normalized_spans": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/EvidenceSpan"
          },
          "minItems": 1,
          "maxItems": 6
        }
      },
      "required": [
        "kind",
        "source_field_identity",
        "builder_version",
        "chunker_version",
        "original_source_hash",
        "normalized_chunk_hash",
        "chunk_id",
        "original_spans",
        "normalized_spans"
      ]
    },
    "CanonicalRowIdentity": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "query_id": {
          "$ref": "#/$defs/Uuid"
        },
        "product_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "variant_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "aggregate": {
          "enum": [
            "none",
            "count",
            "sum",
            "avg",
            "min",
            "max"
          ]
        },
        "group_fields": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 63
          },
          "minItems": 0,
          "maxItems": 14,
          "uniqueItems": true
        },
        "filter_digest": {
          "$ref": "#/$defs/Hash"
        },
        "currency_scope": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 10
          },
          "minItems": 0,
          "maxItems": 50,
          "uniqueItems": true
        },
        "row_digest": {
          "$ref": "#/$defs/Hash"
        }
      },
      "required": [
        "query_id",
        "product_id",
        "variant_id",
        "aggregate",
        "group_fields",
        "filter_digest",
        "currency_scope",
        "row_digest"
      ]
    },
    "RowProvenance": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "kind": {
          "const": "canonical_row"
        },
        "canonical_row_identity": {
          "$ref": "#/$defs/CanonicalRowIdentity"
        }
      },
      "required": [
        "kind",
        "canonical_row_identity"
      ]
    },
    "MerchantChatResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "request_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "customer_id": {
          "$ref": "#/$defs/Uuid"
        },
        "conversation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "message_id": {
          "$ref": "#/$defs/Uuid"
        },
        "channel_id": {
          "$ref": "#/$defs/Uuid"
        },
        "response_class": {
          "const": "merchant_qa"
        },
        "intent": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover"
          ]
        },
        "reason_code": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "reply": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "text": {
              "type": "string",
              "minLength": 1,
              "maxLength": 4500
            },
            "confidence": {
              "enum": [
                0,
                1
              ]
            }
          },
          "required": [
            "text",
            "confidence"
          ]
        },
        "confidence": {
          "$ref": "#/$defs/Confidence"
        },
        "guardrails": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Guard"
          },
          "minItems": 1,
          "maxItems": 10
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 0,
          "maxItems": 10
        },
        "claims": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Claim"
          },
          "minItems": 0,
          "maxItems": 6
        },
        "generation": {
          "$ref": "#/$defs/Generation"
        },
        "actions": {
          "type": "array",
          "items": {
            "type": "object"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "handover_required": {
          "type": "boolean"
        },
        "clarification_required": {
          "type": "boolean"
        },
        "authorized_plan_id": {
          "anyOf": [
            {
              "$ref": "#/$defs/Uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "descriptor_digest": {
          "anyOf": [
            {
              "$ref": "#/$defs/Hash"
            },
            {
              "type": "null"
            }
          ]
        },
        "satisfied_fact_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 32,
          "uniqueItems": true
        },
        "merchant_evidence_verified": {
          "type": "boolean"
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "request_id",
        "merchant_id",
        "customer_id",
        "conversation_id",
        "message_id",
        "channel_id",
        "response_class",
        "intent",
        "decision",
        "reason_code",
        "reply",
        "confidence",
        "guardrails",
        "sources",
        "claims",
        "generation",
        "actions",
        "handover_required",
        "clarification_required",
        "authorized_plan_id",
        "descriptor_digest",
        "satisfied_fact_ids",
        "merchant_evidence_verified",
        "policy_identity",
        "policy_revision"
      ]
    },
    "GeneralChatResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "request_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "customer_id": {
          "$ref": "#/$defs/Uuid"
        },
        "conversation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "message_id": {
          "$ref": "#/$defs/Uuid"
        },
        "channel_id": {
          "$ref": "#/$defs/Uuid"
        },
        "response_class": {
          "const": "general_knowledge"
        },
        "intent": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover"
          ]
        },
        "reason_code": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "reply": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "text": {
              "type": "string",
              "minLength": 1,
              "maxLength": 4500
            },
            "confidence": {
              "enum": [
                0,
                1
              ]
            }
          },
          "required": [
            "text",
            "confidence"
          ]
        },
        "confidence": {
          "$ref": "#/$defs/Confidence"
        },
        "guardrails": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Guard"
          },
          "minItems": 1,
          "maxItems": 10
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "claims": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Claim"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "generation": {
          "$ref": "#/$defs/Generation"
        },
        "actions": {
          "type": "array",
          "items": {
            "type": "object"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "handover_required": {
          "type": "boolean"
        },
        "clarification_required": {
          "type": "boolean"
        },
        "authorized_plan_id": {
          "const": null
        },
        "descriptor_digest": {
          "const": null
        },
        "satisfied_fact_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "merchant_evidence_verified": {
          "const": false
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "request_id",
        "merchant_id",
        "customer_id",
        "conversation_id",
        "message_id",
        "channel_id",
        "response_class",
        "intent",
        "decision",
        "reason_code",
        "reply",
        "confidence",
        "guardrails",
        "sources",
        "claims",
        "generation",
        "actions",
        "handover_required",
        "clarification_required",
        "authorized_plan_id",
        "descriptor_digest",
        "satisfied_fact_ids",
        "merchant_evidence_verified",
        "policy_identity",
        "policy_revision"
      ]
    },
    "DeterministicChatResponse": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "schema_version": {
          "const": "chatto.local.v1"
        },
        "execution_id": {
          "$ref": "#/$defs/Uuid"
        },
        "request_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "merchant_id": {
          "$ref": "#/$defs/Uuid"
        },
        "customer_id": {
          "$ref": "#/$defs/Uuid"
        },
        "conversation_id": {
          "$ref": "#/$defs/Uuid"
        },
        "message_id": {
          "$ref": "#/$defs/Uuid"
        },
        "channel_id": {
          "$ref": "#/$defs/Uuid"
        },
        "response_class": {
          "const": "deterministic"
        },
        "intent": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "decision": {
          "enum": [
            "answer",
            "clarify",
            "handover"
          ]
        },
        "reason_code": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100
        },
        "reply": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "text": {
              "type": "string",
              "minLength": 1,
              "maxLength": 4500
            },
            "confidence": {
              "enum": [
                0,
                1
              ]
            }
          },
          "required": [
            "text",
            "confidence"
          ]
        },
        "confidence": {
          "$ref": "#/$defs/Confidence"
        },
        "guardrails": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Guard"
          },
          "minItems": 1,
          "maxItems": 10
        },
        "sources": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Source"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "claims": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Claim"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "generation": {
          "$ref": "#/$defs/Generation"
        },
        "actions": {
          "type": "array",
          "items": {
            "type": "object"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "handover_required": {
          "type": "boolean"
        },
        "clarification_required": {
          "type": "boolean"
        },
        "authorized_plan_id": {
          "const": null
        },
        "descriptor_digest": {
          "const": null
        },
        "satisfied_fact_ids": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/LocalId"
          },
          "minItems": 0,
          "maxItems": 0
        },
        "merchant_evidence_verified": {
          "const": false
        },
        "policy_identity": {
          "$ref": "#/$defs/Hash"
        },
        "policy_revision": {
          "$ref": "#/$defs/Revision"
        }
      },
      "required": [
        "schema_version",
        "execution_id",
        "request_id",
        "merchant_id",
        "customer_id",
        "conversation_id",
        "message_id",
        "channel_id",
        "response_class",
        "intent",
        "decision",
        "reason_code",
        "reply",
        "confidence",
        "guardrails",
        "sources",
        "claims",
        "generation",
        "actions",
        "handover_required",
        "clarification_required",
        "authorized_plan_id",
        "descriptor_digest",
        "satisfied_fact_ids",
        "merchant_evidence_verified",
        "policy_identity",
        "policy_revision"
      ]
    },
    "TransportHeaders": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "x-request-id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 128
        },
        "x-merchant-id": {
          "$ref": "#/$defs/Uuid"
        },
        "x-ai-execution-id": {
          "$ref": "#/$defs/Uuid"
        },
        "x-ai-execution-capability": {
          "type": "string",
          "minLength": 1,
          "maxLength": 43,
          "pattern": "^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$"
        },
        "x-ai-owner-fence": {
          "$ref": "#/$defs/Uuid"
        },
        "x-ai-worker-id": {
          "$ref": "#/$defs/LocalId"
        }
      },
      "required": [
        "x-request-id",
        "x-merchant-id",
        "x-ai-execution-id",
        "x-ai-execution-capability",
        "x-ai-owner-fence",
        "x-ai-worker-id"
      ]
    }
  }
}
```

## Historical Phase 2 draft (AI sections superseded)

# Phase 2 Draft API Contract

## Auth

- `GET /auth/google` (sign-up and login)
- `GET /auth/google/callback`
- `POST /auth/logout`
- `GET /auth/profile`

## Merchant

- `GET /merchants`
- `POST /merchants`
- `GET /merchants/:id`
- `PATCH /merchants/:id`

## Users

- `GET /users`
- `POST /users`
- `GET /users/:id`
- `PATCH /users/:id`

## Products

- `GET /products`
- `POST /products`
- `GET /products/:id`
- `PATCH /products/:id`
- `GET /product-variants`
- `GET /product-images`

## FAQ or Knowledge

- `GET /knowledge-base-documents`
- `POST /knowledge-base-documents`
- `GET /knowledge-base-documents/:id`
- `PATCH /knowledge-base-documents/:id`
- `GET /vector-documents`

## Channels

- `GET /platforms`
- `GET /channels`
- `POST /channels`
- `PATCH /channels/:id`

## LINE Webhook

- `POST /webhooks/line`
- `GET /line-webhook-events`
- `GET /line-webhook-events/:id`

`POST /webhooks/line` verifies the LINE signature, stores the customer message, calls the MCP AI service, replies to LINE OA, and stores the AI message.

## Conversations

- `GET /customers`
- `GET /conversations`
- `POST /conversations`
- `GET /conversations/:id`
- `PATCH /conversations/:id`

## Messages

- `GET /messages`
- `POST /messages`
- `GET /messages/:id`

## AI

- AI service internal: `GET /mcp/manifest`
- AI service internal: `POST /mcp/chat`
- AI service internal: `POST /mcp/tools/:toolName/call`
- `GET /ai-settings`
- `POST /ai-settings`
- `GET /prompt-versions`
- `GET /ai-action-logs`
- `GET /guardrail-events`
- `GET /customer-memories`

The API AI integration calls the AI service through MCP. These endpoints stay in Phase 2 scaffold scope and do not call real OpenAI, external RAG, order, payment, subscription, or inventory logic.

## Handover

- `GET /handover-tickets`
- `POST /handover-tickets`
- `GET /handover-messages`
- `GET /handover-assignments`

## P1 compatibility clarification

The P producer exports enabled_features.product_qa=true independently of granular capabilities; recommendation and memory project their respective flags. P conservative history gating excludes answerFaq/recommend/compare/related plus price/stock/promotion restrictions, independently of rememberCustomerInterest. P1 preserves this distinction. A canonical SQL knowledge row uses outer Source.source_id with query/row digest and null product/variant IDs; catalog and aggregate identities remain distinct. CLI/provider configuration is injected explicitly; the P1 AI entry does not read private env files. These are technical clarifications, not new merchant policy.

New technical details clarified: MCP scope operation is the closed retained tool/resource enum, not an arbitrary prefix. Aggregate count requires a cardinality unit; sum/avg/min/max require money/quantity. Retrieval routes require factual operations; cross-currency comparison is rejected. Allowed browser origins are exact http/https origins, at most16 and2048 characters each (no wildcard/opaque origins). Rejection avoids operation ambiguity and arbitrary-origin configuration; tests cover each negative. Integer bounds default to safe JSON integers where Part05 had no tighter bound; timestamps have max40 characters. Neither choice changes database stored semantics.

Shared-build child limit clarified to6: provider slots?3 plus independent SQL?1/callback?1/CPU?1. Parent anchors remain?1, cannot be nested and never count as provider work. Every non-anchor kind may reference the build it belongs to, so CPU/callback settlement is not lost behind embedding counts. This is a newly selected representation limit, not permission to change M algorithms; per-kind and combined-provider caps still apply. Regression coverage includes a CPU child alongside an embedding child.
