-- Reviewed existing Phase 2 operations only. Run under the maintenance identity
-- after the approved role is created. No ownership, future-table, schema CREATE,
-- migration-history or administrative grants are made here.
-- Apply to the explicitly selected database after all migrations. Refuse unsafe
-- defaults instead of silently changing other roles or PUBLIC privileges.
BEGIN;
DO $$
DECLARE runtime_oid OID;
BEGIN
  SELECT oid INTO runtime_oid FROM pg_roles WHERE rolname='chatto_api_runtime'
    AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR rolinherit);
  IF runtime_oid IS NULL OR EXISTS (SELECT 1 FROM pg_auth_members WHERE member=runtime_oid)
    OR EXISTS (SELECT 1 FROM pg_database WHERE datname=current_database() AND datdba=runtime_oid)
    OR EXISTS (SELECT 1 FROM pg_namespace WHERE nspowner=runtime_oid)
    OR EXISTS (SELECT 1 FROM pg_class WHERE relowner=runtime_oid)
    OR has_database_privilege('chatto_api_runtime',current_database(),'CREATE')
    OR has_database_privilege('chatto_api_runtime',current_database(),'TEMP')
    OR has_schema_privilege('chatto_api_runtime','public','CREATE')
    OR EXISTS (SELECT 1 FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
      WHERE d.defaclobjtype IN ('r','S','n') AND a.grantee IN (0,runtime_oid)) THEN
    RAISE EXCEPTION 'Runtime role/default privileges require reviewed maintenance provisioning';
  END IF;
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO chatto_api_runtime',current_database());
END $$;
GRANT USAGE ON SCHEMA public TO chatto_api_runtime;

GRANT SELECT, INSERT ON TABLE users, customers, merchant_users TO chatto_api_runtime;
-- LINE profile cache only; customer identity, tenant and block state remain immutable.
GRANT UPDATE (display_name, profile_picture_url, profile_updated_at, profile_refresh_after,
  profile_refresh_failures, updated_at) ON customers TO chatto_api_runtime;
GRANT SELECT, INSERT, DELETE ON TABLE auth_sessions, google_oauth_attempts, line_oauth_attempts TO chatto_api_runtime;
GRANT SELECT, INSERT, UPDATE ON TABLE merchants, channels, conversations, messages, line_webhook_events, products, catalog_imports, knowledge_base_documents TO chatto_api_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE vector_documents TO chatto_api_runtime;
GRANT SELECT ON TABLE ai_settings, platforms, product_variants, product_images TO chatto_api_runtime;
GRANT SELECT, INSERT ON TABLE roles TO chatto_api_runtime;

-- Role upsert changes name and Prisma's updated_at. This also permits its FOR SHARE.
GRANT UPDATE (name, updated_at) ON TABLE roles TO chatto_api_runtime;
-- PostgreSQL FOR SHARE needs UPDATE on at least one column. Do not grant membership,
-- user, merchant, role, status or identity-column updates merely to allow row locking.
GRANT UPDATE (updated_at) ON TABLE merchant_users TO chatto_api_runtime;

-- Existing settings/rule writers and activation FOR SHARE; no user identity/status mutation.
GRANT INSERT, UPDATE ON TABLE ai_settings TO chatto_api_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE merchant_ai_rules TO chatto_api_runtime;
GRANT UPDATE (updated_at) ON TABLE users TO chatto_api_runtime;

-- Invoker triggers and future Backend-owned execution/decision transactions.
GRANT SELECT, INSERT, UPDATE ON TABLE merchant_knowledge_revisions, ai_executions, ai_action_logs TO chatto_api_runtime;
GRANT SELECT, INSERT ON TABLE guardrail_events TO chatto_api_runtime;
GRANT SELECT, INSERT, UPDATE ON TABLE handover_tickets TO chatto_api_runtime;
GRANT SELECT, INSERT, UPDATE ON TABLE conversation_preferences TO chatto_api_runtime;
GRANT SELECT, INSERT ON TABLE conversation_notes, handover_assignments TO chatto_api_runtime;
-- No execution/revision DELETE, migration-history, sequence or DDL grants.
GRANT SELECT, INSERT, UPDATE ON staff_invitations TO chatto_api_runtime;
GRANT UPDATE (status,role_id) ON merchant_users TO chatto_api_runtime;
GRANT SELECT ON permissions, role_permissions TO chatto_api_runtime;
GRANT UPDATE (google_verified_email, google_picture_url) ON users TO chatto_api_runtime;
GRANT SELECT, INSERT, UPDATE ON ai_playground_sessions TO chatto_api_runtime;
GRANT UPDATE (expires_at) ON auth_sessions TO chatto_api_runtime;
COMMIT;
