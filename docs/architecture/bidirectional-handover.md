# Bidirectional conversation control

2 December 2026. This extends [Conversation Management](conversation-management.md) and supersedes its waiting-only takeover/manual-return limitation. Existing local-only AI, evidence/RAG rules, model configuration and issue records remain authoritative.

## State and authorization

Existing enums are reused. `HANDOVER_REQUESTED` is the task's conceptual WAITING_HANDOVER.

| Current | Action | Result |
| --- | --- | --- |
| AI_ACTIVE | authorized manual takeover | HUMAN_ACTIVE, assignee=current membership, HUMAN owner |
| HANDOVER_REQUESTED | accept escalation | HUMAN_ACTIVE, existing selected/open cases IN_PROGRESS |
| HUMAN_ACTIVE | confirmed return | AI_ACTIVE, assignee cleared, AI owner |
| RESOLVED with HUMAN owner | explicit confirmed return | AI_ACTIVE only after all active cases finish |
| AI_ACTIVE | existing automatic escalation | HANDOVER_REQUESTED, existing ticket creation |

Manual takeover does not require or create a ticket. Resolving a case remains separate from returning control; it never immediately enables AI. Existing resolved/closed reopening on a subsequent inbound message remains unchanged.

Writes require authenticated active user, active same-store membership, active Owner/Staff role and ACTIVE/TRIAL merchant. Existing assignment rules remain: Staff can claim an available AI/waiting room and cannot steal another agent's active room; Owner can assign through the existing assignment action. Human sending remains assignee-only. Return is allowed to the assigned member or an authorized Owner. A conflicting claim fails; winner retries create no duplicate transition.

## API and revision

Existing `POST /conversations/management/:id/takeover` accepts `{expectedRevision,issueId?}` and now supports AI_ACTIVE. New `POST /conversations/management/:id/return-to-ai` accepts `{expectedRevision}`. Both require the existing web Origin/session cookie checks and merchant query scope. Detail and issue rows expose `controlRevision`; detail permissions include `canReturnToAi`.

Additive migration `20261202000400_conversation_control` adds one nonnegative integer `conversations.control_revision`, default 0. It increments on ownership changes, assignment, final resolution, automatic escalation and lifecycle reopening. It does not replace existing AI execution row versions, channel credential revisions or activation epochs. Expected revision prevents a delayed UI request from applying to a later ownership cycle. Exact immediately completed retries are idempotent; later-cycle stale requests fail 409. Old clients must refresh to use the revision-aware transition contract.

Return fails closed for a blocked customer, any OPEN/ASSIGNED/IN_PROGRESS case in the canonical room/history, disabled merchant AI, incomplete existing activation readiness, a different/unready LINE channel, runtime/reply flags disabled or failed authenticated AI readiness. Cases are never silently resolved/closed to permit return. The active settings row is held for share while changing control. There is no replay, new generation or provider send on return; only the next eligible signed inbound can start AI.

`AiAvailabilityService` calls existing authenticated local `/readiness` with a bounded 2.5-second timeout, fixed allowed local hosts, no redirects, no-store and bounded 4 KiB response. Existing readiness verifies required model tags without generation. Safe finite error codes map to Thai explanations; raw exceptions/provider bodies never reach users.

## Delivery coordination

All transitions follow the existing merchant LINE advisory lock and current membership/merchant/channel/room locking order. They do not stop Ollama or cancel work belonging to other rooms.

The transition fence, scoped to merchant+canonical room:

1. Marks pending webhook work associated through stored inbound message/event identity processed as `control_changed`, including jobs not yet issued to the LLM.
2. Revokes pending live AI authorizations and releases their resources.
3. Suppresses accepted/reserved AI execution delivery and reserved AI/human message metadata.

AI authority issuance now takes the same advisory lock with a fresh Read Committed view. This closes the gap where work could be issued after a takeover committed. Existing authority scope checks require a live `ai_started` event; old jobs cannot be reissued after return. Existing policy/evidence/activation checks at reservation and final delivery remain. `ownedJob` also rejects processed events before outbound reservation/provider I/O.

Human delivery rechecks persisted reservation state and captured control revision at the existing final runtime lock, in addition to membership/assignee/channel state. A human reservation from before return remains suppressed even after another takeover restores HUMAN_ACTIVE. The error path cannot overwrite a suppressed reservation with unknown metadata.

A LINE call already dispatched while holding the runtime lock finishes/reconciles its real result before a control change can commit. It cannot be recalled. Timeout/crash remains uncertain and is not automatically retried. Correctness relies on authorization/fences and delivery locking, not on stopping an in-progress model computation.

## History and audit

Existing canonical history keeps the same identity and includes customer text, delivered AI and **delivered HUMAN_AGENT** messages. Human entries map to existing `human_agent` contract type. Rejected/reserved/suppressed/unknown human text, internal system events and private notes are excluded. Existing history permissions and eight-message window remain; QaEngine still truncates context entries to 500 characters. History is untrusted reference context, never merchant factual evidence.

Planner/retrieval/SQL/RAG/evidence algorithms and Qwen3.5:9b/BGE-M3 configuration are unchanged. A test feeds a human-selected product/color/size to the existing planner and verifies that the current catalog price, rather than an old price in chat, supplies the answer. This is deterministic transport simulation, not a real model accuracy claim.

Real SYSTEM_EVENT messages persist manual/accepted takeover and return. Control metadata records merchant, conversation, previous/new state, actor user, reason and resulting revision; the message records timestamp. Manual takeover is distinct from automatic escalation's existing ticket/AI action evidence. Internal transition events are not sent to LINE or added to AI context. Existing assignment/ticket audits remain intact.

## Shared UI

`ConversationControl` is used by All Chat and Dashboard mini-chat. Backend permissions determine buttons; the composer changes only after authoritative queries refresh. Return uses a native modal dialog with the requested title/description, cancel/confirm, focus behavior and loading state. Opening it captures the expected revision so a concurrent assignment cannot silently confirm against a newer state.

The existing five-second scoped polling and mutation invalidation refresh full chat, mini-chat, lists, issue views, counts and readiness. Issue rows pass their revision when accepting a case. No separate frontend ownership store is introduced. Cross-store/session changes retain existing cache isolation and hide old data.

See [implementation report and verification](../validation/bidirectional-handover.md).
