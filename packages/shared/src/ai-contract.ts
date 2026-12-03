// P1: Part05 shapes amended by Part06 AR01-AR08 and the selected wire specification.
// Pure validation only. Never authenticates a caller or authorizes work.
import { z } from "zod";

export const CONTRACT_VERSION = "chatto.local.v1" as const;
export const MAX_BODY_BYTES = 5 * 1024 * 1024;
const encoder = new TextEncoder();
function wellFormed(v: string): boolean { return new TextDecoder().decode(encoder.encode(v)) === v; }
function unique(v: readonly unknown[]): boolean { return new Set(v.map(x => canonicalJson(x))).size === v.length; }

export const UuidSchema = z.string().regex(new RegExp("^[0-9a-f-]{36}$")).uuid().refine(wellFormed, 'Invalid Unicode');
export type Uuid = z.infer<typeof UuidSchema>;

export const HashSchema = z.string().regex(new RegExp("^[a-f0-9]{64}$")).refine(wellFormed, 'Invalid Unicode');
export type Hash = z.infer<typeof HashSchema>;

export const TimeSchema = z.number().finite().int().min(0).max(8640000000000000);
export type Time = z.infer<typeof TimeSchema>;

export const TimestampSchema = z.string().max(40).datetime({ offset: true }).refine(wellFormed, 'Invalid Unicode');
export type Timestamp = z.infer<typeof TimestampSchema>;

export const DecimalNumberSchema = z.number().finite().min(-9999999999.99).max(9999999999.99);
export type DecimalNumber = z.infer<typeof DecimalNumberSchema>;

export const CapabilitiesSchema = z.strictObject({
  "recommendProducts": z.boolean(),
  "checkStock": z.boolean(),
  "compareProducts": z.boolean(),
  "answerFaq": z.boolean(),
  "showPrices": z.boolean(),
  "rememberCustomerInterest": z.boolean(),
  "showPromotions": z.boolean(),
  "recommendRelatedProducts": z.boolean()
});
export type Capabilities = z.infer<typeof CapabilitiesSchema>;

export const RuleSchema = z.strictObject({
  "id": UuidSchema.optional(),
  "text": z.string().min(1).max(500).refine(wellFormed, 'Invalid Unicode'),
  "sortOrder": z.number().finite().int().min(0).max(19)
});
export type Rule = z.infer<typeof RuleSchema>;

const ProfileShapeSchema = z.strictObject({
  "assistantName": z.string().min(1).max(80).refine(wellFormed, 'Invalid Unicode'),
  "pronoun": z.string().min(0).max(80).refine(wellFormed, 'Invalid Unicode'),
  "tone": z.enum(["friendly","polite","professional","concise"]),
  "language": z.enum(["th","en"]),
  "useEmoji": z.boolean(),
  "responseLength": z.enum(["short","medium","detailed"]),
  "capabilities": CapabilitiesSchema,
  "rules": z.array(RuleSchema).min(0).max(20),
  "fallbackBehavior": z.enum(["notify_and_handoff","handoff_immediately","general_knowledge"])
});
export const ProfileSchema = ProfileShapeSchema.superRefine((value, ctx) => {
  check(ctx, nonblank(value.assistantName) && value.rules.every(rule => nonblank(rule.text)), "Blank normalized profile text");
  check(ctx, unique(value.rules.map(rule => rule.sortOrder)) && unique(value.rules.filter(rule => rule.id).map(rule => rule.id)), "Duplicate rule identity/order");
});
export type Profile = z.infer<typeof ProfileSchema>;

const RevisionShapeSchema = z.string().min(1).max(19).regex(new RegExp("^(0|[1-9][0-9]*)$")).refine(wellFormed, 'Invalid Unicode');
export const RevisionSchema = RevisionShapeSchema.superRefine(refineRevision);
export type Revision = z.infer<typeof RevisionSchema>;

export const PolicySchema = z.strictObject({
  "identity": HashSchema,
  "mode": z.literal("conservative-v1"),
  "denied": z.boolean(),
  "allowed_operations": z.array(z.enum(["knowledge.version","knowledge.snapshot","knowledge.query","evidence.use","execution.checkpoint","general.generate","tool.classify_intent","tool.build_context","tool.retrieve_knowledge","tool.load_customer_memory","tool.evaluate_guardrails","tool.draft_mock_reply","tool.evaluate_reply","tool.create_embedding","tool.calculate_confidence","tool.validate_output","resource.guardrail_policy","resource.handover_policy","resource.merchant_profile","resource.knowledge_documents","resource.vector_documents"])).min(0).max(21).refine(unique, 'Duplicate value'),
  "disabled_capabilities": z.array(z.enum(["recommendProducts","checkStock","compareProducts","answerFaq","showPrices","rememberCustomerInterest","showPromotions","recommendRelatedProducts"])).min(0).max(8).refine(unique, 'Duplicate value'),
  "allows_product_evidence": z.boolean(),
  "allows_knowledge_evidence": z.boolean(),
  "allows_history": z.boolean(),
  "general_knowledge_allowed": z.boolean(),
  "revision": RevisionSchema
});
export type Policy = z.infer<typeof PolicySchema>;

const SettingsShapeSchema = z.strictObject({
  "merchant_id": UuidSchema,
  "store_name": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "bot_name": z.string().min(1).max(80).refine(wellFormed, 'Invalid Unicode'),
  "default_language": z.enum(["th","en"]),
  "ai_tone": z.enum(["friendly","polite","professional","concise"]),
  "rules": z.array(z.string().min(1).max(500).refine(wellFormed, 'Invalid Unicode')).min(0).max(20),
  "enabled_features": z.strictObject({
  "product_qa": z.boolean(),
  "recommendation": z.boolean(),
  "checkout": z.literal(false),
  "memory": z.boolean(),
  "human_handover": z.literal(true)
}),
  "ai_profile": ProfileSchema
});
export const SettingsSchema = SettingsShapeSchema.superRefine(refineSettings);
export type Settings = z.infer<typeof SettingsSchema>;

export const HistorySchema = z.strictObject({
  "id": UuidSchema,
  "sender_type": z.enum(["customer","ai","human_agent","system"]),
  "content": z.string().min(1).max(12000).refine(wellFormed, 'Invalid Unicode'),
  "created_at": TimestampSchema,
  "decision": z.union([z.literal("answer"),z.literal("clarify"),z.literal("handover"),z.literal(null)]),
  "response_class": z.union([z.literal("merchant_qa"),z.literal("general_knowledge"),z.literal("deterministic"),z.literal(null)])
});
export type History = z.infer<typeof HistorySchema>;

export const LocalIdSchema = z.string().min(1).max(64).regex(new RegExp("^[A-Za-z0-9][A-Za-z0-9._-]*$")).refine(wellFormed, 'Invalid Unicode');
export type LocalId = z.infer<typeof LocalIdSchema>;

export const RuntimeOwnerSchema = z.strictObject({
  "runtime_id": LocalIdSchema,
  "runtime_epoch": UuidSchema,
  "execution_id": UuidSchema,
  "worker_id": LocalIdSchema,
  "owner_fence": UuidSchema
});
export type RuntimeOwner = z.infer<typeof RuntimeOwnerSchema>;

const ExecutionShapeSchema = z.strictObject({
  "id": UuidSchema,
  "deadline_at_ms": TimeSchema,
  "decision_deadline_at_ms": TimeSchema,
  "delivery_deadline_at_ms": TimeSchema,
  "activation_epoch": TimestampSchema,
  "credential_revision": z.number().finite().int().min(1).max(2147483647),
  "policy_identity": HashSchema,
  "request_digest": HashSchema,
  "purpose": z.literal("chat_line"),
  "policy_revision": RevisionSchema,
  "owner": RuntimeOwnerSchema
});
export const ExecutionSchema = ExecutionShapeSchema.superRefine(refineExecution);
export type Execution = z.infer<typeof ExecutionSchema>;

const MerchantChatRequestShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "request_id": z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),
  "merchant_id": UuidSchema,
  "channel": z.literal("line"),
  "channel_id": UuidSchema,
  "conversation_id": UuidSchema,
  "customer": z.strictObject({
  "id": UuidSchema,
  "display_name": z.string().min(0).max(255).refine(wellFormed, 'Invalid Unicode').optional()
}),
  "message": z.strictObject({
  "id": UuidSchema,
  "text": z.string().min(1).max(10000).refine(wellFormed, 'Invalid Unicode'),
  "timestamp": TimestampSchema
}),
  "ai_options": z.strictObject({
  "backend_retrieval": z.literal(true),
  "language": z.enum(["th","en"]),
  "top_k": z.literal(5),
  "response_class": z.literal("merchant_qa")
}),
  "execution": ExecutionSchema,
  "policy": PolicySchema,
  "ai_context": z.strictObject({
  "policy_denied": z.boolean(),
  "vector_sync_allowed": z.literal(false),
  "merchant_settings": SettingsSchema,
  "conversation_history": z.array(HistorySchema).min(0).max(12),
  // Request-bound, backend calculated facts. Never stored in vector caches.
  "business_hours": z.strictObject({
    text: z.string().min(1).max(1200), knowledge_version: RevisionSchema,
    evaluated_at: TimestampSchema,
  }).optional()
}),
  "purpose": z.literal("chat_line"),
  "response_class": z.literal("merchant_qa")
});
export const MerchantChatRequestSchema = MerchantChatRequestShapeSchema.superRefine(refineMerchantChatRequest);
export type MerchantChatRequest = z.infer<typeof MerchantChatRequestSchema>;

// Playground uses the same QA engine with explicit test identity, never synthetic LINE credentials.
const PlaygroundChatRequestShapeSchema = z.strictObject({
  schema_version: z.literal(CONTRACT_VERSION), purpose: z.literal("ai_playground"),
  request_id: UuidSchema, merchant_id: UuidSchema, conversation_id: UuidSchema,
  message: z.strictObject({id:UuidSchema,text:z.string().trim().min(1).max(2500).refine(wellFormed),timestamp:TimestampSchema}),
  ai_options: MerchantChatRequestShapeSchema.shape.ai_options,
  policy: PolicySchema, ai_context: MerchantChatRequestShapeSchema.shape.ai_context,
  execution: z.strictObject({id:UuidSchema,deadline_at_ms:TimeSchema,policy_identity:HashSchema,
    policy_revision:RevisionSchema,request_digest:HashSchema,purpose:z.literal("ai_playground"),owner:RuntimeOwnerSchema}),
  response_class:z.literal("merchant_qa"),
});
export const PlaygroundChatRequestSchema=PlaygroundChatRequestShapeSchema.superRefine((v,ctx)=>{
  chatCommon(v,ctx);refineMerchantContext(v,ctx);
  check(ctx,v.execution.id===v.execution.owner.execution_id,"Execution owner mismatch");
  check(ctx,v.request_id===v.message.id&&v.execution.owner.runtime_id==="chatto-playground"&&v.execution.owner.worker_id==="playground","Test runtime binding mismatch");
});
export type PlaygroundChatRequest=z.infer<typeof PlaygroundChatRequestSchema>;
export type LocalQaRequest=MerchantChatRequest|PlaygroundChatRequest;

export const SafeGeneralContextSchema = z.strictObject({
  "question": z.string().min(1).max(10000).refine(wellFormed, 'Invalid Unicode'),
  "language": z.enum(["th","en"]),
  "tone": z.enum(["friendly","polite","professional","concise"]),
  "responseLength": z.enum(["short","medium","detailed"]),
  "useEmoji": z.boolean()
});
export type SafeGeneralContext = z.infer<typeof SafeGeneralContextSchema>;

const GeneralChatRequestShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "request_id": z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),
  "merchant_id": UuidSchema,
  "channel": z.literal("line"),
  "channel_id": UuidSchema,
  "conversation_id": UuidSchema,
  "customer": z.strictObject({
  "id": UuidSchema,
  "display_name": z.string().min(0).max(255).refine(wellFormed, 'Invalid Unicode').optional()
}),
  "message": z.strictObject({
  "id": UuidSchema,
  "text": z.string().min(1).max(10000).refine(wellFormed, 'Invalid Unicode'),
  "timestamp": TimestampSchema
}),
  "ai_options": z.strictObject({
  "backend_retrieval": z.literal(true),
  "language": z.enum(["th","en"]),
  "top_k": z.literal(5),
  "response_class": z.literal("general_knowledge")
}),
  "execution": ExecutionSchema,
  "policy": PolicySchema,
  "ai_context": SafeGeneralContextSchema,
  "purpose": z.literal("chat_line"),
  "response_class": z.literal("general_knowledge")
});
export const GeneralChatRequestSchema = GeneralChatRequestShapeSchema.superRefine(refineGeneralChatRequest);
export type GeneralChatRequest = z.infer<typeof GeneralChatRequestSchema>;

export const ChatRequestSchema = z.discriminatedUnion("response_class", [MerchantChatRequestSchema,GeneralChatRequestSchema]);
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const GuardSchema = z.strictObject({
  "allowed": z.boolean(),
  "severity": z.enum(["low","medium","high"]),
  "stage": z.enum(["input","context","output"]),
  "reasons": z.array(z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode')).min(0).max(20),
  "requires_handover": z.boolean()
});
export type Guard = z.infer<typeof GuardSchema>;

export const ConfidenceSchema = z.strictObject({
  "semantics": z.literal("acceptance_gate"),
  "score": z.union([z.literal(0),z.literal(1)]),
  "threshold": z.literal(0.65),
  "level": z.enum(["high","low"]),
  "decision": z.enum(["answer","clarify","handover"]),
  "reasons": z.array(z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode')).min(0).max(20),
  "signals": z.strictObject({
  "intent": z.number().finite().min(0).max(1),
  "evidence": z.number().finite().min(0).max(1),
  "source_count": z.number().finite().int().min(0).max(10)
})
});
export type Confidence = z.infer<typeof ConfidenceSchema>;

const EvidenceSpanShapeSchema = z.strictObject({
  "encoding": z.literal("utf8"),
  "start": z.number().finite().int().min(0).max(800000),
  "end": z.number().finite().int().min(0).max(800000),
  "text": z.string().min(1).max(2000).refine(wellFormed, 'Invalid Unicode')
});
export const EvidenceSpanSchema = EvidenceSpanShapeSchema.superRefine(refineEvidenceSpan);
export type EvidenceSpan = z.infer<typeof EvidenceSpanSchema>;

export const ProseProvenanceSchema = z.strictObject({
  "kind": z.literal("original_span"),
  "source_field_identity": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "builder_version": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "chunker_version": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "original_source_hash": HashSchema,
  "normalized_chunk_hash": HashSchema,
  "chunk_id": UuidSchema,
  "original_spans": z.array(EvidenceSpanSchema).min(1).max(6),
  "normalized_spans": z.array(EvidenceSpanSchema).min(1).max(6)
});
export type ProseProvenance = z.infer<typeof ProseProvenanceSchema>;

const CanonicalRowIdentityShapeSchema = z.strictObject({
  "query_id": UuidSchema,
  "product_id": z.union([UuidSchema,z.null()]),
  "variant_id": z.union([UuidSchema,z.null()]),
  "aggregate": z.enum(["none","count","sum","avg","min","max"]),
  "group_fields": z.array(z.string().min(1).max(63).refine(wellFormed, 'Invalid Unicode')).min(0).max(14).refine(unique, 'Duplicate value'),
  "filter_digest": HashSchema,
  "currency_scope": z.array(z.string().min(1).max(10).refine(wellFormed, 'Invalid Unicode')).min(0).max(50).refine(unique, 'Duplicate value'),
  "row_digest": HashSchema
});
export const CanonicalRowIdentitySchema = CanonicalRowIdentityShapeSchema.superRefine(refineCanonicalRowIdentity);
export type CanonicalRowIdentity = z.infer<typeof CanonicalRowIdentitySchema>;

export const RowProvenanceSchema = z.strictObject({
  "kind": z.literal("canonical_row"),
  "canonical_row_identity": CanonicalRowIdentitySchema
});
export type RowProvenance = z.infer<typeof RowProvenanceSchema>;

const SourceShapeSchema = z.strictObject({
  "ref": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "receipt_id": UuidSchema,
  "merchant_id": UuidSchema,
  "source_type": z.enum(["product","product_variant","faq","shipping_policy","payment_policy","return_policy","store_info","custom","knowledge_base","knowledge","sql"]),
  "source_id": z.union([UuidSchema,z.null()]),
  "product_id": z.union([UuidSchema,z.null()]),
  "variant_id": z.union([UuidSchema,z.null()]),
  "title": z.string().min(0).max(255).refine(wellFormed, 'Invalid Unicode'),
  "origin": z.enum(["rag","sql"]),
  "knowledge_version": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "snapshot_id": z.union([UuidSchema,z.null()]),
  "content_hash": HashSchema,
  "execution_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema,
  "observed_at": TimestampSchema,
  "provenance": z.discriminatedUnion("kind", [ProseProvenanceSchema,RowProvenanceSchema])
});
export const SourceSchema = SourceShapeSchema.superRefine(refineSource);
export type Source = z.infer<typeof SourceSchema>;

const ClaimShapeSchema = z.strictObject({
  "source_ref": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "kind": z.enum(["exact_span","canonical_row"]),
  "quote": z.string().min(1).max(2000).refine(wellFormed, 'Invalid Unicode'),
  "required_fact_ids": z.array(LocalIdSchema).min(1).max(32).refine(unique, 'Duplicate value'),
  "original_span": z.union([EvidenceSpanSchema,z.null()]),
  "normalized_span": z.union([EvidenceSpanSchema,z.null()])
});
export const ClaimSchema = ClaimShapeSchema.superRefine(refineClaim);
export type Claim = z.infer<typeof ClaimSchema>;

export const GenerationSchema = z.strictObject({
  "provider": z.literal("ollama"),
  "model": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "used_external_provider": z.literal(false),
  "inference_location": z.literal("local"),
  "model_call_count": z.number().finite().int().min(0).max(4),
  "fallback_used": z.boolean(),
  "fallback_reason": z.union([z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "latency_ms": z.number().finite().int().min(0).max(3600000),
  "timed_out": z.boolean(),
  "stages": z.array(z.strictObject({
  "stage": z.enum(["authorize","planner","snapshot","document_embedding","query_embedding","sql","selector","repair","render","general"]),
  "latency_ms": z.number().finite().int().min(0).max(3600000),
  "outcome": z.enum(["completed","skipped","timed_out","cancelled","failed"])
})).min(0).max(20)
});
export type Generation = z.infer<typeof GenerationSchema>;

const MerchantChatResponseShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "request_id": z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),
  "merchant_id": UuidSchema,
  "customer_id": UuidSchema,
  "conversation_id": UuidSchema,
  "message_id": UuidSchema,
  "channel_id": UuidSchema,
  "response_class": z.literal("merchant_qa"),
  "intent": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "decision": z.enum(["answer","clarify","handover"]),
  "reason_code": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "reply": z.strictObject({
  "text": z.string().min(1).max(4500).refine(wellFormed, 'Invalid Unicode'),
  "confidence": z.union([z.literal(0),z.literal(1)])
}),
  "confidence": ConfidenceSchema,
  "guardrails": z.array(GuardSchema).min(1).max(10),
  "sources": z.array(SourceSchema).min(0).max(10),
  "claims": z.array(ClaimSchema).min(0).max(6),
  "generation": GenerationSchema,
  "actions": z.array(z.strictObject({})).min(0).max(0),
  "handover_required": z.boolean(),
  "clarification_required": z.boolean(),
  "authorized_plan_id": z.union([UuidSchema,z.null()]),
  "descriptor_digest": z.union([HashSchema,z.null()]),
  "satisfied_fact_ids": z.array(LocalIdSchema).min(0).max(32).refine(unique, 'Duplicate value'),
  "merchant_evidence_verified": z.boolean(),
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema
});
export const MerchantChatResponseSchema = MerchantChatResponseShapeSchema.superRefine(refineMerchantChatResponse);
export type MerchantChatResponse = z.infer<typeof MerchantChatResponseSchema>;

const GeneralChatResponseShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "request_id": z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),
  "merchant_id": UuidSchema,
  "customer_id": UuidSchema,
  "conversation_id": UuidSchema,
  "message_id": UuidSchema,
  "channel_id": UuidSchema,
  "response_class": z.literal("general_knowledge"),
  "intent": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "decision": z.enum(["answer","clarify","handover"]),
  "reason_code": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "reply": z.strictObject({
  "text": z.string().min(1).max(4500).refine(wellFormed, 'Invalid Unicode'),
  "confidence": z.union([z.literal(0),z.literal(1)])
}),
  "confidence": ConfidenceSchema,
  "guardrails": z.array(GuardSchema).min(1).max(10),
  "sources": z.array(SourceSchema).min(0).max(0),
  "claims": z.array(ClaimSchema).min(0).max(0),
  "generation": GenerationSchema,
  "actions": z.array(z.strictObject({})).min(0).max(0),
  "handover_required": z.boolean(),
  "clarification_required": z.boolean(),
  "authorized_plan_id": z.literal(null),
  "descriptor_digest": z.literal(null),
  "satisfied_fact_ids": z.array(LocalIdSchema).min(0).max(0),
  "merchant_evidence_verified": z.literal(false),
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema
});
export const GeneralChatResponseSchema = GeneralChatResponseShapeSchema.superRefine(refineGeneralChatResponse);
export type GeneralChatResponse = z.infer<typeof GeneralChatResponseSchema>;

const DeterministicChatResponseShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "request_id": z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),
  "merchant_id": UuidSchema,
  "customer_id": UuidSchema,
  "conversation_id": UuidSchema,
  "message_id": UuidSchema,
  "channel_id": UuidSchema,
  "response_class": z.literal("deterministic"),
  "intent": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "decision": z.enum(["answer","clarify","handover"]),
  "reason_code": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "reply": z.strictObject({
  "text": z.string().min(1).max(4500).refine(wellFormed, 'Invalid Unicode'),
  "confidence": z.union([z.literal(0),z.literal(1)])
}),
  "confidence": ConfidenceSchema,
  "guardrails": z.array(GuardSchema).min(1).max(10),
  "sources": z.array(SourceSchema).min(0).max(0),
  "claims": z.array(ClaimSchema).min(0).max(0),
  "generation": GenerationSchema,
  "actions": z.array(z.strictObject({})).min(0).max(0),
  "handover_required": z.boolean(),
  "clarification_required": z.boolean(),
  "authorized_plan_id": z.literal(null),
  "descriptor_digest": z.literal(null),
  "satisfied_fact_ids": z.array(LocalIdSchema).min(0).max(0),
  "merchant_evidence_verified": z.literal(false),
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema
});
export const DeterministicChatResponseSchema = DeterministicChatResponseShapeSchema.superRefine(refineDeterministicChatResponse);
export type DeterministicChatResponse = z.infer<typeof DeterministicChatResponseSchema>;

export const ChatResponseSchema = z.discriminatedUnion("response_class", [MerchantChatResponseSchema,GeneralChatResponseSchema,DeterministicChatResponseSchema]);
export type ChatResponse = z.infer<typeof ChatResponseSchema>;

export const ScopeQuerySchema = z.strictObject({
  "merchant_id": UuidSchema,
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema
});
export type ScopeQuery = z.infer<typeof ScopeQuerySchema>;

export const SnapshotRequestSchema = z.strictObject({
  "merchant_id": UuidSchema,
  "snapshot_id": UuidSchema,
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema
});
export type SnapshotRequest = z.infer<typeof SnapshotRequestSchema>;

export const VersionResponseSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "merchant_id": UuidSchema,
  "policy_identity": HashSchema,
  "revision": RevisionSchema,
  "version": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "snapshot_id": UuidSchema,
  "updated_at": z.union([TimestampSchema,z.null()]),
  "execution_id": UuidSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema
});
export type VersionResponse = z.infer<typeof VersionResponseSchema>;

const VariantShapeSchema = z.strictObject({
  "id": UuidSchema,
  "product_id": UuidSchema,
  "variant_name": z.string().min(0).max(255).refine(wellFormed, 'Invalid Unicode'),
  "sku": z.union([z.string().min(0).max(100).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "color": z.union([z.string().min(0).max(100).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "size": z.union([z.string().min(0).max(100).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "price": z.union([DecimalNumberSchema,z.null()]),
  "currency": z.union([z.string().min(1).max(10).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "stock_known": z.boolean(),
  "stock_qty": z.union([z.number().finite().int().min(-9007199254740991).max(9007199254740991),z.null()]),
  "reserved_qty": z.union([z.number().finite().int().min(-9007199254740991).max(9007199254740991),z.null()]),
  "available_qty": z.union([z.number().finite().int().min(0).max(9007199254740991),z.null()]),
  "low_stock_threshold": z.union([z.number().finite().int().min(-9007199254740991).max(9007199254740991),z.null()]),
  "status": z.literal("active")
});
export const VariantSchema = VariantShapeSchema.superRefine(refineVariant);
export type Variant = z.infer<typeof VariantSchema>;

export const ProductSchema = z.strictObject({
  "id": UuidSchema,
  "merchant_id": UuidSchema,
  "name": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "description": z.union([z.string().min(0).max(200000).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "category": z.union([z.string().min(0).max(255).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "brand": z.union([z.string().min(0).max(255).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "price": z.union([DecimalNumberSchema,z.null()]),
  "currency": z.union([z.string().min(1).max(10).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "image_urls": z.array(z.string().min(1).max(2048).refine(wellFormed, 'Invalid Unicode')).min(0).max(100),
  "status": z.literal("active"),
  "variants": z.array(VariantSchema).min(0).max(500),
  "updated_at": TimestampSchema
});
export type Product = z.infer<typeof ProductSchema>;

export const KnowledgeSchema = z.strictObject({
  "id": UuidSchema,
  "merchant_id": UuidSchema,
  "type": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "title": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "content": z.string().min(1).max(200000).refine(wellFormed, 'Invalid Unicode'),
  "status": z.literal("active"),
  "updated_at": TimestampSchema
});
export type Knowledge = z.infer<typeof KnowledgeSchema>;

// Private LINE QA runtime wire. The full planning/control contract below is
// reserved for clients that need separately authorized plans and receipts.
export const LocalQaAuthorizeSchema = z.strictObject({ request_digest: HashSchema });
export const LocalQaAuthorizationSchema = z.strictObject({ authorized: z.literal(true) });
export const LocalQaVersionRequestSchema = z.strictObject({});
const LocalQaKnowledgeVersionSchema = z.string().min(1).max(255);
export const LocalQaVersionSchema = z.strictObject({
  merchant_id: UuidSchema,
  version: LocalQaKnowledgeVersionSchema,
});
export const LocalQaSnapshotRequestSchema = z.strictObject({ version: LocalQaKnowledgeVersionSchema });
export const LocalQaSnapshotSchema = LocalQaVersionSchema.extend({
  products: z.strictObject({ merchant_id: UuidSchema, products: z.array(ProductSchema).max(1000) }),
  knowledge_base: z.strictObject({ merchant_id: UuidSchema, knowledge_base: z.array(KnowledgeSchema).max(1000) }),
}).superRefine((snapshot, ctx) => {
  const tenant = snapshot.merchant_id;
  check(ctx, snapshot.products.merchant_id === tenant && snapshot.knowledge_base.merchant_id === tenant &&
    snapshot.products.products.every(product => product.merchant_id === tenant &&
      product.variants.every(variant => variant.product_id === product.id)) &&
    snapshot.knowledge_base.knowledge_base.every(document => document.merchant_id === tenant), "Snapshot tenant mismatch");
  withinBody(snapshot, ctx);
});
export const LocalQaQueryRequestSchema = z.strictObject({ sql: z.string().trim().min(1).max(4000), version: LocalQaKnowledgeVersionSchema });
const LocalQaColumnSchema = z.string().min(1).max(64).regex(/^[a-z][a-z0-9_]*$/);
export const LocalQaQuerySchema = z.strictObject({
  merchant_id: UuidSchema,
  version: LocalQaKnowledgeVersionSchema,
  columns: z.array(LocalQaColumnSchema).max(24).refine(unique, "Duplicate columns"),
  rows: z.array(z.record(LocalQaColumnSchema, z.union([z.string().max(200000), z.number().finite(), z.boolean(), z.null()]))).max(50),
  truncated: z.boolean(),
}).superRefine((result, ctx) => {
  check(ctx, result.rows.every(row => sameSet(Object.keys(row), result.columns)), "Query column mismatch");
  withinBody(result, ctx);
});
export const LocalQaResponseSchema = z.strictObject({
  schema_version: z.literal("chatto.local.qa.v1"),
  execution_id: UuidSchema,
  request_id: z.string().min(1).max(128),
  merchant_id: UuidSchema,
  conversation_id: UuidSchema,
  message_id: UuidSchema,
  knowledge_version: LocalQaKnowledgeVersionSchema.nullable(),
  decision: z.enum(["answer", "clarify", "handover"]),
  route: z.enum(["rag", "sql", "hybrid", "clarify"]),
  reply: z.strictObject({ text: z.string().trim().min(1).max(4500).refine(wellFormed), confidence: z.union([z.literal(0), z.literal(1)]) }),
  reason_code: LocalIdSchema,
  generation: z.strictObject({
    provider: z.literal("ollama"), model: z.literal("qwen3.5:9b"),
    latency_ms: z.number().int().min(0).max(3600000), fallback_used: z.boolean(),
  }),
  evidence: z.array(z.strictObject({ source_id: z.string().min(1).max(160), quote: z.string().min(1).max(2400).refine(wellFormed) })).max(6),
}).superRefine((response, ctx) => {
  const answered = response.decision === "answer";
  check(ctx, answered === (response.reply.confidence === 1) && answered === (response.evidence.length > 0) &&
    answered === (response.knowledge_version !== null) &&
    (!answered || response.route !== "clarify"), "Reply evidence mismatch");
});
export type LocalQaResponse = z.infer<typeof LocalQaResponseSchema>;

const OriginalDocumentShapeSchema = z.strictObject({
  "document_id": UuidSchema,
  "merchant_id": UuidSchema,
  "source_type": z.enum(["product","product_variant","faq","shipping_policy","payment_policy","return_policy","store_info","custom","knowledge_base","knowledge","sql"]),
  "source_id": UuidSchema,
  "source_field_identity": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "builder_version": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "chunker_version": z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),
  "original_source_text": z.string().min(1).max(200000).refine(wellFormed, 'Invalid Unicode'),
  "original_source_hash": HashSchema,
  "normalized_chunks": z.array(z.strictObject({
  "chunk_id": UuidSchema,
  "normalized_retrieval_text": z.string().min(1).max(2400).refine(wellFormed, 'Invalid Unicode'),
  "normalized_chunk_hash": HashSchema
})).min(0).max(5000)
});
export const OriginalDocumentSchema = OriginalDocumentShapeSchema.superRefine(refineOriginalDocument);
export type OriginalDocument = z.infer<typeof OriginalDocumentSchema>;

const SnapshotResponseShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "merchant_id": UuidSchema,
  "policy_identity": HashSchema,
  "version": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "snapshot_id": UuidSchema,
  "content_hash": HashSchema,
  "complete": z.literal(true),
  "products": z.strictObject({
  "merchant_id": UuidSchema,
  "products": z.array(ProductSchema).min(0).max(1000)
}),
  "knowledge_base": z.strictObject({
  "merchant_id": UuidSchema,
  "knowledge_base": z.array(KnowledgeSchema).min(0).max(1000)
}),
  "execution_id": UuidSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema,
  "original_documents": z.array(OriginalDocumentSchema).min(0).max(5000)
});
export const SnapshotResponseSchema = SnapshotResponseShapeSchema.superRefine(refineSnapshotResponse);
export type SnapshotResponse = z.infer<typeof SnapshotResponseSchema>;

export const SemanticOperationSchema = z.enum(["greeting","catalog.describe","catalog.price","catalog.availability","catalog.count","catalog.aggregate","catalog.recommend","catalog.compare","catalog.related","knowledge.faq","knowledge.policy","knowledge.promotion","memory.context","general.explain","clarify","handover"]);
export type SemanticOperation = z.infer<typeof SemanticOperationSchema>;

const InputSpanShapeSchema = z.strictObject({
  "encoding": z.literal("utf8"),
  "start": z.number().finite().int().min(0).max(40000),
  "end": z.number().finite().int().min(0).max(40000),
  "text": z.string().min(1).max(10000).refine(wellFormed, 'Invalid Unicode')
});
export const InputSpanSchema = InputSpanShapeSchema.superRefine(refineInputSpan);
export type InputSpan = z.infer<typeof InputSpanSchema>;

export const SubquestionSchema = z.strictObject({
  "id": LocalIdSchema,
  "span": InputSpanSchema,
  "operation": SemanticOperationSchema,
  "entity_refs": z.array(LocalIdSchema).min(0).max(16).refine(unique, 'Duplicate value'),
  "required_fact_ids": z.array(LocalIdSchema).min(0).max(32).refine(unique, 'Duplicate value')
});
export type Subquestion = z.infer<typeof SubquestionSchema>;

export const EntityConstraintsSchema = z.strictObject({
  "sku": z.union([z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "color": z.union([z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "size": z.union([z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "brand": z.union([z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),z.null()])
});
export type EntityConstraints = z.infer<typeof EntityConstraintsSchema>;

export const EntityCandidateSchema = z.strictObject({
  "product_id": z.union([UuidSchema,z.null()]),
  "variant_id": z.union([UuidSchema,z.null()]),
  "source_id": z.union([UuidSchema,z.null()])
});
export type EntityCandidate = z.infer<typeof EntityCandidateSchema>;

const EntityBindingShapeSchema = z.strictObject({
  "ref": LocalIdSchema,
  "kind": z.enum(["product","variant","knowledge"]),
  "mention": InputSpanSchema,
  "resolution": z.enum(["unresolved","unique","ambiguous"]),
  "product_id": z.union([UuidSchema,z.null()]),
  "variant_id": z.union([UuidSchema,z.null()]),
  "source_id": z.union([UuidSchema,z.null()]),
  "constraints": EntityConstraintsSchema,
  "candidates": z.array(EntityCandidateSchema).min(0).max(16)
});
export const EntityBindingSchema = EntityBindingShapeSchema.superRefine(refineEntityBinding);
export type EntityBinding = z.infer<typeof EntityBindingSchema>;

const RequiredFactShapeSchema = z.strictObject({
  "id": LocalIdSchema,
  "subquestion_id": LocalIdSchema,
  "domain": z.enum(["catalog","knowledge","general"]),
  "entity_ref": LocalIdSchema.optional(),
  "field": z.enum(["name","description","brand","category","variant_identity","price","currency","available_qty","product_count","variant_count","aggregate_value","policy_text","conditions","exceptions","general_explanation"]),
  "quantifier": z.enum(["single","all","top_n"]),
  "aggregate": z.enum(["none","count","sum","avg","min","max"]),
  "unit": z.enum(["product","variant","catalog_row","knowledge_row","money","quantity","text","general"]).optional(),
  "currency_scope": z.array(z.string().min(1).max(10).refine(wellFormed, 'Invalid Unicode')).min(0).max(50).refine(unique, 'Duplicate value'),
  "completeness_required": z.boolean(),
  "evidence_kind": z.enum(["exact_span","canonical_row","none_general"]),
  "conditions_required": z.array(LocalIdSchema).min(0).max(16).refine(unique, 'Duplicate value')
});
export const RequiredFactSchema = RequiredFactShapeSchema.superRefine(refineRequiredFact);
export type RequiredFact = z.infer<typeof RequiredFactSchema>;

const RequestedScopeShapeSchema = z.strictObject({
  "mode": z.enum(["single","all","top_n"]),
  "entity_refs": z.array(LocalIdSchema).min(0).max(16).refine(unique, 'Duplicate value'),
  "top_n": z.union([z.number().finite().int().min(1).max(50),z.null()]),
  "currency_scope": z.array(z.string().min(1).max(10).refine(wellFormed, 'Invalid Unicode')).min(0).max(50).refine(unique, 'Duplicate value'),
  "completeness_required": z.boolean()
});
export const RequestedScopeSchema = RequestedScopeShapeSchema.superRefine(refineRequestedScope);
export type RequestedScope = z.infer<typeof RequestedScopeSchema>;

const OperationDescriptorShapeSchema = z.strictObject({
  "descriptor_version": z.literal("operation.v1"),
  "plan_id": UuidSchema,
  "question_digest": HashSchema,
  "question_text": z.string().min(1).max(10000).refine(wellFormed, 'Invalid Unicode'),
  "route": z.enum(["rag","sql","hybrid","clarify","general","deterministic"]),
  "operations": z.array(SemanticOperationSchema).min(1).max(8).refine(unique, 'Duplicate value'),
  "subquestions": z.array(SubquestionSchema).min(1).max(8),
  "entity_bindings": z.array(EntityBindingSchema).min(0).max(16),
  "required_facts": z.array(RequiredFactSchema).min(0).max(32),
  "requested_scope": RequestedScopeSchema,
  "sql_digest": HashSchema.optional()
});
export const OperationDescriptorSchema = OperationDescriptorShapeSchema.superRefine(refineOperationDescriptor);
export type OperationDescriptor = z.infer<typeof OperationDescriptorSchema>;

const QueryRequestShapeSchema = z.strictObject({
  "merchant_id": UuidSchema,
  "sql": z.string().min(1).max(8000).refine(wellFormed, 'Invalid Unicode'),
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema,
  "descriptor": OperationDescriptorSchema,
  "sql_digest": HashSchema
});
export const QueryRequestSchema = QueryRequestShapeSchema.superRefine(refineQueryRequest);
export type QueryRequest = z.infer<typeof QueryRequestSchema>;

export const QueryRowSchema = z.record(z.string().regex(new RegExp("^(product_id|variant_id|name|description|category|brand|sku|variant_name|color|size|price|currency|available_qty|status|id|type|title|content|count_catalog_rows|count_knowledge_rows|(count|sum|avg|min|max)_(distinct_)?(product_id|variant_id|name|description|category|brand|sku|variant_name|color|size|price|currency|available_qty|status|id|type|title|content))$")), z.union([z.string().min(0).max(200000).refine(wellFormed, 'Invalid Unicode'),z.number().finite().min(-9999999999.99).max(9999999999.99),z.boolean(),z.null()])).refine(v => Object.keys(v).length >= 1 && Object.keys(v).length <= 30, 'Invalid row width');
export type QueryRow = z.infer<typeof QueryRowSchema>;

export const CompletenessSchema = z.strictObject({
  "status": z.enum(["complete","partial","unknown"]),
  "reasons": z.array(z.string().min(1).max(100).refine(wellFormed, 'Invalid Unicode')).min(0).max(20),
  "has_more": z.boolean(),
  "unknown_value_count": z.union([z.number().finite().int().min(0).max(9007199254740991),z.null()]),
  "currency_scope": z.array(z.string().min(1).max(10).refine(wellFormed, 'Invalid Unicode')).min(0).max(50)
});
export type Completeness = z.infer<typeof CompletenessSchema>;

const QueryResponseShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "merchant_id": UuidSchema,
  "query_id": UuidSchema,
  "columns": z.array(z.string().min(1).max(63).refine(wellFormed, 'Invalid Unicode')).min(1).max(30),
  "rows": z.array(QueryRowSchema).min(0).max(50),
  "truncated": z.boolean(),
  "completeness": CompletenessSchema,
  "sources": z.array(SourceSchema).min(0).max(50),
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema
});
export const QueryResponseSchema = QueryResponseShapeSchema.superRefine(refineQueryResponse);
export type QueryResponse = z.infer<typeof QueryResponseSchema>;

const ExecutionScopeShapeSchema = z.discriminatedUnion("purpose", [z.strictObject({
  "purpose": z.literal("chat_line"),
  "execution_id": UuidSchema,
  "merchant_id": UuidSchema,
  "channel_id": UuidSchema,
  "customer_id": UuidSchema,
  "conversation_id": UuidSchema,
  "inbound_message_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "owner": RuntimeOwnerSchema
}),z.strictObject({
  "purpose": z.enum(["mcp_tool","mcp_resource"]),
  "execution_id": UuidSchema,
  "merchant_id": UuidSchema,
  "actor_user_id": UuidSchema,
  "actor_membership_id": UuidSchema,
  "session_authority_id": UuidSchema,
  "operation": z.enum(["tool.classify_intent","tool.build_context","tool.retrieve_knowledge","tool.load_customer_memory","tool.evaluate_guardrails","tool.draft_mock_reply","tool.evaluate_reply","tool.create_embedding","tool.calculate_confidence","tool.validate_output","resource.guardrail_policy","resource.handover_policy","resource.merchant_profile","resource.knowledge_documents","resource.vector_documents"]),
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "owner": RuntimeOwnerSchema
})]);
export const ExecutionScopeSchema = ExecutionScopeShapeSchema.superRefine(refineExecutionScope);
export type ExecutionScope = z.infer<typeof ExecutionScopeSchema>;

export const PlanBindingSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "merchant_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema
});
export type PlanBinding = z.infer<typeof PlanBindingSchema>;

export const OperationKindSchema = z.enum(["generation","embedding","sql_statement","backend_callback","cpu_stage","shared_index_build"]);
export type OperationKind = z.infer<typeof OperationKindSchema>;

export const OperationRegistrationSchema = z.strictObject({
  "operation_id": UuidSchema,
  "kind": OperationKindSchema,
  "parent_operation_id": z.union([UuidSchema,z.null()]),
  "correlation_id": z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),
  "sequence": z.number().finite().int().min(1).max(9007199254740991),
  "registered_at_ms": TimeSchema
});
export type OperationRegistration = z.infer<typeof OperationRegistrationSchema>;

export const TerminalObservationSchema = z.discriminatedUnion("status", [z.strictObject({
  "operation_id": UuidSchema,
  "status": z.literal("terminal"),
  "proof_id": UuidSchema
}),z.strictObject({
  "operation_id": UuidSchema,
  "status": z.literal("uncertain"),
  "proof_id": z.literal(null),
  "reason": z.enum(["transport_closed","partial_body","cancel_requested","lease_expired","worker_exit","unsettled_statement","unknown"])
})]);
export type TerminalObservation = z.infer<typeof TerminalObservationSchema>;

const TerminalProofShapeSchema = z.strictObject({
  "proof_id": UuidSchema,
  "operation_id": UuidSchema,
  "kind": OperationKindSchema,
  "observation": z.enum(["complete_body","statement_settled","cpu_settled","build_settled","runtime_reset_verified"]),
  "observed_at_ms": TimeSchema,
  "body_digest": z.union([HashSchema,z.null()]),
  "recovery_record_id": z.union([UuidSchema,z.null()])
});
export const TerminalProofSchema = TerminalProofShapeSchema.superRefine(refineTerminalProof);
export type TerminalProof = z.infer<typeof TerminalProofSchema>;

const CheckpointRequestShapeSchema = z.discriminatedUnion("stage", [z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "scope": ExecutionScopeSchema,
  "stage": z.enum(["before_planner","before_retrieval","before_selector","before_render","before_return","tool","resource"]),
  "knowledge_version": z.union([z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "plan_binding": z.union([PlanBindingSchema,z.null()])
}),z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "scope": ExecutionScopeSchema,
  "stage": z.literal("authorize_operation"),
  "descriptor": OperationDescriptorSchema,
  "candidate_sql_digest": z.union([HashSchema,z.null()])
}),z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "scope": ExecutionScopeSchema,
  "stage": z.literal("operation_register"),
  "operation": OperationRegistrationSchema
}),z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "scope": ExecutionScopeSchema,
  "stage": z.literal("operation_terminal"),
  "observation": TerminalObservationSchema,
  "proof": z.union([TerminalProofSchema,z.null()])
})]);
export const CheckpointRequestSchema = CheckpointRequestShapeSchema.superRefine(refineCheckpointRequest);
export type CheckpointRequest = z.infer<typeof CheckpointRequestSchema>;

export const AuthorizationStateSchema = z.enum(["issued","live","revoked","expired","closed"]);
export type AuthorizationState = z.infer<typeof AuthorizationStateSchema>;

export const DecisionStateSchema = z.enum(["pending","validating","accepted","rejected","failed","suppressed","not_applicable"]);
export type DecisionState = z.infer<typeof DecisionStateSchema>;

export const ResourceStateSchema = z.enum(["not_required","queued","owned","draining","released"]);
export type ResourceState = z.infer<typeof ResourceStateSchema>;

export const DeliveryStateSchema = z.enum(["not_applicable","unreserved","reserved","sending","delivered","rejected","unknown","suppressed"]);
export type DeliveryState = z.infer<typeof DeliveryStateSchema>;

const AuthorizedPlanShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "merchant_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema,
  "issuer": z.literal("backend"),
  "descriptor": OperationDescriptorSchema,
  "approved_operations": z.array(SemanticOperationSchema).min(1).max(8).refine(unique, 'Duplicate value'),
  "approved_fact_ids": z.array(LocalIdSchema).min(0).max(32).refine(unique, 'Duplicate value')
});
export const AuthorizedPlanSchema = AuthorizedPlanShapeSchema.superRefine(refineAuthorizedPlan);
export type AuthorizedPlan = z.infer<typeof AuthorizedPlanSchema>;

const CheckpointResponseShapeSchema = z.strictObject({
  "execution_id": UuidSchema,
  "authorized": z.literal(true),
  "policy_identity": HashSchema,
  "deadline_at_ms": TimeSchema,
  "knowledge_version": z.union([z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "schema_version": z.literal("chatto.local.v1"),
  "policy_revision": RevisionSchema,
  "owner": RuntimeOwnerSchema,
  "authorization_state": AuthorizationStateSchema,
  "decision_state": DecisionStateSchema,
  "resource_state": ResourceStateSchema,
  "delivery_state": DeliveryStateSchema,
  "authorized_plan": z.union([AuthorizedPlanSchema,z.null()])
});
export const CheckpointResponseSchema = CheckpointResponseShapeSchema.superRefine(refineCheckpointResponse);
export type CheckpointResponse = z.infer<typeof CheckpointResponseSchema>;

export const EvidenceUseRequestSchema = z.strictObject({
  "merchant_id": UuidSchema,
  "snapshot_id": UuidSchema,
  "knowledge_version": z.string().min(1).max(255).refine(wellFormed, 'Invalid Unicode'),
  "chunk_ids": z.array(UuidSchema).min(1).max(10),
  "schema_version": z.literal("chatto.local.v1"),
  "execution_id": UuidSchema,
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema
});
export type EvidenceUseRequest = z.infer<typeof EvidenceUseRequestSchema>;

const EvidenceUseResponseShapeSchema = z.strictObject({
  "execution_id": UuidSchema,
  "merchant_id": UuidSchema,
  "sources": z.array(SourceSchema).min(1).max(10),
  "schema_version": z.literal("chatto.local.v1"),
  "policy_identity": HashSchema,
  "policy_revision": RevisionSchema,
  "authorized_plan_id": UuidSchema,
  "descriptor_digest": HashSchema
});
export const EvidenceUseResponseSchema = EvidenceUseResponseShapeSchema.superRefine(refineEvidenceUseResponse);
export type EvidenceUseResponse = z.infer<typeof EvidenceUseResponseSchema>;

const OutstandingByKindShapeSchema = z.strictObject({
  "generation": z.number().finite().int().min(0).max(1),
  "embedding": z.number().finite().int().min(0).max(3),
  "sql_statement": z.number().finite().int().min(0).max(1),
  "backend_callback": z.number().finite().int().min(0).max(1),
  "cpu_stage": z.number().finite().int().min(0).max(1),
  "shared_index_build": z.number().finite().int().min(0).max(1)
});
export const OutstandingByKindSchema = OutstandingByKindShapeSchema.superRefine(refineOutstandingByKind);
export type OutstandingByKind = z.infer<typeof OutstandingByKindSchema>;

export const CompactedLedgerSchema = z.strictObject({
  "through_sequence": z.number().finite().int().min(0).max(9007199254740991),
  "terminal_count": z.number().finite().int().min(0).max(9007199254740991),
  "digest": z.union([HashSchema,z.null()])
});
export type CompactedLedger = z.infer<typeof CompactedLedgerSchema>;

export const SharedBuildOwnershipSchema = z.strictObject({
  "anchor_operation_id": UuidSchema,
  "waiter_execution_ids": z.array(UuidSchema).min(0).max(32).refine(unique, 'Duplicate value'),
  "child_operation_ids": z.array(UuidSchema).min(0).max(6).refine(unique, 'Duplicate value')
});
export type SharedBuildOwnership = z.infer<typeof SharedBuildOwnershipSchema>;

const ReleaseRequestShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "owner": RuntimeOwnerSchema,
  "ledger_sequence": z.number().finite().int().min(0).max(9007199254740991),
  "registered_operations": z.array(OperationRegistrationSchema).min(0).max(256),
  "terminal_observations": z.array(TerminalObservationSchema).min(0).max(256),
  "terminal_proofs": z.array(TerminalProofSchema).min(0).max(256),
  "outstanding_by_kind": OutstandingByKindSchema,
  "compacted_ledger": CompactedLedgerSchema,
  "shared_build_ownership": z.array(SharedBuildOwnershipSchema).min(0).max(1),
  "resource_state": z.enum(["owned","draining","released"])
});
export const ReleaseRequestSchema = ReleaseRequestShapeSchema.superRefine(refineReleaseRequest);
export type ReleaseRequest = z.infer<typeof ReleaseRequestSchema>;

const ReleaseResponseShapeSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "owner": RuntimeOwnerSchema,
  "ledger_sequence": z.number().finite().int().min(0).max(9007199254740991),
  "authorization_state": AuthorizationStateSchema,
  "decision_state": DecisionStateSchema,
  "resource_state": ResourceStateSchema,
  "delivery_state": DeliveryStateSchema,
  "outstanding_by_kind": OutstandingByKindSchema,
  "verified_terminal_proof_ids": z.array(UuidSchema).min(0).max(256).refine(unique, 'Duplicate value'),
  "capacity_released": z.boolean()
});
export const ReleaseResponseSchema = ReleaseResponseShapeSchema.superRefine(refineReleaseResponse);
export type ReleaseResponse = z.infer<typeof ReleaseResponseSchema>;

export const ErrorSchema = z.strictObject({
  "schema_version": z.literal("chatto.local.v1"),
  "error": z.strictObject({
  "code": z.enum(["CONTRACT_UNSUPPORTED","INVALID_REQUEST","UNAUTHORIZED","SCOPE_FORBIDDEN","OPERATION_FORBIDDEN","POLICY_CHANGED","STALE_KNOWLEDGE","EXECUTION_EXPIRED","EXECUTION_REVOKED","CAPACITY_EXCEEDED","INDEX_CAPACITY_EXCEEDED","INVALID_READONLY_QUERY","INCOMPLETE_FACTS","MODEL_UNAVAILABLE","DEADLINE_EXCEEDED","INVALID_MODEL_OUTPUT","INVALID_AI_RESPONSE","DEPENDENCY_UNAVAILABLE","INTERNAL_FAILURE"]),
  "request_id": z.union([z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "execution_id": z.union([UuidSchema,z.null()]),
  "retryable": z.literal(false)
})
});
export type ContractError = z.infer<typeof ErrorSchema>;

const PlannerPlanShapeSchema = z.strictObject({
  "route": z.enum(["rag","sql","hybrid","clarify","general","deterministic"]),
  "sql": z.union([z.string().min(1).max(8000).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "search_query": z.union([z.string().min(1).max(10000).refine(wellFormed, 'Invalid Unicode'),z.null()]),
  "operation_descriptor": OperationDescriptorSchema
});
export const PlannerPlanSchema = PlannerPlanShapeSchema.superRefine(refinePlannerPlan);
export type PlannerPlan = z.infer<typeof PlannerPlanSchema>;

export const TransportHeadersSchema = z.strictObject({
  "x-request-id": z.string().min(1).max(128).refine(wellFormed, 'Invalid Unicode'),
  "x-merchant-id": UuidSchema,
  "x-ai-execution-id": UuidSchema,
  "x-ai-execution-capability": z.string().min(1).max(43).regex(new RegExp("^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$")).refine(wellFormed, 'Invalid Unicode'),
  "x-ai-owner-fence": UuidSchema,
  "x-ai-worker-id": LocalIdSchema
});
export type TransportHeaders = z.infer<typeof TransportHeadersSchema>;


/** JSON-only canonical serialization. No normalization of text or array order. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (typeof value === "object" && value && Object.getPrototypeOf(value) === Object.prototype) {
    const object = value as Record<string, unknown>;
    return "{" + Object.keys(object).filter(key => object[key] !== undefined).sort()
      .map(key => JSON.stringify(key) + ":" + canonicalJson(object[key])).join(",") + "}";
  }
  throw new TypeError("Expected finite JSON");
}

// Synchronous SHA-256 over UTF-8; shared pure runtime has no Node/model/SDK dependency.
export function sha256(text: string): string {
  const k = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const input = encoder.encode(text), length = Math.ceil((input.length + 9) / 64) * 64;
  const bytes = new Uint8Array(length); bytes.set(input); bytes[input.length] = 0x80;
  const view = new DataView(bytes.buffer);
  view.setUint32(length - 8, Math.floor(input.length / 0x20000000)); view.setUint32(length - 4, input.length * 8);
  const h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const rotate = (v: number, n: number): number => (v >>> n) | (v << (32 - n));
  for (let offset = 0; offset < length; offset += 64) {
    const w = new Int32Array(64);
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(offset + 4 * i);
    for (let i = 16; i < 64; i++) {
      const a = w[i-15], b = w[i-2];
      w[i] = w[i-16] + (rotate(a,7)^rotate(a,18)^(a>>>3)) + w[i-7] + (rotate(b,17)^rotate(b,19)^(b>>>10));
    }
    let [a,b,c,d,e,f,g,j] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (j + (rotate(e,6)^rotate(e,11)^rotate(e,25)) + ((e&f)^(~e&g)) + k[i] + w[i]) | 0;
      const t2 = ((rotate(a,2)^rotate(a,13)^rotate(a,22)) + ((a&b)^(a&c)^(b&c))) | 0;
      j=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;
    }
    [a,b,c,d,e,f,g,j].forEach((v,i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map(v => (v >>> 0).toString(16).padStart(8,"0")).join("");
}
export function canonicalHash(value: unknown): string { return sha256(canonicalJson(value)); }
export function requestDigest(request: unknown): string {
  if (!request || typeof request !== "object") throw new TypeError("Expected request");
  const r = request as Record<string, unknown>, execution = r.execution as Record<string, unknown>;
  const { request_digest: _omitted, ...boundExecution } = execution;
  return canonicalHash({ ...r, execution: boundExecution });
}
function check(ctx: z.RefinementCtx, condition: boolean, rule: string, path: (string | number)[] = []): void {
  if (!condition) ctx.addIssue({ code: "custom", message: rule, path });
}
function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && unique(a) && unique(b) && a.every(v => b.includes(v));
}
function nonblank(value: string): boolean { return value.trim().length > 0; }
function withinBody(value: unknown, ctx: z.RefinementCtx): void {
  check(ctx, encoder.encode(JSON.stringify(value)).length <= MAX_BODY_BYTES, "Body exceeds 5MiB");
}
function refineRevision(v: string, ctx: z.RefinementCtx): void {
  check(ctx, /^(0|[1-9][0-9]*)$/.test(v) && BigInt(v) <= 9223372036854775807n, "Invalid revision");
}
function spanValid(v: {start:number;end:number;text:string}, ctx: z.RefinementCtx): void {
  check(ctx, v.start < v.end && encoder.encode(v.text).length === v.end - v.start, "Invalid UTF8 span");
}
function refineInputSpan(v: z.infer<typeof InputSpanShapeSchema>, ctx: z.RefinementCtx): void { spanValid(v, ctx); }
function refineEvidenceSpan(v: z.infer<typeof EvidenceSpanShapeSchema>, ctx: z.RefinementCtx): void { spanValid(v, ctx); }
function exactInputSpan(question: string, span: InputSpan): boolean {
  const bytes = encoder.encode(question);
  if (span.end > bytes.length) return false;
  try { return new TextDecoder("utf-8", {fatal:true}).decode(bytes.slice(span.start, span.end)) === span.text; } catch { return false; }
}
function identity(v: {product_id:string|null;variant_id:string|null;source_id:string|null}, kind: EntityBinding["kind"]): boolean {
  return kind === "product" ? v.product_id !== null && v.variant_id === null && v.source_id === null :
    kind === "variant" ? v.product_id !== null && v.variant_id !== null && v.source_id === null :
    v.product_id === null && v.variant_id === null && v.source_id !== null;
}
function refineEntityBinding(v: z.infer<typeof EntityBindingShapeSchema>, ctx: z.RefinementCtx): void {
  const empty = v.product_id === null && v.variant_id === null && v.source_id === null;
  check(ctx, unique(v.candidates) && v.candidates.every(c => identity(c,v.kind)), "Invalid candidate identity");
  if (v.resolution === "unresolved") check(ctx, empty && v.candidates.length === 0, "Unresolved entity has identity");
  if (v.resolution === "ambiguous") check(ctx, empty && v.candidates.length >= 2, "Ambiguous entity must retain candidates");
  if (v.resolution === "unique") check(ctx, identity(v,v.kind) && v.candidates.length === 1 &&
    v.candidates[0].product_id === v.product_id && v.candidates[0].variant_id === v.variant_id && v.candidates[0].source_id === v.source_id, "Unique entity identity mismatch");
}
function refineRequiredFact(v: z.infer<typeof RequiredFactShapeSchema>, ctx: z.RefinementCtx): void {
  const money = v.field === "price" || (v.field === "aggregate_value" && v.unit === "money");
  check(ctx, v.domain !== "general" || (v.field === "general_explanation" && v.evidence_kind === "none_general" &&
    !v.entity_ref && v.currency_scope.length === 0 && v.aggregate === "none"), "General fact contains merchant requirements");
  check(ctx, v.domain === "general" || v.evidence_kind !== "none_general", "Merchant fact requires evidence");
  if (v.domain === "knowledge") check(ctx, ["policy_text","conditions","exceptions"].includes(v.field) &&
    v.aggregate === "none" && v.evidence_kind === "exact_span" && v.currency_scope.length === 0, "Invalid knowledge fact");
  if (v.domain === "catalog") check(ctx, !["policy_text","general_explanation"].includes(v.field), "Invalid catalog field");
  check(ctx, !money || (v.currency_scope.length === 1 && v.unit === "money"), "Monetary fact requires one recorded currency");
  check(ctx, money || v.currency_scope.length === 0, "Unexpected currency scope");
  if (v.field === "product_count" || v.field === "variant_count") check(ctx, v.aggregate === "count" &&
    v.unit === (v.field === "product_count" ? "product" : "variant") && v.evidence_kind === "canonical_row", "Count unit mismatch");
  if (v.field === "aggregate_value") check(ctx, v.aggregate !== "none" && v.unit !== undefined && v.evidence_kind === "canonical_row", "Aggregate lacks unit/row");
  if (v.aggregate === "count") check(ctx, ["product", "variant", "catalog_row", "knowledge_row"].includes(v.unit ?? ""), "Count requires cardinality unit");
  if (["sum", "avg", "min", "max"].includes(v.aggregate)) check(ctx, v.unit === "money" || v.unit === "quantity", "Aggregate requires numeric unit");
  if (v.field !== "aggregate_value" && !["product_count","variant_count"].includes(v.field)) check(ctx, v.aggregate === "none", "Unexpected aggregation");
  if (["price","currency","available_qty","variant_identity"].includes(v.field)) check(ctx, v.evidence_kind === "canonical_row" && !!v.entity_ref, "Variant fact requires canonical entity");
  if (v.quantifier !== "single") check(ctx, v.completeness_required, "Set fact requires completeness");
}
function refineRequestedScope(v: z.infer<typeof RequestedScopeShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx, (v.mode === "top_n") === (v.top_n !== null), "Top-N scope mismatch");
  check(ctx, v.mode === "single" || v.completeness_required, "Set scope requires completeness");
}
function refineOperationDescriptor(v: z.infer<typeof OperationDescriptorShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx, nonblank(v.question_text) && sha256(v.question_text) === v.question_digest, "Question digest mismatch");
  const entities = new Map(v.entity_bindings.map(e => [e.ref,e])), facts = new Map(v.required_facts.map(f => [f.id,f]));
  const questions = new Map(v.subquestions.map(q => [q.id,q]));
  check(ctx, entities.size === v.entity_bindings.length && facts.size === v.required_facts.length && questions.size === v.subquestions.length, "Duplicate local identity");
  check(ctx, sameSet(v.operations, [...new Set(v.subquestions.map(q => q.operation))]), "Operation/subquestion mismatch");
  check(ctx, sameSet(v.requested_scope.entity_refs, [...entities.keys()]), "Scope entity mismatch");
  for (const entity of v.entity_bindings) check(ctx, exactInputSpan(v.question_text,entity.mention) &&
    v.subquestions.some(q => q.entity_refs.includes(entity.ref)), "Unbound entity mention");
  for (const q of v.subquestions) {
    const expected = v.required_facts.filter(f => f.subquestion_id === q.id).map(f => f.id);
    check(ctx, exactInputSpan(v.question_text,q.span) && sameSet(q.required_fact_ids,expected) && q.entity_refs.every(id => entities.has(id)), "Subquestion binding mismatch");
    if (!["greeting","clarify","handover","memory.context"].includes(q.operation)) check(ctx, expected.length > 0, "Missing required facts");
    if (q.operation === "catalog.compare") check(ctx, q.entity_refs.length >= 2, "Comparison requires two entities");
  }
  for (const fact of v.required_facts) {
    const q = questions.get(fact.subquestion_id);
    check(ctx, !!q && (!fact.entity_ref || (!!entities.get(fact.entity_ref) && !!q?.entity_refs.includes(fact.entity_ref))), "Dangling fact entity/subquestion");
    if (q) {
      check(ctx, fact.domain === "catalog" ? q.operation.startsWith("catalog.") :
        fact.domain === "knowledge" ? q.operation.startsWith("knowledge.") : q.operation === "general.explain", "Fact domain/operation mismatch");
      const fieldByOp: Partial<Record<SemanticOperation,string[]>> = {
        "catalog.price":["price","currency"],"catalog.availability":["available_qty"],"catalog.count":["product_count","variant_count"],"catalog.aggregate":["aggregate_value"],
      };
      const required = fieldByOp[q.operation];
      if (required) check(ctx, v.required_facts.some(f => f.subquestion_id === q.id && required.includes(f.field)), "Operation required field missing");
    }
    if (fact.entity_ref && ["price","currency","available_qty","variant_identity"].includes(fact.field))
      check(ctx, entities.get(fact.entity_ref)?.kind === "variant", "Variant identity required");
    check(ctx, fact.quantifier === v.requested_scope.mode && (!fact.completeness_required || v.requested_scope.completeness_required), "Fact/scope completeness mismatch");
    check(ctx, fact.currency_scope.every(c => v.requested_scope.currency_scope.includes(c)), "Fact currency outside scope");
    check(ctx, fact.conditions_required.every(id => { const target=facts.get(id);return !!target && id!==fact.id &&
      target.subquestion_id===fact.subquestion_id && ["conditions","exceptions"].includes(target.field); }), "Condition reference mismatch");
  }
  const visit=(id:string, ancestors:Set<string>): boolean => {
    if(ancestors.has(id))return false;const f=facts.get(id);if(!f)return false;
    const next=new Set(ancestors);next.add(id);return f.conditions_required.every(child=>visit(child,next));
  };
  check(ctx, v.required_facts.every(f=>visit(f.id,new Set())), "Cyclic conditions");
  const sql = v.route === "sql" || v.route === "hybrid";
  check(ctx, sql === (v.sql_digest !== undefined), "SQL route digest mismatch");
  if (sql || v.route === "rag") check(ctx, v.required_facts.length > 0 && v.operations.some(op => op.startsWith("catalog.") || op.startsWith("knowledge.")) && v.operations.every(op => op.startsWith("catalog.") || op.startsWith("knowledge.") || op === "memory.context"), "Retrieval route requires factual operations");
  if (v.operations.includes("catalog.compare")) check(ctx, v.requested_scope.currency_scope.length <= 1, "Comparison cannot mix currencies");
  if (v.route === "general") check(ctx, v.operations.every(op=>op==="general.explain") && entities.size===0 && v.required_facts.every(f=>f.domain==="general"), "General descriptor contains merchant data");
  else check(ctx, !v.operations.includes("general.explain"), "Merchant descriptor cannot upgrade to general");
  if (v.route === "deterministic") check(ctx, v.operations.every(op=>op==="greeting"||op==="handover") && v.required_facts.length===0, "Invalid deterministic operation");
  if (v.route === "clarify") check(ctx, v.operations.every(op=>op==="clarify"||op==="handover") && v.required_facts.length===0, "Invalid clarification operation");
  if (v.route === "rag") check(ctx, v.required_facts.every(f=>f.evidence_kind==="exact_span"), "RAG cannot prove canonical rows");
}
function refineAuthorizedPlan(v: z.infer<typeof AuthorizedPlanShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx, v.descriptor_digest === canonicalHash(v.descriptor) && sameSet(v.approved_operations,v.descriptor.operations) &&
    sameSet(v.approved_fact_ids,v.descriptor.required_facts.map(f=>f.id)), "Authorized plan binding mismatch");
}
function refinePlannerPlan(v: z.infer<typeof PlannerPlanShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx, v.route === v.operation_descriptor.route, "Planner route mismatch");
  const sql=v.route==="sql"||v.route==="hybrid";
  check(ctx, sql ? v.sql!==null && sha256(v.sql)===v.operation_descriptor.sql_digest : v.sql===null, "Planner SQL digest mismatch");
  check(ctx, !["rag","hybrid"].includes(v.route) || (v.search_query!==null && nonblank(v.search_query)), "Missing retrieval query");
}
function refineExecution(v: z.infer<typeof ExecutionShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx, v.deadline_at_ms <= v.decision_deadline_at_ms && v.decision_deadline_at_ms <= v.delivery_deadline_at_ms, "Deadline order mismatch");
  check(ctx, v.id === v.owner.execution_id, "Execution owner mismatch");
}
function refineExecutionScope(v: z.infer<typeof ExecutionScopeShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx, v.execution_id === v.owner.execution_id, "Execution scope owner mismatch");
  if(v.purpose==="mcp_tool") check(ctx,v.operation.startsWith("tool."),"MCP tool purpose mismatch");
  if(v.purpose==="mcp_resource") check(ctx,v.operation.startsWith("resource."),"MCP resource purpose mismatch");
}
function refineSettings(v: z.infer<typeof SettingsShapeSchema>, ctx: z.RefinementCtx): void {
  const p=v.ai_profile,c=p.capabilities;
  check(ctx, v.bot_name===p.assistantName && v.default_language===p.language && v.ai_tone===p.tone &&
    canonicalJson(v.rules)===canonicalJson(p.rules.map(r=>r.text)), "Legacy profile projection mismatch");
  check(ctx, v.enabled_features.recommendation===c.recommendProducts && v.enabled_features.memory===c.rememberCustomerInterest &&
    v.enabled_features.product_qa===true, "Legacy capability projection mismatch");
  check(ctx, unique(p.rules.map(r=>r.sortOrder)) && unique(p.rules.filter(r=>r.id).map(r=>r.id)), "Duplicate rule identity/order");
}
function chatCommon(v: MerchantChatRequest | GeneralChatRequest | PlaygroundChatRequest, ctx: z.RefinementCtx): void {
  check(ctx, nonblank(v.message.text) && v.execution.policy_identity===v.policy.identity && v.execution.policy_revision===v.policy.revision &&
    v.execution.request_digest===requestDigest(v), "Chat immutable binding mismatch");
  withinBody(v,ctx);
}
function refineMerchantChatRequest(v: z.infer<typeof MerchantChatRequestShapeSchema>, ctx: z.RefinementCtx): void {
  chatCommon(v,ctx);
  refineMerchantContext(v,ctx);
}
function refineMerchantContext(v: Pick<MerchantChatRequest,"ai_context"|"policy"|"merchant_id"|"ai_options">, ctx:z.RefinementCtx):void {
  const c=v.ai_context,s=c.merchant_settings,p=v.policy,caps=s.ai_profile.capabilities;
  check(ctx, s.merchant_id===v.merchant_id && s.default_language===v.ai_options.language && c.policy_denied===p.denied, "Merchant context mismatch");
  const disabled=Object.entries(caps).filter(([,enabled])=>!enabled).map(([name])=>name);
  check(ctx,sameSet(p.disabled_capabilities,disabled),"Disabled capability mismatch");
  const product=!p.denied&&caps.showPrices&&caps.checkStock&&caps.showPromotions;
  const history=product&&caps.answerFaq&&caps.recommendProducts&&caps.compareProducts&&caps.recommendRelatedProducts;
  check(ctx,p.allows_product_evidence===product&&p.allows_knowledge_evidence===(product&&caps.answerFaq)&&p.allows_history===history,"Conservative policy mismatch");
  check(ctx,p.allows_history||c.conversation_history.length===0,"History forbidden");
  check(ctx,!p.allowed_operations.includes("general.generate"),"Merchant QA cannot upgrade to general");
  if (!product && !p.allows_knowledge_evidence) check(ctx, p.allowed_operations.every(op => !["knowledge.version", "knowledge.snapshot", "knowledge.query", "evidence.use", "tool.retrieve_knowledge", "resource.knowledge_documents", "resource.vector_documents"].includes(op)), "Policy forbids merchant retrieval");
  check(ctx,p.general_knowledge_allowed===(s.ai_profile.fallbackBehavior==="general_knowledge"),"Fallback projection mismatch");
}
function refineGeneralChatRequest(v: z.infer<typeof GeneralChatRequestShapeSchema>, ctx: z.RefinementCtx): void {
  chatCommon(v,ctx);
  const p=v.policy;
  check(ctx, v.ai_context.question===v.message.text && v.ai_context.language===v.ai_options.language, "General projection mismatch");
  check(ctx, !p.denied&&p.general_knowledge_allowed&&!p.allows_product_evidence&&!p.allows_knowledge_evidence&&!p.allows_history&&
    sameSet(p.allowed_operations,["execution.checkpoint","general.generate"]), "General retrieval permission forbidden");
}

function refineOutstandingByKind(v: z.infer<typeof OutstandingByKindShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx, v.generation + v.embedding <= 3, "Combined provider limit exceeded");
}
function refineTerminalProof(v: z.infer<typeof TerminalProofShapeSchema>, ctx: z.RefinementCtx): void {
  if (v.observation === "runtime_reset_verified") check(ctx, v.recovery_record_id !== null && v.body_digest === null, "Reset needs sealed recovery reference");
  else {
    const expected: Record<OperationKind,string> = { generation:"complete_body",embedding:"complete_body",backend_callback:"complete_body",
      sql_statement:"statement_settled",cpu_stage:"cpu_settled",shared_index_build:"build_settled" };
    check(ctx,v.observation===expected[v.kind]&&v.recovery_record_id===null,"Terminal observation kind mismatch");
    check(ctx,(v.observation==="complete_body")===(v.body_digest!==null),"Complete body digest mismatch");
  }
}
function refineReleaseRequest(v: z.infer<typeof ReleaseRequestShapeSchema>, ctx: z.RefinementCtx): void {
  const operations=new Map(v.registered_operations.map(o=>[o.operation_id,o]));
  const observations=new Map(v.terminal_observations.map(o=>[o.operation_id,o]));
  const proofs=new Map(v.terminal_proofs.map(p=>[p.proof_id,p]));
  check(ctx,operations.size===v.registered_operations.length&&observations.size===v.terminal_observations.length&&proofs.size===v.terminal_proofs.length,"Duplicate ledger identity");
  const compact=v.compacted_ledger;
  check(ctx,compact.terminal_count===compact.through_sequence && (compact.through_sequence===0 ? compact.digest===null : compact.digest!==null),"Invalid terminal compaction summary");
  const seq=v.registered_operations.map(o=>o.sequence).sort((a,b)=>a-b);
  check(ctx,seq.every((n,i)=>n===compact.through_sequence+i+1)&&v.ledger_sequence===compact.through_sequence+seq.length,"Missing or duplicate registration sequence");
  const counts: OutstandingByKind={generation:0,embedding:0,sql_statement:0,backend_callback:0,cpu_stage:0,shared_index_build:0};
  const usedProofs=new Set<string>();
  for(const operation of v.registered_operations){
    if(operation.parent_operation_id!==null) check(ctx,operation.parent_operation_id!==operation.operation_id&&
      operations.get(operation.parent_operation_id)?.kind==="shared_index_build"&&operation.kind!=="shared_index_build","Invalid shared-build parent");
    const observation=observations.get(operation.operation_id);
    if(observation?.status==="terminal"){
      const proof=proofs.get(observation.proof_id);usedProofs.add(observation.proof_id);
      check(ctx,!!proof&&proof.operation_id===operation.operation_id&&proof.kind===operation.kind&&proof.observed_at_ms>=operation.registered_at_ms,"Terminal proof mismatch");
    } else counts[operation.kind]++;
  }
  check(ctx,[...observations.keys()].every(id=>operations.has(id))&&usedProofs.size===proofs.size&&[...proofs.keys()].every(id=>usedProofs.has(id)),"Unregistered observation/proof");
  check(ctx,canonicalJson(counts)===canonicalJson(v.outstanding_by_kind),"Outstanding counts disagree with ledger");
  check(ctx,OutstandingByKindSchema.safeParse(counts).success,"Outstanding concurrency limit exceeded");
  const anchors=new Set<string>();
  for(const build of v.shared_build_ownership){
    const anchor=operations.get(build.anchor_operation_id);anchors.add(build.anchor_operation_id);
    check(ctx,anchor?.kind==="shared_index_build"&&observations.get(build.anchor_operation_id)?.status!=="terminal","Build anchor is not outstanding");
    const children=v.registered_operations.filter(o=>o.parent_operation_id===build.anchor_operation_id&&observations.get(o.operation_id)?.status!=="terminal").map(o=>o.operation_id);
    check(ctx,sameSet(children,build.child_operation_ids),"Shared child ownership mismatch");
  }
  check(ctx,v.registered_operations.filter(o=>o.kind==="shared_index_build"&&observations.get(o.operation_id)?.status!=="terminal").every(o=>anchors.has(o.operation_id)),"Missing build ownership anchor");
  check(ctx,v.registered_operations.every(o=>!o.parent_operation_id||observations.get(o.operation_id)?.status==="terminal"||anchors.has(o.parent_operation_id)),"Unaccounted shared child");
  if(v.resource_state==="released") check(ctx,Object.values(counts).every(n=>n===0)&&v.shared_build_ownership.length===0,"Unsettled work cannot be released");
  withinBody(v,ctx);
}
function refineReleaseResponse(v: z.infer<typeof ReleaseResponseShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,v.capacity_released===(v.resource_state==="released"),"Release response state mismatch");
  if(v.capacity_released||v.resource_state==="not_required") check(ctx,Object.values(v.outstanding_by_kind).every(n=>n===0),"Released ownership still outstanding");
}
type ScopeBinding = Pick<PlanBinding, "execution_id" | "merchant_id" | "policy_identity" | "policy_revision" | "authorized_plan_id" | "descriptor_digest">;
function bindingMatches(a: ScopeBinding, b: ScopeBinding): boolean {
  return (["execution_id","merchant_id","policy_identity","policy_revision","authorized_plan_id","descriptor_digest"] as const).every(k=>a[k]===b[k]);
}
function refineCheckpointRequest(v: z.infer<typeof CheckpointRequestShapeSchema>, ctx: z.RefinementCtx): void {
  if(v.stage==="authorize_operation") check(ctx,v.candidate_sql_digest===(v.descriptor.sql_digest??null)&&v.descriptor.route!=="general","Authorization candidate digest mismatch");
  if(v.stage==="operation_terminal"){
    check(ctx,v.observation.status==="terminal" ? !!v.proof&&v.proof.proof_id===v.observation.proof_id&&v.proof.operation_id===v.observation.operation_id :
      v.proof===null,"Terminal control proof mismatch");
  }
  if("plan_binding"in v){
    const p=v.plan_binding;
    if(["before_retrieval","before_selector","before_render"].includes(v.stage))check(ctx,p!==null,"Missing authorized plan binding");
    if(p)check(ctx,p.execution_id===v.scope.execution_id&&p.merchant_id===v.scope.merchant_id&&p.policy_identity===v.scope.policy_identity&&p.policy_revision===v.scope.policy_revision,"Checkpoint scope mismatch");
  }
}
function refineCheckpointResponse(v: z.infer<typeof CheckpointResponseShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,v.owner.execution_id===v.execution_id&&v.authorization_state==="live","Checkpoint owner/authorization mismatch");
  if(v.authorized_plan)check(ctx,v.authorized_plan.execution_id===v.execution_id&&v.authorized_plan.policy_identity===v.policy_identity&&v.authorized_plan.policy_revision===v.policy_revision,"Checkpoint plan mismatch");
}
function refineVariant(v: z.infer<typeof VariantShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,v.stock_known===(v.stock_qty!==null),"Stock-known mismatch");
  const expected=v.stock_qty===null||v.reserved_qty===null?null:Math.max(v.stock_qty-v.reserved_qty,0);
  check(ctx,v.available_qty===expected&& (expected===null||Number.isSafeInteger(expected)),"Unknown/available quantity mismatch");
}
function refineOriginalDocument(v: z.infer<typeof OriginalDocumentShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,sha256(v.original_source_text)===v.original_source_hash,"Original source hash mismatch");
  check(ctx,unique(v.normalized_chunks.map(c=>c.chunk_id))&&v.normalized_chunks.every(c=>sha256(c.normalized_retrieval_text)===c.normalized_chunk_hash),"Normalized chunk identity mismatch");
}
function refineSnapshotResponse(v: z.infer<typeof SnapshotResponseShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,v.products.merchant_id===v.merchant_id&&v.knowledge_base.merchant_id===v.merchant_id,"Snapshot tenant mismatch");
  const products=v.products.products, knowledge=v.knowledge_base.knowledge_base;
  check(ctx,unique(products.map(p=>p.id))&&unique(knowledge.map(k=>k.id)),"Duplicate snapshot source");
  const variants=products.flatMap(p=>p.variants);
  check(ctx,unique(variants.map(x=>x.id))&&products.every(p=>p.merchant_id===v.merchant_id&&p.variants.every(x=>x.product_id===p.id))&&knowledge.every(k=>k.merchant_id===v.merchant_id),"Nested source ownership mismatch");
  const chunks=v.original_documents.flatMap(x=>x.normalized_chunks);
  check(ctx,chunks.length<=5000&&unique(chunks.map(c=>c.chunk_id))&&unique(v.original_documents.map(x=>x.document_id))&&
    v.original_documents.every(x=>x.merchant_id===v.merchant_id&&(
      x.source_type==="product"?products.some(p=>p.id===x.source_id):
      x.source_type==="product_variant"?variants.some(p=>p.id===x.source_id):knowledge.some(k=>k.id===x.source_id))),"Original snapshot source/chunk mismatch");
  withinBody(v,ctx);
}
function refineCanonicalRowIdentity(v: z.infer<typeof CanonicalRowIdentityShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,v.variant_id===null||v.product_id!==null,"Variant row lacks product");
  if(v.aggregate==="none")check(ctx,v.group_fields.length===0,"Individual row cannot have aggregate groups");
  else check(ctx,v.product_id===null&&v.variant_id===null,"Aggregate cannot fabricate product identity");
}
function refineSource(v: z.infer<typeof SourceShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,v.variant_id===null||v.product_id!==null,"Variant source lacks product");
  if(v.source_type==="product")check(ctx,v.source_id===v.product_id&&v.product_id!==null&&v.variant_id===null,"Product source mismatch");
  if(v.source_type==="product_variant")check(ctx,v.source_id===v.variant_id&&v.product_id!==null&&v.variant_id!==null,"Variant source mismatch");
  if(v.origin==="rag")check(ctx,v.provenance.kind==="original_span"&&v.source_id!==null&&v.snapshot_id!==null,"RAG provenance missing");
  else {
    check(ctx,v.provenance.kind==="canonical_row","SQL provenance missing");
    if(v.provenance.kind==="canonical_row"){
      const row=v.provenance.canonical_row_identity;
      check(ctx,row.product_id===v.product_id&&row.variant_id===v.variant_id&&row.row_digest===v.content_hash,"Canonical source identity mismatch");
      if(row.aggregate!=="none")check(ctx,v.source_id===null,"Aggregate source cannot fabricate UUID");
      else check(ctx,row.product_id!==null || (v.source_id!==null && ["knowledge","knowledge_base","faq","shipping_policy","payment_policy","return_policy","store_info","custom"].includes(v.source_type)),"Individual canonical source identity missing");
    }
  }
}
function refineClaim(v: z.infer<typeof ClaimShapeSchema>, ctx: z.RefinementCtx): void {
  if(v.kind==="exact_span")check(ctx,v.original_span!==null&&v.normalized_span!==null&&v.original_span.text===v.quote&&v.normalized_span.text===v.quote,"Claim must bind both exact spans");
  else check(ctx,v.original_span===null&&v.normalized_span===null,"Canonical claim cannot carry prose spans");
}
function refineQueryRequest(v: z.infer<typeof QueryRequestShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,["sql","hybrid"].includes(v.descriptor.route)&&sha256(v.sql)===v.sql_digest&&v.sql_digest===v.descriptor.sql_digest&&v.descriptor_digest===canonicalHash(v.descriptor),"Query SQL/descriptor binding mismatch");
}
function verifySources(sources: Source[], envelope: PlanBinding, ctx: z.RefinementCtx): void {
  check(ctx,unique(sources.map(s=>s.ref))&&unique(sources.map(s=>s.receipt_id))&&sources.every(s=>bindingMatches(s,envelope)),"Source binding/identity mismatch");
}
function refineQueryResponse(v: z.infer<typeof QueryResponseShapeSchema>, ctx: z.RefinementCtx): void {
  check(ctx,unique(v.columns)&&v.rows.every(row=>sameSet(Object.keys(row),v.columns)),"Query columns mismatch");
  const c=v.completeness;
  if(c.status==="complete")check(ctx,!v.truncated&&!c.has_more&&c.unknown_value_count===0&&c.reasons.length===0,"Incomplete query cannot be complete");
  else check(ctx,c.reasons.length>0,"Incomplete query needs reason");
  verifySources(v.sources,v,ctx);
  check(ctx,v.sources.every(s=>s.provenance.kind==="canonical_row"&&s.provenance.canonical_row_identity.query_id===v.query_id),"Query receipt identity mismatch");
  withinBody(v,ctx);
}
function refineEvidenceUseResponse(v: z.infer<typeof EvidenceUseResponseShapeSchema>, ctx: z.RefinementCtx): void {
  verifySources(v.sources,v,ctx);
  check(ctx,v.sources.every(s=>s.origin==="rag"),"Evidence-use requires RAG receipts");
}
function responseCommon(v: MerchantChatResponse|GeneralChatResponse|DeterministicChatResponse, ctx:z.RefinementCtx): void {
  const accepted=v.decision==="answer",score=accepted?1:0;
  check(ctx,nonblank(v.reply.text)&&v.reply.confidence===score&&v.confidence.score===score&&v.confidence.decision===v.decision&&
    v.confidence.level===(accepted?"high":"low")&&v.handover_required===(v.decision==="handover")&&v.clarification_required===(v.decision==="clarify"),"Decision/confidence/flags disagree");
  check(ctx,v.confidence.signals.source_count===v.sources.length,"Confidence source count mismatch");
  if(accepted)check(ctx,v.guardrails.every(g=>g.allowed&&!g.requires_handover),"Guarded response cannot answer");
  if(!accepted)check(ctx,v.sources.length===0&&v.claims.length===0&&v.satisfied_fact_ids.length===0&&!v.merchant_evidence_verified,"Nonanswer cannot claim accepted evidence");
  check(ctx,v.generation.fallback_used===(v.generation.fallback_reason!==null),"Generation fallback metadata mismatch");
  withinBody(v,ctx);
}
function refineMerchantChatResponse(v: z.infer<typeof MerchantChatResponseShapeSchema>, ctx:z.RefinementCtx):void {
  responseCommon(v,ctx);
  check(ctx,(v.authorized_plan_id===null)===(v.descriptor_digest===null),"Partial plan binding");
  const factIds=[...new Set(v.claims.flatMap(c=>c.required_fact_ids))];
  check(ctx,sameSet(v.satisfied_fact_ids,factIds),"Satisfied fact/claim mismatch");
  if(v.decision==="answer")check(ctx,v.authorized_plan_id!==null&&v.descriptor_digest!==null&&v.sources.length>0&&v.claims.length>0&&v.merchant_evidence_verified&&v.confidence.signals.evidence>0,"Merchant factual answer lacks evidence");
  check(ctx,unique(v.sources.map(s=>s.ref))&&unique(v.sources.map(s=>s.receipt_id)),"Duplicate response source");
  for(const source of v.sources)check(ctx,source.execution_id===v.execution_id&&source.merchant_id===v.merchant_id&&source.policy_identity===v.policy_identity&&source.policy_revision===v.policy_revision&&
    source.authorized_plan_id===v.authorized_plan_id&&source.descriptor_digest===v.descriptor_digest,"Response source scope mismatch");
  for(const claim of v.claims){
    const source=v.sources.find(s=>s.ref===claim.source_ref);
    check(ctx,!!source,"Unknown claim source");
    if(claim.kind==="exact_span"){
      check(ctx,source?.provenance.kind==="original_span"&&source.provenance.original_spans.some(s=>canonicalJson(s)===canonicalJson(claim.original_span))&&
        source.provenance.normalized_spans.some(s=>canonicalJson(s)===canonicalJson(claim.normalized_span)),"Unregistered claim spans");
    } else check(ctx,source?.provenance.kind==="canonical_row","Canonical claim source mismatch");
  }
  check(ctx,v.sources.every(s=>v.claims.some(c=>c.source_ref===s.ref)),"Unused response source");
}
function refineGeneralChatResponse(v: z.infer<typeof GeneralChatResponseShapeSchema>,ctx:z.RefinementCtx):void {
  responseCommon(v,ctx);
  check(ctx,v.confidence.signals.evidence===0&&v.generation.model_call_count<=1,"General metadata claims merchant evidence/calls");
}
function refineDeterministicChatResponse(v: z.infer<typeof DeterministicChatResponseShapeSchema>,ctx:z.RefinementCtx):void {
  responseCommon(v,ctx);
  check(ctx,v.confidence.signals.evidence===0&&v.generation.model_call_count===0,"Deterministic response claims model/evidence");
}
/** Compare only against a trusted Backend plan. This helper does not authenticate it. */
export function responseMatchesPlan(response: ChatResponse, trusted: AuthorizedPlan): boolean {
  if(response.response_class!=="merchant_qa")return false;
  return response.execution_id===trusted.execution_id&&response.merchant_id===trusted.merchant_id&&
    response.policy_identity===trusted.policy_identity&&response.policy_revision===trusted.policy_revision&&
    response.authorized_plan_id===trusted.authorized_plan_id&&response.descriptor_digest===trusted.descriptor_digest&&
    (response.decision!=="answer"||sameSet(response.satisfied_fact_ids,trusted.approved_fact_ids));
}
/** Transport equality only, never tenant authority or source verification. */
export function responseMatchesRequest(response: ChatResponse, request: ChatRequest): boolean {
  return response.request_id===request.request_id&&response.execution_id===request.execution.id&&response.merchant_id===request.merchant_id&&
    response.customer_id===request.customer.id&&response.conversation_id===request.conversation_id&&response.message_id===request.message.id&&
    response.channel_id===request.channel_id&&response.policy_identity===request.policy.identity&&response.policy_revision===request.policy.revision&&
    (response.response_class===request.response_class||response.response_class==="deterministic");
}

/** Exact general model input only; transport identity and permissions never project. */
export function projectGeneralModelContext(request: unknown): SafeGeneralContext {
  return GeneralChatRequestSchema.parse(request).ai_context;
}
