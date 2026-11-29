-- P2 X10: structural integrity only; provider proof verification is P3.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

-- CreateIndex
CREATE INDEX "ai_executions_merchant_id_request_id_idx" ON "ai_executions"("merchant_id", "request_id");

-- CreateIndex
CREATE INDEX "ai_executions_merchant_authorization_deadline_idx" ON "ai_executions"("merchant_id", "authorization_state", "work_deadline");

-- CreateIndex
CREATE INDEX "ai_executions_merchant_decision_deadline_idx" ON "ai_executions"("merchant_id", "decision_state", "decision_deadline");

-- CreateIndex
CREATE INDEX "ai_executions_merchant_delivery_deadline_idx" ON "ai_executions"("merchant_id", "delivery_state", "delivery_deadline");

-- CreateIndex
CREATE INDEX "ai_executions_runtime_resource_epoch_idx" ON "ai_executions"("runtime_id", "resource_state", "runtime_epoch");

-- CreateIndex
CREATE INDEX "ai_executions_channel_id_idx" ON "ai_executions"("channel_id");

-- CreateIndex
CREATE INDEX "ai_executions_customer_id_idx" ON "ai_executions"("customer_id");

-- CreateIndex
CREATE INDEX "ai_executions_conversation_id_idx" ON "ai_executions"("conversation_id");

-- CreateIndex
CREATE INDEX "ai_executions_inbound_message_id_idx" ON "ai_executions"("inbound_message_id");

-- CreateIndex
CREATE INDEX "ai_executions_actor_membership_id_idx" ON "ai_executions"("actor_membership_id");

-- CreateIndex
CREATE INDEX "ai_executions_session_authority_id_idx" ON "ai_executions"("session_authority_id");

ALTER TABLE public.ai_executions
  ADD CONSTRAINT ai_executions_identity_check CHECK (
    length(btrim(request_id)) BETWEEN 1 AND 128 AND length(btrim(runtime_id)) BETWEEN 1 AND 64
    AND request_digest ~ '^[0-9a-f]{64}$' AND capability_hash ~ '^[0-9a-f]{64}$'
    AND policy_identity ~ '^[0-9a-f]{64}$' AND policy_revision >= 0
    AND row_version BETWEEN 0 AND 9007199254740991
    AND ledger_sequence BETWEEN 0 AND 9007199254740991
    AND ((worker_id IS NULL AND owner_fence IS NULL) OR
         (worker_id IS NOT NULL AND owner_fence IS NOT NULL AND length(btrim(worker_id)) BETWEEN 1 AND 64))
  ),
  ADD CONSTRAINT ai_executions_scope_check CHECK (
    (purpose = 'chat_line' AND channel_id IS NOT NULL AND customer_id IS NOT NULL
      AND conversation_id IS NOT NULL AND inbound_message_id IS NOT NULL
      AND actor_user_id IS NULL AND actor_membership_id IS NULL AND session_authority_id IS NULL
      AND scoped_operation IS NULL AND activation_epoch IS NOT NULL AND credential_revision >= 1
      AND credential_revision IS NOT NULL AND response_class IN ('merchant_qa','general_knowledge','deterministic')
      AND decision_state <> 'not_applicable' AND delivery_state <> 'not_applicable') OR
    (purpose IN ('mcp_tool','mcp_resource') AND channel_id IS NULL AND customer_id IS NULL
      AND conversation_id IS NULL AND inbound_message_id IS NULL
      AND actor_user_id IS NOT NULL AND actor_membership_id IS NOT NULL AND session_authority_id IS NOT NULL
      AND activation_epoch IS NULL AND credential_revision IS NULL AND scoped_operation IS NOT NULL
      AND response_class = 'deterministic' AND decision_state = 'not_applicable' AND delivery_state = 'not_applicable')
  ),
  ADD CONSTRAINT ai_executions_deadlines_check CHECK (
    created_at <= work_deadline AND work_deadline <= decision_deadline AND decision_deadline <= delivery_deadline
    AND created_at >= TIMESTAMPTZ '1970-01-01 00:00:00+00' AND delivery_deadline <= to_timestamp(8640000000000)
  ),
  ADD CONSTRAINT ai_executions_states_check CHECK (
    authorization_state IN ('issued','live','revoked','expired','closed')
    AND decision_state IN ('pending','validating','accepted','rejected','failed','suppressed','not_applicable')
    AND resource_state IN ('not_required','queued','owned','draining','released')
    AND delivery_state IN ('not_applicable','unreserved','reserved','sending','delivered','rejected','unknown','suppressed')
    AND (delivery_state IN ('not_applicable','unreserved') OR decision_state = 'accepted')
    AND (resource_state NOT IN ('owned','draining') OR worker_id IS NOT NULL)
  ),
  ADD CONSTRAINT ai_executions_counts_check CHECK (
    generation_outstanding BETWEEN 0 AND 1 AND embedding_outstanding BETWEEN 0 AND 3
    AND generation_outstanding + embedding_outstanding <= 3
    AND sql_outstanding BETWEEN 0 AND 1 AND callback_outstanding BETWEEN 0 AND 1
    AND cpu_outstanding BETWEEN 0 AND 1 AND build_outstanding BETWEEN 0 AND 1
    AND (resource_state IN ('owned','draining') OR
      generation_outstanding + embedding_outstanding + sql_outstanding + callback_outstanding + cpu_outstanding + build_outstanding = 0)
  );

-- Closed-object and numeric helpers never use privileged execution context.
CREATE FUNCTION public.chatto_json_keys(v JSONB, expected TEXT[]) RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE actual TEXT[];
BEGIN
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
  SELECT array_agg(k ORDER BY k) INTO actual FROM jsonb_object_keys(v) k;
  RETURN coalesce(actual, ARRAY[]::TEXT[]) = ARRAY(SELECT x FROM unnest(expected) x ORDER BY x);
END $$;
CREATE FUNCTION public.chatto_json_integer(v JSONB, minimum NUMERIC, maximum NUMERIC) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT CASE WHEN jsonb_typeof(v) = 'number' THEN
    v::TEXT::NUMERIC BETWEEN minimum AND maximum AND trunc(v::TEXT::NUMERIC) = v::TEXT::NUMERIC
    ELSE false END
$$;
CREATE FUNCTION public.chatto_json_uuid(v JSONB) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT coalesce(jsonb_typeof(v) = 'string' AND v #>> '{}' ~
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', false)
$$;

CREATE FUNCTION public.chatto_validate_execution_ledger(e public.ai_executions) RETURNS VOID
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  op JSONB; obs JSONB; proof JSONB; parent JSONB; build JSONB; receipt JSONB;
  operation_ids TEXT[] := ARRAY[]::TEXT[]; observation_ids TEXT[] := ARRAY[]::TEXT[];
  proof_ids TEXT[] := ARRAY[]::TEXT[]; receipt_ids TEXT[] := ARRAY[]::TEXT[];
  sequences BIGINT[] := ARRAY[]::BIGINT[]; expected_children TEXT[]; actual_children TEXT[];
  n BIGINT; through_seq BIGINT; counts INTEGER[] := ARRAY[0,0,0,0,0,0];
  kinds TEXT[] := ARRAY['generation','embedding','sql_statement','backend_callback','cpu_stage','shared_index_build'];
  expected_observation TEXT[] := ARRAY['complete_body','complete_body','statement_settled','complete_body','cpu_settled','build_settled'];
  idx INTEGER; valid_permissions TEXT[] := ARRAY[
    'knowledge.version','knowledge.snapshot','knowledge.query','evidence.use','execution.checkpoint','general.generate',
    'tool.classify_intent','tool.build_context','tool.retrieve_knowledge','tool.load_customer_memory','tool.evaluate_guardrails',
    'tool.draft_mock_reply','tool.evaluate_reply','tool.create_embedding','tool.calculate_confidence','tool.validate_output',
    'resource.guardrail_policy','resource.handover_policy','resource.merchant_profile','resource.knowledge_documents','resource.vector_documents'];
BEGIN
  IF jsonb_typeof(e.allowed_operations) IS DISTINCT FROM 'array' OR jsonb_array_length(e.allowed_operations) > 21
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(e.allowed_operations) x
      WHERE jsonb_typeof(x) <> 'string' OR NOT (x #>> '{}' = ANY(valid_permissions)))
    OR (SELECT count(*) <> count(DISTINCT x) FROM jsonb_array_elements(e.allowed_operations) x) THEN
    RAISE EXCEPTION 'Invalid execution permission set' USING ERRCODE = '23514';
  END IF;
  IF e.response_class = 'general_knowledge' AND
    NOT (e.allowed_operations @> '["execution.checkpoint","general.generate"]' AND jsonb_array_length(e.allowed_operations) = 2) THEN
    RAISE EXCEPTION 'General execution permissions invalid' USING ERRCODE = '23514';
  END IF;
  IF e.response_class <> 'general_knowledge' AND e.allowed_operations ? 'general.generate' THEN
    RAISE EXCEPTION 'Execution cannot upgrade to general' USING ERRCODE = '23514';
  END IF;
  IF e.purpose <> 'chat_line' AND (
    NOT (e.allowed_operations ? e.scoped_operation) OR
    (e.purpose = 'mcp_tool' AND e.scoped_operation NOT LIKE 'tool.%') OR
    (e.purpose = 'mcp_resource' AND e.scoped_operation NOT LIKE 'resource.%')) THEN
    RAISE EXCEPTION 'MCP operation binding invalid' USING ERRCODE = '23514';
  END IF;
  IF jsonb_typeof(e.evidence_ledger) IS DISTINCT FROM 'array' OR jsonb_array_length(e.evidence_ledger) > 160
    OR octet_length(e.evidence_ledger::TEXT) > 524288 THEN
    RAISE EXCEPTION 'Evidence ledger bound exceeded' USING ERRCODE = '23514';
  END IF;
  FOR receipt IN SELECT x FROM jsonb_array_elements(e.evidence_ledger) x LOOP
    IF NOT public.chatto_json_keys(receipt, ARRAY['ref','receipt_id','merchant_id','source_type','source_id','product_id','variant_id',
      'title','origin','knowledge_version','snapshot_id','content_hash','execution_id','policy_identity','policy_revision',
      'authorized_plan_id','descriptor_digest','observed_at','provenance'])
      OR NOT public.chatto_json_uuid(receipt->'receipt_id')
      OR receipt->>'receipt_id' = ANY(receipt_ids)
      OR receipt->>'execution_id' IS DISTINCT FROM e.id::TEXT
      OR receipt->>'merchant_id' IS DISTINCT FROM e.merchant_id::TEXT
      OR receipt->>'policy_identity' IS DISTINCT FROM e.policy_identity
      OR receipt->>'policy_revision' IS DISTINCT FROM e.policy_revision::TEXT
      OR e.response_class = 'general_knowledge' THEN
      RAISE EXCEPTION 'Evidence receipt binding invalid' USING ERRCODE = '23514';
    END IF;
    receipt_ids := array_append(receipt_ids, receipt->>'receipt_id');
  END LOOP;
  IF jsonb_typeof(e.registered_operations) IS DISTINCT FROM 'array' OR jsonb_array_length(e.registered_operations) > 256
    OR jsonb_typeof(e.terminal_observations) IS DISTINCT FROM 'array' OR jsonb_array_length(e.terminal_observations) > 256
    OR jsonb_typeof(e.terminal_proofs) IS DISTINCT FROM 'array' OR jsonb_array_length(e.terminal_proofs) > 256
    OR jsonb_typeof(e.shared_build_ownership) IS DISTINCT FROM 'array' OR jsonb_array_length(e.shared_build_ownership) > 1
    OR jsonb_typeof(e.terminal_proof_summary) IS DISTINCT FROM 'array' OR jsonb_array_length(e.terminal_proof_summary) > 256
    OR octet_length(jsonb_build_array(e.registered_operations,e.terminal_observations,e.terminal_proofs,
       e.compacted_ledger,e.shared_build_ownership,e.terminal_proof_summary)::TEXT) > 5242880 THEN
    RAISE EXCEPTION 'Operation ledger bound exceeded' USING ERRCODE = '23514';
  END IF;
  IF NOT public.chatto_json_keys(e.compacted_ledger, ARRAY['through_sequence','terminal_count','digest'])
    OR NOT public.chatto_json_integer(e.compacted_ledger->'through_sequence',0,9007199254740991)
    OR NOT public.chatto_json_integer(e.compacted_ledger->'terminal_count',0,9007199254740991) THEN
    RAISE EXCEPTION 'Invalid compaction summary' USING ERRCODE = '23514';
  END IF;
  through_seq := (e.compacted_ledger->>'through_sequence')::NUMERIC::BIGINT;
  IF (e.compacted_ledger->>'terminal_count')::NUMERIC <> through_seq OR
    (through_seq = 0 AND e.compacted_ledger->'digest' <> 'null'::JSONB) OR
    (through_seq > 0 AND (jsonb_typeof(e.compacted_ledger->'digest') <> 'string' OR
       e.compacted_ledger->>'digest' !~ '^[0-9a-f]{64}$')) THEN
    RAISE EXCEPTION 'Invalid compaction digest/count' USING ERRCODE = '23514';
  END IF;
  FOR op IN SELECT x FROM jsonb_array_elements(e.registered_operations) x LOOP
    IF NOT public.chatto_json_keys(op, ARRAY['operation_id','kind','parent_operation_id','correlation_id','sequence','registered_at_ms'])
      OR NOT public.chatto_json_uuid(op->'operation_id') OR op->>'kind' IS NULL OR NOT (op->>'kind' = ANY(kinds))
      OR (op->'parent_operation_id' <> 'null'::JSONB AND NOT public.chatto_json_uuid(op->'parent_operation_id'))
      OR jsonb_typeof(op->'correlation_id') <> 'string' OR length(op->>'correlation_id') NOT BETWEEN 1 AND 128
      OR NOT public.chatto_json_integer(op->'sequence',1,9007199254740991)
      OR NOT public.chatto_json_integer(op->'registered_at_ms',0,8640000000000000)
      OR op->>'operation_id' = ANY(operation_ids) THEN
      RAISE EXCEPTION 'Invalid operation registration' USING ERRCODE = '23514';
    END IF;
    operation_ids := array_append(operation_ids, op->>'operation_id');
    sequences := array_append(sequences, (op->>'sequence')::NUMERIC::BIGINT);
    IF op->'parent_operation_id' <> 'null'::JSONB THEN
      SELECT x INTO parent FROM jsonb_array_elements(e.registered_operations) x WHERE x->>'operation_id' = op->>'parent_operation_id';
      IF parent IS NULL OR parent->>'kind' <> 'shared_index_build' OR op->>'kind' = 'shared_index_build' THEN
        RAISE EXCEPTION 'Invalid shared operation parent' USING ERRCODE = '23514';
      END IF;
    END IF;
  END LOOP;
  IF e.ledger_sequence <> through_seq + cardinality(sequences) THEN
    RAISE EXCEPTION 'Operation sequence/count mismatch' USING ERRCODE = '23514';
  END IF;
  IF ARRAY(SELECT x FROM unnest(sequences) x ORDER BY x) <>
       ARRAY(SELECT generate_series(through_seq+1,e.ledger_sequence)) THEN
    RAISE EXCEPTION 'Operation sequence gap or duplicate' USING ERRCODE = '23514';
  END IF;
  FOR obs IN SELECT x FROM jsonb_array_elements(e.terminal_observations) x LOOP
    IF NOT public.chatto_json_uuid(obs->'operation_id') OR obs->>'status' IS NULL
      OR (obs->>'status' = 'uncertain' AND obs->>'reason' IS NULL)
      OR NOT (obs->>'operation_id' = ANY(operation_ids)) OR obs->>'operation_id' = ANY(observation_ids)
      OR NOT ((obs->>'status' = 'terminal' AND public.chatto_json_keys(obs,ARRAY['operation_id','status','proof_id'])
          AND public.chatto_json_uuid(obs->'proof_id')) OR
        (obs->>'status' = 'uncertain' AND public.chatto_json_keys(obs,ARRAY['operation_id','status','proof_id','reason'])
          AND obs->'proof_id' = 'null'::JSONB AND obs->>'reason' IN
          ('transport_closed','partial_body','cancel_requested','lease_expired','worker_exit','unsettled_statement','unknown'))) THEN
      RAISE EXCEPTION 'Invalid operation observation' USING ERRCODE = '23514';
    END IF;
    observation_ids := array_append(observation_ids,obs->>'operation_id');
  END LOOP;
  FOR proof IN SELECT x FROM jsonb_array_elements(e.terminal_proofs) x LOOP
    SELECT x INTO op FROM jsonb_array_elements(e.registered_operations) x WHERE x->>'operation_id' = proof->>'operation_id';
    SELECT x INTO obs FROM jsonb_array_elements(e.terminal_observations) x WHERE x->>'operation_id' = proof->>'operation_id';
    idx := array_position(kinds,proof->>'kind');
    IF NOT public.chatto_json_keys(proof,ARRAY['proof_id','operation_id','kind','observation','observed_at_ms','body_digest','recovery_record_id'])
      OR NOT public.chatto_json_uuid(proof->'proof_id') OR proof->>'proof_id' = ANY(proof_ids)
      OR op IS NULL OR idx IS NULL OR proof->>'kind' IS DISTINCT FROM op->>'kind'
      OR obs->>'status' IS DISTINCT FROM 'terminal' OR obs->>'proof_id' IS DISTINCT FROM proof->>'proof_id'
      OR NOT public.chatto_json_integer(proof->'observed_at_ms',0,8640000000000000)
      OR (proof->>'observed_at_ms')::NUMERIC < (op->>'registered_at_ms')::NUMERIC THEN
      RAISE EXCEPTION 'Invalid terminal proof binding' USING ERRCODE = '23514';
    END IF;
    IF proof->>'observation' = 'runtime_reset_verified' THEN
      IF NOT public.chatto_json_uuid(proof->'recovery_record_id') OR proof->'body_digest' <> 'null'::JSONB THEN
        RAISE EXCEPTION 'Reset proof requires recovery correlation' USING ERRCODE = '23514';
      END IF;
    ELSIF proof->>'observation' IS DISTINCT FROM expected_observation[idx]
      OR proof->'recovery_record_id' <> 'null'::JSONB
      OR (proof->>'observation' = 'complete_body' AND
        (jsonb_typeof(proof->'body_digest') <> 'string' OR proof->>'body_digest' !~ '^[0-9a-f]{64}$'))
      OR (proof->>'observation' <> 'complete_body' AND proof->'body_digest' <> 'null'::JSONB) THEN
      RAISE EXCEPTION 'Terminal proof kind/body mismatch' USING ERRCODE = '23514';
    END IF;
    proof_ids := array_append(proof_ids,proof->>'proof_id');
  END LOOP;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(e.terminal_observations) x
      WHERE x->>'status' = 'terminal' AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(e.terminal_proofs) p
        WHERE p->>'proof_id'=x->>'proof_id' AND p->>'operation_id'=x->>'operation_id'))
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(e.terminal_proof_summary) x WHERE NOT public.chatto_json_uuid(x))
    OR ARRAY(SELECT x #>> '{}' FROM jsonb_array_elements(e.terminal_proof_summary) x ORDER BY 1) <>
       ARRAY(SELECT x FROM unnest(proof_ids) x ORDER BY x) THEN
    RAISE EXCEPTION 'Terminal proof summary mismatch' USING ERRCODE = '23514';
  END IF;
  FOR op IN SELECT x FROM jsonb_array_elements(e.registered_operations) x LOOP
    SELECT x INTO obs FROM jsonb_array_elements(e.terminal_observations) x WHERE x->>'operation_id' = op->>'operation_id';
    IF obs IS NULL OR obs->>'status' <> 'terminal' THEN
      idx := array_position(kinds,op->>'kind'); counts[idx] := counts[idx]+1;
    END IF;
  END LOOP;
  IF counts <> ARRAY[e.generation_outstanding,e.embedding_outstanding,e.sql_outstanding,e.callback_outstanding,e.cpu_outstanding,e.build_outstanding] THEN
    RAISE EXCEPTION 'Outstanding counters disagree with durable operations' USING ERRCODE = '23514';
  END IF;
  IF counts[6] <> jsonb_array_length(e.shared_build_ownership) THEN
    RAISE EXCEPTION 'Shared build anchor missing' USING ERRCODE = '23514';
  END IF;
  FOR build IN SELECT x FROM jsonb_array_elements(e.shared_build_ownership) x LOOP
    IF NOT public.chatto_json_keys(build,ARRAY['anchor_operation_id','waiter_execution_ids','child_operation_ids'])
      OR NOT public.chatto_json_uuid(build->'anchor_operation_id')
      OR jsonb_typeof(build->'waiter_execution_ids') <> 'array' OR jsonb_array_length(build->'waiter_execution_ids') > 32
      OR jsonb_typeof(build->'child_operation_ids') <> 'array' OR jsonb_array_length(build->'child_operation_ids') > 6
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(build->'waiter_execution_ids') x WHERE NOT public.chatto_json_uuid(x))
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(build->'child_operation_ids') x WHERE NOT public.chatto_json_uuid(x))
      OR (SELECT count(*) <> count(DISTINCT x) FROM jsonb_array_elements(build->'waiter_execution_ids') x)
      OR (SELECT count(*) <> count(DISTINCT x) FROM jsonb_array_elements(build->'child_operation_ids') x) THEN
      RAISE EXCEPTION 'Invalid shared ownership bounds' USING ERRCODE = '23514';
    END IF;
    SELECT x INTO op FROM jsonb_array_elements(e.registered_operations) x WHERE x->>'operation_id' = build->>'anchor_operation_id';
    SELECT x INTO obs FROM jsonb_array_elements(e.terminal_observations) x WHERE x->>'operation_id' = build->>'anchor_operation_id';
    IF op IS NULL OR op->>'kind' <> 'shared_index_build' OR obs->>'status' = 'terminal' THEN
      RAISE EXCEPTION 'Shared anchor is not outstanding' USING ERRCODE = '23514';
    END IF;
    SELECT array_agg(x->>'operation_id' ORDER BY x->>'operation_id') INTO expected_children
      FROM jsonb_array_elements(e.registered_operations) x WHERE x->>'parent_operation_id' = build->>'anchor_operation_id'
        AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(e.terminal_observations) y
          WHERE y->>'operation_id' = x->>'operation_id' AND y->>'status' = 'terminal');
    SELECT array_agg(x #>> '{}' ORDER BY x #>> '{}') INTO actual_children FROM jsonb_array_elements(build->'child_operation_ids') x;
    IF coalesce(expected_children,ARRAY[]::TEXT[]) <> coalesce(actual_children,ARRAY[]::TEXT[]) THEN
      RAISE EXCEPTION 'Shared child ownership mismatch' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(e.registered_operations) x
    WHERE x->'parent_operation_id' <> 'null'::JSONB
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(e.terminal_observations) y WHERE y->>'operation_id'=x->>'operation_id' AND y->>'status'='terminal')
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(e.shared_build_ownership) y WHERE y->>'anchor_operation_id'=x->>'parent_operation_id')) THEN
    RAISE EXCEPTION 'Unsettled shared child lost its anchor' USING ERRCODE = '23514';
  END IF;
END $$;

CREATE FUNCTION public.chatto_execution_terminal(e public.ai_executions) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT e.authorization_state NOT IN ('issued','live')
    AND e.decision_state IN ('accepted','rejected','failed','suppressed','not_applicable')
    AND e.resource_state IN ('released','not_required')
    AND e.delivery_state IN ('not_applicable','delivered','rejected','unknown','suppressed')
    AND e.generation_outstanding + e.embedding_outstanding + e.sql_outstanding + e.callback_outstanding + e.cpu_outstanding + e.build_outstanding = 0
    AND e.shared_build_ownership = '[]'::JSONB
$$;

CREATE FUNCTION public.chatto_guard_execution_write() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  item JSONB; current_item JSONB; old_observation JSONB; current_observation JSONB;
  through_seq BIGINT; old_through BIGINT;
BEGIN
  PERFORM public.chatto_validate_execution_ledger(NEW);
  IF TG_OP = 'INSERT' THEN
    IF NEW.authorization_state <> 'issued' OR NEW.resource_state <> 'not_required'
      OR NEW.row_version <> 0 OR NEW.ledger_sequence <> 0 OR NEW.registered_operations <> '[]'::JSONB
      OR NEW.terminal_observations <> '[]'::JSONB OR NEW.terminal_proofs <> '[]'::JSONB
      OR NEW.shared_build_ownership <> '[]'::JSONB OR NEW.terminal_proof_summary <> '[]'::JSONB
      OR NEW.evidence_ledger <> '[]'::JSONB OR NEW.compacted_ledger <> '{"through_sequence":0,"terminal_count":0,"digest":null}'::JSONB
      OR NEW.worker_id IS NOT NULL OR NEW.owner_fence IS NOT NULL OR NEW.owner_lease_until IS NOT NULL OR NEW.lease_observed_at IS NOT NULL
      OR (NEW.purpose='chat_line' AND (NEW.decision_state<>'pending' OR NEW.delivery_state<>'unreserved')) THEN
      RAISE EXCEPTION 'Execution must begin unclaimed with empty ledgers' USING ERRCODE='23514';
    END IF;
    IF NEW.purpose='chat_line' AND NOT EXISTS (SELECT 1 FROM public.messages m
      JOIN public.channels c ON c.id=NEW.channel_id AND c.merchant_id=NEW.merchant_id
      JOIN public.platforms p ON p.id=c.platform_id AND lower(btrim(p.code))='line'
      WHERE m.id=NEW.inbound_message_id AND m.merchant_id=NEW.merchant_id
        AND m.conversation_id=NEW.conversation_id AND m.sender_type='customer') THEN
      RAISE EXCEPTION 'LINE execution requires persisted customer inbound' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;

  -- Policy/permissions, original runtime and deadlines never drift in-place.
  IF ROW(NEW.id,NEW.merchant_id,NEW.request_id,NEW.purpose,NEW.scoped_operation,NEW.request_digest,NEW.capability_hash,
      NEW.channel_id,NEW.customer_id,NEW.conversation_id,NEW.inbound_message_id,NEW.actor_user_id,NEW.actor_membership_id,
      NEW.session_authority_id,NEW.policy_identity,NEW.policy_revision,NEW.allowed_operations,NEW.response_class,
      NEW.activation_epoch,NEW.credential_revision,NEW.work_deadline,NEW.decision_deadline,NEW.delivery_deadline,
      NEW.runtime_id,NEW.runtime_epoch,NEW.created_at) IS DISTINCT FROM
     ROW(OLD.id,OLD.merchant_id,OLD.request_id,OLD.purpose,OLD.scoped_operation,OLD.request_digest,OLD.capability_hash,
      OLD.channel_id,OLD.customer_id,OLD.conversation_id,OLD.inbound_message_id,OLD.actor_user_id,OLD.actor_membership_id,
      OLD.session_authority_id,OLD.policy_identity,OLD.policy_revision,OLD.allowed_operations,OLD.response_class,
      OLD.activation_epoch,OLD.credential_revision,OLD.work_deadline,OLD.decision_deadline,OLD.delivery_deadline,
      OLD.runtime_id,OLD.runtime_epoch,OLD.created_at)
    OR NEW.row_version <> OLD.row_version + 1 THEN
    RAISE EXCEPTION 'Execution identity immutable; update requires version plus one' USING ERRCODE='23514';
  END IF;
  IF NEW.authorization_state <> OLD.authorization_state AND NOT (
    (OLD.authorization_state='issued' AND NEW.authorization_state IN ('live','revoked','expired')) OR
    (OLD.authorization_state='live' AND NEW.authorization_state IN ('revoked','expired','closed'))) THEN
    RAISE EXCEPTION 'Invalid authorization transition' USING ERRCODE='23514';
  END IF;
  IF NEW.decision_state <> OLD.decision_state AND NOT (
    (OLD.decision_state='pending' AND NEW.decision_state IN ('validating','failed','suppressed')) OR
    (OLD.decision_state='validating' AND NEW.decision_state IN ('accepted','rejected','failed','suppressed'))) THEN
    RAISE EXCEPTION 'Invalid decision transition' USING ERRCODE='23514';
  END IF;
  IF NEW.resource_state <> OLD.resource_state AND NOT (
    (OLD.resource_state='not_required' AND NEW.resource_state IN ('queued','owned')) OR
    (OLD.resource_state='queued' AND NEW.resource_state IN ('owned','released')) OR
    (OLD.resource_state='owned' AND NEW.resource_state IN ('draining','released')) OR
    (OLD.resource_state='draining' AND NEW.resource_state='released')) THEN
    RAISE EXCEPTION 'Invalid resource transition' USING ERRCODE='23514';
  END IF;
  IF NEW.delivery_state <> OLD.delivery_state AND NOT (
    (OLD.delivery_state='unreserved' AND NEW.delivery_state='reserved') OR
    (OLD.delivery_state='reserved' AND NEW.delivery_state IN ('sending','suppressed')) OR
    (OLD.delivery_state='sending' AND NEW.delivery_state IN ('delivered','rejected','unknown'))) THEN
    RAISE EXCEPTION 'Invalid delivery transition' USING ERRCODE='23514';
  END IF;
  IF (NEW.authorization_state='live' AND OLD.authorization_state<>'live'
      OR NEW.resource_state IN ('queued','owned') AND NEW.resource_state<>OLD.resource_state)
    AND (NEW.authorization_state<>'live' OR clock_timestamp() > NEW.work_deadline) THEN
    RAISE EXCEPTION 'New work requires live authorization before work deadline' USING ERRCODE='23514';
  END IF;
  IF NEW.decision_state<>OLD.decision_state AND NEW.decision_state IN ('validating','accepted')
    AND (OLD.authorization_state<>'live' OR NEW.authorization_state NOT IN ('live','closed')
      OR clock_timestamp() > NEW.decision_deadline) THEN
    RAISE EXCEPTION 'Decision requires current authorization and decision deadline' USING ERRCODE='23514';
  END IF;
  IF OLD.worker_id IS NOT NULL AND ROW(NEW.worker_id,NEW.owner_fence) IS DISTINCT FROM ROW(OLD.worker_id,OLD.owner_fence)
    OR OLD.worker_id IS NULL AND NEW.worker_id IS NOT NULL AND
       NOT (OLD.resource_state IN ('not_required','queued') AND NEW.resource_state='owned') THEN
    RAISE EXCEPTION 'Owner is bound once at admission' USING ERRCODE='23514';
  END IF;
  IF NEW.delivery_state='reserved' AND OLD.delivery_state<>'reserved' AND NOT EXISTS (
    SELECT 1 FROM public.ai_action_logs a WHERE a.execution_id=NEW.id AND a.merchant_id=NEW.merchant_id
      AND a.logical_decision_key=NEW.merchant_id::TEXT||':'||NEW.inbound_message_id::TEXT||':ai_reply') THEN
    RAISE EXCEPTION 'Delivery reservation requires associated logical decision' USING ERRCODE='23514';
  END IF;

  through_seq := (NEW.compacted_ledger->>'through_sequence')::NUMERIC::BIGINT;
  old_through := (OLD.compacted_ledger->>'through_sequence')::NUMERIC::BIGINT;
  IF NEW.ledger_sequence<OLD.ledger_sequence OR through_seq<old_through OR through_seq>OLD.ledger_sequence
    OR (through_seq=old_through AND NEW.compacted_ledger IS DISTINCT FROM OLD.compacted_ledger) THEN
    RAISE EXCEPTION 'Ledger sequence/compaction cannot move backwards or skip unseen work' USING ERRCODE='23514';
  END IF;
  FOR item IN SELECT x FROM jsonb_array_elements(OLD.registered_operations) x LOOP
    SELECT x INTO current_item FROM jsonb_array_elements(NEW.registered_operations) x WHERE x->>'operation_id'=item->>'operation_id';
    SELECT x INTO old_observation FROM jsonb_array_elements(OLD.terminal_observations) x WHERE x->>'operation_id'=item->>'operation_id';
    IF current_item IS NULL THEN
      IF old_observation->>'status' IS DISTINCT FROM 'terminal' OR (item->>'sequence')::NUMERIC > through_seq THEN
        RAISE EXCEPTION 'Compaction cannot forget unsettled work' USING ERRCODE='23514';
      END IF;
    ELSIF current_item IS DISTINCT FROM item OR (item->>'sequence')::NUMERIC <= through_seq THEN
      RAISE EXCEPTION 'Registration immutable until terminal compaction' USING ERRCODE='23514';
    ELSIF old_observation IS NOT NULL THEN
      SELECT x INTO current_observation FROM jsonb_array_elements(NEW.terminal_observations) x WHERE x->>'operation_id'=item->>'operation_id';
      IF current_observation IS NULL OR (old_observation->>'status'='terminal' AND current_observation IS DISTINCT FROM old_observation) THEN
        RAISE EXCEPTION 'Durable observation cannot be forgotten' USING ERRCODE='23514';
      END IF;
    END IF;
  END LOOP;
  FOR item IN SELECT x FROM jsonb_array_elements(NEW.registered_operations) x LOOP
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(OLD.registered_operations) x WHERE x->>'operation_id'=item->>'operation_id') THEN
      IF (item->>'sequence')::NUMERIC <= OLD.ledger_sequence OR NEW.authorization_state<>'live' OR NEW.resource_state<>'owned'
        OR clock_timestamp() > NEW.work_deadline THEN
        RAISE EXCEPTION 'Registration requires new monotonic sequence and live owned work' USING ERRCODE='23514';
      END IF;
    END IF;
  END LOOP;
  FOR item IN SELECT x FROM jsonb_array_elements(OLD.terminal_proofs) x LOOP
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.registered_operations) x WHERE x->>'operation_id'=item->>'operation_id')
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.terminal_proofs) x WHERE x=item) THEN
      RAISE EXCEPTION 'Settled terminal proof immutable until compaction' USING ERRCODE='23514';
    END IF;
  END LOOP;
  FOR item IN SELECT x FROM jsonb_array_elements(OLD.evidence_ledger) x LOOP
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.evidence_ledger) x WHERE x=item) THEN
      RAISE EXCEPTION 'Registered evidence immutable; retention requires separate review' USING ERRCODE='23514';
    END IF;
  END LOOP;
  IF OLD.decision_state='accepted' AND NEW.evidence_ledger IS DISTINCT FROM OLD.evidence_ledger THEN
    RAISE EXCEPTION 'Accepted decision evidence immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ai_executions_guard_write BEFORE INSERT OR UPDATE ON public.ai_executions
  FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_write();

CREATE FUNCTION public.chatto_guard_ai_decision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE e public.ai_executions;
BEGIN
  IF TG_OP='UPDATE' AND (OLD.action_type='ai_reply_decision' OR NEW.action_type='ai_reply_decision'
      OR OLD.execution_id IS NOT NULL OR NEW.execution_id IS NOT NULL) THEN
    -- Preserve old optional FK SetNull semantics, without permitting caller legacy
    -- promotion, changed payload/key, or a fabricated timestamp cutoff.
    IF OLD.execution_id IS NULL AND NEW.execution_id IS NULL AND OLD.logical_decision_key IS NULL AND NEW.logical_decision_key IS NULL
      AND (to_jsonb(OLD)-ARRAY['conversation_id','customer_id','prompt_version_id']) =
          (to_jsonb(NEW)-ARRAY['conversation_id','customer_id','prompt_version_id'])
      AND (NEW.conversation_id IS NOT DISTINCT FROM OLD.conversation_id OR
        NEW.conversation_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.conversations WHERE id=OLD.conversation_id))
      AND (NEW.customer_id IS NOT DISTINCT FROM OLD.customer_id OR
        NEW.customer_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.customers WHERE id=OLD.customer_id))
      AND (NEW.prompt_version_id IS NOT DISTINCT FROM OLD.prompt_version_id OR
        NEW.prompt_version_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.prompt_versions WHERE id=OLD.prompt_version_id)) THEN
      RETURN NEW;
    END IF;
    IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Logical decision and historical decision payload immutable' USING ERRCODE='23514';
  END IF;
  IF NEW.action_type='ai_reply_decision' THEN
    SELECT * INTO e FROM public.ai_executions WHERE id=NEW.execution_id;
    IF NEW.execution_id IS NULL OR NEW.logical_decision_key IS NULL OR e.id IS NULL OR e.purpose<>'chat_line'
      OR ROW(NEW.merchant_id,NEW.conversation_id,NEW.customer_id) IS DISTINCT FROM ROW(e.merchant_id,e.conversation_id,e.customer_id)
      OR NEW.logical_decision_key IS DISTINCT FROM e.merchant_id::TEXT||':'||e.inbound_message_id::TEXT||':ai_reply' THEN
      RAISE EXCEPTION 'New AI decision requires exact execution and inbound logical key' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ai_action_logs_guard_decision BEFORE INSERT OR UPDATE ON public.ai_action_logs
  FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_ai_decision();

CREATE FUNCTION public.chatto_guard_execution_delete() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF NOT public.chatto_execution_terminal(OLD) THEN
    RAISE EXCEPTION 'Execution retains nonterminal authority, decision, resource or delivery' USING ERRCODE='23514';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER ai_executions_guard_delete BEFORE DELETE ON public.ai_executions
  FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_delete();

CREATE FUNCTION public.chatto_guard_execution_parent_delete() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.ai_executions e WHERE NOT public.chatto_execution_terminal(e) AND
    CASE TG_TABLE_NAME
      WHEN 'merchants' THEN e.merchant_id=OLD.id WHEN 'channels' THEN e.channel_id=OLD.id
      WHEN 'customers' THEN e.customer_id=OLD.id WHEN 'conversations' THEN e.conversation_id=OLD.id
      WHEN 'messages' THEN e.inbound_message_id=OLD.id WHEN 'users' THEN e.actor_user_id=OLD.id
      WHEN 'merchant_users' THEN e.actor_membership_id=OLD.id WHEN 'auth_sessions' THEN e.session_authority_id=OLD.id
      ELSE false END) THEN
    RAISE EXCEPTION 'Parent deletion would lose unsettled execution scope' USING ERRCODE='23514';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER merchants_guard_execution_delete BEFORE DELETE ON public.merchants FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();
CREATE TRIGGER channels_guard_execution_delete BEFORE DELETE ON public.channels FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();
CREATE TRIGGER customers_guard_execution_delete BEFORE DELETE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();
CREATE TRIGGER conversations_guard_execution_delete BEFORE DELETE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();
CREATE TRIGGER messages_guard_execution_delete BEFORE DELETE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();
CREATE TRIGGER users_guard_execution_delete BEFORE DELETE ON public.users FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();
CREATE TRIGGER merchant_users_guard_execution_delete BEFORE DELETE ON public.merchant_users FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();
CREATE TRIGGER auth_sessions_guard_execution_delete BEFORE DELETE ON public.auth_sessions FOR EACH ROW EXECUTE FUNCTION public.chatto_guard_execution_parent_delete();

CREATE FUNCTION public.chatto_preserve_execution_inbound_kind() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF NEW.sender_type IS DISTINCT FROM OLD.sender_type AND EXISTS (
    SELECT 1 FROM public.ai_executions WHERE inbound_message_id=OLD.id) THEN
    RAISE EXCEPTION 'Execution inbound sender binding immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER messages_preserve_execution_inbound BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.chatto_preserve_execution_inbound_kind();

COMMIT;
