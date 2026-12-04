# Database Architecture

??????????: 2026-12-03 (Asia/Bangkok) ? Scope: current Working Tree + deployed Docker snapshot

?????: PARTIALLY_VERIFIED ? catalog ???; comparison ????????????????? table/column presence/nullability/checksum ???????? ????????? full semantic drift proof

Database **chatto_local**, PostgreSQL 16.15 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit; schema public; size 11549719 bytes ? 2026-12-03T15:39:34.45639+00:00. 36 Prisma models, 37 physical tables ??? _prisma_migrations, 134 constraints, 159 indexes, 22 non-internal triggers, 17 public functions.

??? public table ?? RLS=false; pg_policies ????; extensions ??????? plpgsql 1.0 ???????? pgvector ?? snapshot ???. Views/materialized views/sequences: 0. ?????????? SQL: [27](27-Database-Catalog-Evidence.md).

## Comparison ???????????

VERIFIED ? ???? table/column ??? nullability ??? Prisma scalar fields ?????? live catalog ???????? checker ???.

| Migration | Runtime finished_at | SHA256 local bytes vs recorded checksum |
| --- | --- | --- |
| 20260620085648_phase_2_foundation | 2026-12-01T21:58:23.999132+00:00 | MATCH |
| 20260923000000_google_oauth | 2026-12-01T21:58:24.021626+00:00 | MATCH |
| 20260929000000_line_login | 2026-12-01T21:58:24.030992+00:00 | MATCH |
| 20261002000000_store_information_catalog_import | 2026-12-01T21:58:24.048166+00:00 | MATCH |
| 20261003010000_line_credential_states | 2026-12-01T21:58:24.052276+00:00 | MATCH |
| 20261003020000_line_credential_columns | 2026-12-01T21:58:24.057166+00:00 | MATCH |
| 20261003030000_tenant_composite_relations | 2026-12-01T21:58:24.088154+00:00 | MATCH |
| 20261003040000_line_active_constraints | 2026-12-01T21:58:24.103834+00:00 | MATCH |
| 20261006000000_merchant_ai_context_settings | 2026-12-01T21:58:24.118356+00:00 | MATCH |
| 20261006010000_merchant_ai_activation | 2026-12-01T21:58:24.124139+00:00 | MATCH |
| 20261128000100_local_knowledge_revision | 2026-12-01T21:58:24.132327+00:00 | MATCH |
| 20261128000200_local_ai_execution_policy | 2026-12-01T21:58:24.176757+00:00 | MATCH |
| 20261128000300_local_ai_lifecycle_integrity | 2026-12-01T21:58:24.214996+00:00 | MATCH |
| 20261201000100_local_live_price_revision | 2026-12-01T21:58:24.219795+00:00 | MATCH |
| 20261202000100_conversation_inbox_profiles | 2026-12-01T23:16:51.438445+00:00 | MATCH |
| 20261202000200_line_oa_profile | 2026-12-02T09:55:47.47671+00:00 | MATCH |
| 20261202000300_conversation_management | 2026-12-02T11:32:52.069453+00:00 | MATCH |
| 20261202000400_conversation_control | 2026-12-02T15:12:43.328702+00:00 | MATCH |
| 20261203000100_store_management | 2026-12-03T06:42:48.311969+00:00 | MATCH |
| 20261203000200_ai_playground | 2026-12-03T08:54:17.641573+00:00 | MATCH |

Checksum DIFFERENT_BYTES ?????????? CRLF/LF ??????????????? normalized line endings ??????????? migration ??????. ???????? apply/reset/migrate.

## ??????????????????????

StaffInvitation ?? invited_by_id ??? accepted_by_id ???? FK users ?? DB ??? Prisma ???????? scalar ????? relation object; merchant relation ?? Prisma ???? onDelete:Cascade ?????? migration store_management ????? FK ????? ON DELETE CASCADE (default NO ACTION). ???? actual definition ?? dictionary ??? catalog ???????.

DB ?? partial indexes/checks/triggers ??? Prisma ????????????????????? ?????????? schema.prisma ??????????????????? integrity. Source: [apps/api/prisma/migrations/20261203000100_store_management/migration.sql:1](../../apps/api/prisma/migrations/20261203000100_store_management/migration.sql#L1), [apps/api/prisma/schema.prisma:908](../../apps/api/prisma/schema.prisma#L908).

## Functions / triggers

| Function | Evidence |
| --- | --- |
| chatto_preserve_line_identity | 27: functions[].definition |
| chatto_preserve_line_platform | 27: functions[].definition |
| chatto_preserve_policy_revision | 27: functions[].definition |
| chatto_guard_execution_delete | 27: functions[].definition |
| chatto_guard_execution_parent_delete | 27: functions[].definition |
| chatto_preserve_execution_inbound_kind | 27: functions[].definition |
| chatto_bump_static_knowledge_revision | 27: functions[].definition |
| chatto_validate_execution_ledger | 27: functions[].definition |
| chatto_bump_ai_policy_revision | 27: functions[].definition |
| chatto_json_keys | 27: functions[].definition |
| chatto_json_integer | 27: functions[].definition |
| chatto_json_uuid | 27: functions[].definition |
| chatto_execution_terminal | 27: functions[].definition |
| chatto_guard_execution_write | 27: functions[].definition |
| chatto_guard_ai_decision | 27: functions[].definition |
| chatto_check_inbox_group | 27: functions[].definition |
| chatto_update_inbox_activity | 27: functions[].definition |

| Table | Trigger | Definition |
| --- | --- | --- |
| channels | channels_preserve_line_identity | CREATE TRIGGER channels_preserve_line_identity BEFORE UPDATE ON public.channels FOR EACH ROW EXECUTE FUNCTION chatto_preserve_line_identity() |
| platforms | platforms_preserve_line_identity | CREATE TRIGGER platforms_preserve_line_identity BEFORE UPDATE ON public.platforms FOR EACH ROW EXECUTE FUNCTION chatto_preserve_line_platform() |
| products | products_static_knowledge_revision | CREATE TRIGGER products_static_knowledge_revision AFTER INSERT OR DELETE OR UPDATE OF merchant_id, name, description, category, brand, status ON public.products FOR EACH ROW EXECUTE FUNCTION chatto_bump_static_knowledge_revision() |
| knowledge_base_documents | documents_static_knowledge_revision | CREATE TRIGGER documents_static_knowledge_revision AFTER INSERT OR DELETE OR UPDATE OF merchant_id, type, title, content, status ON public.knowledge_base_documents FOR EACH ROW EXECUTE FUNCTION chatto_bump_static_knowledge_revision() |
| merchants | merchants_preserve_policy_revision | CREATE TRIGGER merchants_preserve_policy_revision BEFORE INSERT OR UPDATE ON public.merchants FOR EACH ROW EXECUTE FUNCTION chatto_preserve_policy_revision() |
| ai_settings | ai_settings_policy_revision | CREATE TRIGGER ai_settings_policy_revision AFTER INSERT OR DELETE OR UPDATE ON public.ai_settings FOR EACH ROW EXECUTE FUNCTION chatto_bump_ai_policy_revision() |
| merchant_ai_rules | merchant_ai_rules_policy_revision | CREATE TRIGGER merchant_ai_rules_policy_revision AFTER INSERT OR DELETE OR UPDATE ON public.merchant_ai_rules FOR EACH ROW EXECUTE FUNCTION chatto_bump_ai_policy_revision() |
| ai_executions | ai_executions_guard_write | CREATE TRIGGER ai_executions_guard_write BEFORE INSERT OR UPDATE ON public.ai_executions FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_write() |
| ai_action_logs | ai_action_logs_guard_decision | CREATE TRIGGER ai_action_logs_guard_decision BEFORE INSERT OR UPDATE ON public.ai_action_logs FOR EACH ROW EXECUTE FUNCTION chatto_guard_ai_decision() |
| ai_executions | ai_executions_guard_delete | CREATE TRIGGER ai_executions_guard_delete BEFORE DELETE ON public.ai_executions FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_delete() |
| merchants | merchants_guard_execution_delete | CREATE TRIGGER merchants_guard_execution_delete BEFORE DELETE ON public.merchants FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| channels | channels_guard_execution_delete | CREATE TRIGGER channels_guard_execution_delete BEFORE DELETE ON public.channels FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| customers | customers_guard_execution_delete | CREATE TRIGGER customers_guard_execution_delete BEFORE DELETE ON public.customers FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| conversations | conversations_guard_execution_delete | CREATE TRIGGER conversations_guard_execution_delete BEFORE DELETE ON public.conversations FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| messages | messages_guard_execution_delete | CREATE TRIGGER messages_guard_execution_delete BEFORE DELETE ON public.messages FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| users | users_guard_execution_delete | CREATE TRIGGER users_guard_execution_delete BEFORE DELETE ON public.users FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| merchant_users | merchant_users_guard_execution_delete | CREATE TRIGGER merchant_users_guard_execution_delete BEFORE DELETE ON public.merchant_users FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| auth_sessions | auth_sessions_guard_execution_delete | CREATE TRIGGER auth_sessions_guard_execution_delete BEFORE DELETE ON public.auth_sessions FOR EACH ROW EXECUTE FUNCTION chatto_guard_execution_parent_delete() |
| messages | messages_preserve_execution_inbound | CREATE TRIGGER messages_preserve_execution_inbound BEFORE UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION chatto_preserve_execution_inbound_kind() |
| product_variants | variants_static_knowledge_revision | CREATE TRIGGER variants_static_knowledge_revision AFTER INSERT OR DELETE OR UPDATE OF merchant_id, product_id, variant_name, sku, color, size, status, price, currency ON public.product_variants FOR EACH ROW EXECUTE FUNCTION chatto_bump_static_knowledge_revision() |
| conversations | conversations_check_inbox_group | CREATE TRIGGER conversations_check_inbox_group BEFORE INSERT OR UPDATE OF main_conversation_id, merchant_id, customer_id, channel_id ON public.conversations FOR EACH ROW EXECUTE FUNCTION chatto_check_inbox_group() |
| messages | messages_update_inbox_activity | CREATE TRIGGER messages_update_inbox_activity AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION chatto_update_inbox_activity() |
