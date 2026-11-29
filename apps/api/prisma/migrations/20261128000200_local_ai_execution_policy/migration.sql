-- P2 DB01/X09. Additive only; historical audits remain NULL-associated.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

-- AlterTable
ALTER TABLE "merchants" ADD COLUMN     "ai_policy_revision" BIGINT NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ai_action_logs" ADD COLUMN     "execution_id" UUID,
ADD COLUMN     "logical_decision_key" VARCHAR(255);

-- CreateTable
CREATE TABLE "ai_executions" (
    "id" UUID NOT NULL,
    "merchant_id" UUID NOT NULL,
    "request_id" VARCHAR(128) NOT NULL,
    "purpose" VARCHAR(20) NOT NULL,
    "scoped_operation" VARCHAR(64),
    "request_digest" VARCHAR(64) NOT NULL,
    "capability_hash" VARCHAR(64) NOT NULL,
    "channel_id" UUID,
    "customer_id" UUID,
    "conversation_id" UUID,
    "inbound_message_id" UUID,
    "actor_user_id" UUID,
    "actor_membership_id" UUID,
    "session_authority_id" UUID,
    "policy_identity" VARCHAR(64) NOT NULL,
    "policy_revision" BIGINT NOT NULL,
    "allowed_operations" JSONB NOT NULL,
    "response_class" VARCHAR(30) NOT NULL,
    "activation_epoch" TIMESTAMP(3),
    "credential_revision" INTEGER,
    "work_deadline" TIMESTAMPTZ(3) NOT NULL,
    "decision_deadline" TIMESTAMPTZ(3) NOT NULL,
    "delivery_deadline" TIMESTAMPTZ(3) NOT NULL,
    "authorization_state" VARCHAR(20) NOT NULL DEFAULT 'issued',
    "decision_state" VARCHAR(20) NOT NULL,
    "resource_state" VARCHAR(20) NOT NULL DEFAULT 'not_required',
    "delivery_state" VARCHAR(20) NOT NULL,
    "row_version" BIGINT NOT NULL DEFAULT 0,
    "runtime_id" VARCHAR(64) NOT NULL,
    "runtime_epoch" UUID NOT NULL,
    "worker_id" VARCHAR(64),
    "owner_fence" UUID,
    "owner_lease_until" TIMESTAMPTZ(3),
    "lease_observed_at" TIMESTAMPTZ(3),
    "evidence_ledger" JSONB NOT NULL DEFAULT '[]',
    "ledger_sequence" BIGINT NOT NULL DEFAULT 0,
    "registered_operations" JSONB NOT NULL DEFAULT '[]',
    "terminal_observations" JSONB NOT NULL DEFAULT '[]',
    "terminal_proofs" JSONB NOT NULL DEFAULT '[]',
    "compacted_ledger" JSONB NOT NULL DEFAULT '{"through_sequence":0,"terminal_count":0,"digest":null}',
    "shared_build_ownership" JSONB NOT NULL DEFAULT '[]',
    "terminal_proof_summary" JSONB NOT NULL DEFAULT '[]',
    "generation_outstanding" INTEGER NOT NULL DEFAULT 0,
    "embedding_outstanding" INTEGER NOT NULL DEFAULT 0,
    "sql_outstanding" INTEGER NOT NULL DEFAULT 0,
    "callback_outstanding" INTEGER NOT NULL DEFAULT 0,
    "cpu_outstanding" INTEGER NOT NULL DEFAULT 0,
    "build_outstanding" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ai_executions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_executions_capability_hash_key" ON "ai_executions"("capability_hash");

-- CreateIndex
CREATE UNIQUE INDEX "ai_executions_merchant_id_id_key" ON "ai_executions"("merchant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_id_user_id_key" ON "auth_sessions"("id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_users_merchant_id_id_user_id_key" ON "merchant_users"("merchant_id", "id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_merchant_id_id_channel_id_key" ON "customers"("merchant_id", "id", "channel_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_merchant_id_id_customer_id_channel_id_key" ON "conversations"("merchant_id", "id", "customer_id", "channel_id");

-- CreateIndex
CREATE UNIQUE INDEX "messages_merchant_id_id_conversation_id_key" ON "messages"("merchant_id", "id", "conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_action_logs_logical_decision_key_key" ON "ai_action_logs"("logical_decision_key");

-- CreateIndex
CREATE UNIQUE INDEX "ai_action_logs_execution_id_key" ON "ai_action_logs"("execution_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_action_logs_merchant_id_execution_id_key" ON "ai_action_logs"("merchant_id", "execution_id");

-- AddForeignKey
ALTER TABLE "ai_action_logs" ADD CONSTRAINT "ai_action_logs_tenant_execution_fkey" FOREIGN KEY ("merchant_id", "execution_id") REFERENCES "ai_executions"("merchant_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_tenant_channel_fkey" FOREIGN KEY ("merchant_id", "channel_id") REFERENCES "channels"("merchant_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_tenant_customer_fkey" FOREIGN KEY ("merchant_id", "customer_id", "channel_id") REFERENCES "customers"("merchant_id", "id", "channel_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_tenant_conversation_fkey" FOREIGN KEY ("merchant_id", "conversation_id", "customer_id", "channel_id") REFERENCES "conversations"("merchant_id", "id", "customer_id", "channel_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_tenant_inbound_fkey" FOREIGN KEY ("merchant_id", "inbound_message_id", "conversation_id") REFERENCES "messages"("merchant_id", "id", "conversation_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_tenant_membership_fkey" FOREIGN KEY ("merchant_id", "actor_membership_id", "actor_user_id") REFERENCES "merchant_users"("merchant_id", "id", "user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ai_executions" ADD CONSTRAINT "ai_executions_actor_session_fkey" FOREIGN KEY ("session_authority_id", "actor_user_id") REFERENCES "auth_sessions"("id", "user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE public.merchants ADD CONSTRAINT merchants_ai_policy_revision_nonnegative
  CHECK (ai_policy_revision >= 0);
ALTER TABLE public.ai_action_logs ADD CONSTRAINT ai_action_logs_decision_pair_check CHECK (
  (logical_decision_key IS NULL AND execution_id IS NULL) OR
  (logical_decision_key IS NOT NULL AND execution_id IS NOT NULL AND action_type = 'ai_reply_decision')
);

CREATE FUNCTION public.chatto_preserve_policy_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.ai_policy_revision <> 0)
    OR (TG_OP = 'UPDATE' AND NEW.ai_policy_revision < OLD.ai_policy_revision) THEN
    RAISE EXCEPTION 'Policy revision cannot be initialized, decreased or reset by a writer'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER merchants_preserve_policy_revision BEFORE INSERT OR UPDATE ON public.merchants
  FOR EACH ROW EXECUTE FUNCTION public.chatto_preserve_policy_revision();

CREATE FUNCTION public.chatto_bump_ai_policy_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  affected UUID[] := ARRAY[]::UUID[];
  setting_ids UUID[] := ARRAY[]::UUID[];
  tenant UUID;
BEGIN
  IF TG_TABLE_NAME = 'ai_settings' THEN
    -- Every stored setting/default source is covered, including legacy rules and
    -- activation. Stored-only columns acquire no new runtime meaning.
    IF TG_OP = 'UPDATE' AND
      (to_jsonb(OLD) - ARRAY['id','created_at','updated_at']) IS NOT DISTINCT FROM
      (to_jsonb(NEW) - ARRAY['id','created_at','updated_at']) THEN RETURN NEW; END IF;
    IF TG_OP <> 'INSERT' THEN affected := array_append(affected, OLD.merchant_id); END IF;
    IF TG_OP <> 'DELETE' THEN affected := array_append(affected, NEW.merchant_id); END IF;
  ELSE
    IF TG_OP = 'UPDATE' AND
      ROW(OLD.ai_settings_id, OLD.text, OLD.sort_order, OLD.is_enabled) IS NOT DISTINCT FROM
      ROW(NEW.ai_settings_id, NEW.text, NEW.sort_order, NEW.is_enabled) THEN RETURN NEW; END IF;
    IF TG_OP <> 'INSERT' THEN setting_ids := array_append(setting_ids, OLD.ai_settings_id); END IF;
    IF TG_OP <> 'DELETE' THEN setting_ids := array_append(setting_ids, NEW.ai_settings_id); END IF;
    SELECT array_agg(DISTINCT merchant_id ORDER BY merchant_id) INTO affected
      FROM public.ai_settings WHERE id = ANY(setting_ids);
    -- On settings cascade the parent is gone; the settings DELETE trigger covers it.
  END IF;
  FOR tenant IN SELECT DISTINCT x FROM unnest(affected) x WHERE x IS NOT NULL ORDER BY x LOOP
    UPDATE public.merchants SET ai_policy_revision = ai_policy_revision + 1 WHERE id = tenant;
  END LOOP;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ai_settings_policy_revision AFTER INSERT OR UPDATE OR DELETE ON public.ai_settings
  FOR EACH ROW EXECUTE FUNCTION public.chatto_bump_ai_policy_revision();
CREATE TRIGGER merchant_ai_rules_policy_revision AFTER INSERT OR UPDATE OR DELETE ON public.merchant_ai_rules
  FOR EACH ROW EXECUTE FUNCTION public.chatto_bump_ai_policy_revision();

COMMIT;
