BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE ai_playground_sessions (
 id UUID PRIMARY KEY, merchant_id UUID NOT NULL REFERENCES merchants(id), user_id UUID NOT NULL REFERENCES users(id),
 membership_id UUID NOT NULL, auth_session_id UUID NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','RESET')),
 history JSONB NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(history)='array' AND jsonb_array_length(history)<=40),
 pending_execution_id UUID UNIQUE, pending_question VARCHAR(2500), pending_request_id UUID,
 expires_at TIMESTAMPTZ(3) NOT NULL, created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(merchant_id,membership_id,user_id) REFERENCES merchant_users(merchant_id,id,user_id),
 FOREIGN KEY(auth_session_id,user_id) REFERENCES auth_sessions(id,user_id),
 FOREIGN KEY(merchant_id,pending_execution_id) REFERENCES ai_executions(merchant_id,id),
 UNIQUE(merchant_id,pending_execution_id),
 CHECK((pending_execution_id IS NULL AND pending_question IS NULL AND pending_request_id IS NULL) OR
       (pending_execution_id IS NOT NULL AND pending_question IS NOT NULL AND pending_request_id IS NOT NULL))
);
CREATE INDEX ai_playground_sessions_merchant_id_user_id_status_created_at_idx ON ai_playground_sessions(merchant_id,user_id,status,created_at);

-- Preserve both existing production scope branches byte-for-byte in behavior.
-- The new test purpose requires real actor/session/membership FKs and forbids LINE scope.
ALTER TABLE ai_executions DROP CONSTRAINT ai_executions_scope_check;
ALTER TABLE ai_executions ADD CONSTRAINT ai_executions_scope_check CHECK (
 (purpose='chat_line' AND channel_id IS NOT NULL AND customer_id IS NOT NULL AND conversation_id IS NOT NULL AND inbound_message_id IS NOT NULL
  AND actor_user_id IS NULL AND actor_membership_id IS NULL AND session_authority_id IS NULL AND scoped_operation IS NULL
  AND activation_epoch IS NOT NULL AND credential_revision>=1 AND credential_revision IS NOT NULL
  AND response_class IN ('merchant_qa','general_knowledge','deterministic') AND decision_state<>'not_applicable' AND delivery_state<>'not_applicable') OR
 (purpose IN ('mcp_tool','mcp_resource') AND channel_id IS NULL AND customer_id IS NULL AND conversation_id IS NULL AND inbound_message_id IS NULL
  AND actor_user_id IS NOT NULL AND actor_membership_id IS NOT NULL AND session_authority_id IS NOT NULL
  AND activation_epoch IS NULL AND credential_revision IS NULL AND scoped_operation IS NOT NULL
  AND response_class='deterministic' AND decision_state='not_applicable' AND delivery_state='not_applicable') OR
 (purpose='ai_playground' AND channel_id IS NULL AND customer_id IS NULL AND conversation_id IS NULL AND inbound_message_id IS NULL
  AND actor_user_id IS NOT NULL AND actor_membership_id IS NOT NULL AND session_authority_id IS NOT NULL
  AND activation_epoch IS NULL AND credential_revision IS NULL AND scoped_operation IS NULL
  AND response_class='merchant_qa' AND decision_state<>'not_applicable' AND delivery_state='not_applicable'
  AND allowed_operations <@ '["execution.checkpoint","knowledge.version","knowledge.snapshot","knowledge.query"]'::JSONB)
);

-- Narrow the existing MCP-specific check to MCP purposes, rather than implicitly
-- depending on SQL NULL truth semantics for a non-MCP test execution. No ledger,
-- provider-count, immutable identity or state-transition safeguard is removed.
DO $$
DECLARE definition TEXT; changed TEXT;
BEGIN
 SELECT pg_get_functiondef('public.chatto_validate_execution_ledger(public.ai_executions)'::regprocedure) INTO definition;
 changed:=replace(definition, 'IF e.purpose <> ''chat_line'' AND (', 'IF e.purpose IN (''mcp_tool'',''mcp_resource'') AND (');
 IF changed=definition THEN RAISE EXCEPTION 'Unexpected execution ledger function; manual review required'; END IF;
 EXECUTE changed;
END $$;
COMMIT;
