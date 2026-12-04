# Minimal record samples for every application table

สถานะ: VERIFIED — LIMIT 1 ไม่มี ORDER BY จึงเป็นตัวอย่างที่ไม่ได้รับประกันลำดับ; เลือกเฉพาะ alias/status/timestamps ไม่ดึง PII หรือ secrets

```jsonl
{"table" : "ai_action_logs", "sample" : [{"alias":"d64024c586","status":"executed","created_at":"2026-12-01T22:36:48.781","updated_at":null}]}
{"table" : "ai_executions", "sample" : [{"alias":"ffe5f1cca8","status":null,"created_at":"2026-12-01T22:37:18.35+00:00","updated_at":"2026-12-01T22:37:18.882+00:00"}]}
{"table" : "ai_playground_sessions", "sample" : [{"alias":"513260b122","status":"RESET","created_at":"2026-12-03T10:19:37.716+00:00","updated_at":"2026-12-03T10:21:20.176+00:00"}]}
{"table" : "ai_settings", "sample" : [{"alias":"f9609564a0","status":null,"created_at":"2026-12-01T22:34:17.069","updated_at":"2026-12-01T22:36:48.778"}]}
{"table" : "auth_sessions", "sample" : [{"alias":"b80c620387","status":null,"created_at":null,"updated_at":null}]}
{"table" : "catalog_imports", "sample" : null}
{"table" : "channels", "sample" : [{"alias":"9d2dcea3e6","status":"connected","created_at":"2026-12-01T22:26:57.289","updated_at":"2026-12-03T07:38:52.772"}]}
{"table" : "conversation_notes", "sample" : null}
{"table" : "conversation_preferences", "sample" : [{"alias":"4e46590416","status":null,"created_at":null,"updated_at":null}]}
{"table" : "conversations", "sample" : [{"alias":"b6ed3ef413","status":"ai_active","created_at":"2026-12-02T10:08:35.455","updated_at":"2026-12-03T13:58:07.512"}]}
{"table" : "customer_memories", "sample" : null}
{"table" : "customers", "sample" : [{"alias":"03049c2015","status":null,"created_at":"2026-12-01T22:37:18.309","updated_at":"2026-12-03T05:33:50.767"}]}
{"table" : "google_oauth_attempts", "sample" : null}
{"table" : "guardrail_events", "sample" : null}
{"table" : "handover_assignments", "sample" : [{"alias":"612d001d5c","status":"takeover","created_at":null,"updated_at":null}]}
{"table" : "handover_messages", "sample" : null}
{"table" : "handover_tickets", "sample" : [{"alias":"69fc6f11b1","status":"resolved","created_at":"2026-12-01T22:37:46.063","updated_at":"2026-12-02T15:01:13.163"}]}
{"table" : "knowledge_base_documents", "sample" : [{"alias":"716e037fec","status":"active","created_at":"2026-12-03T07:40:56.492","updated_at":"2026-12-03T07:40:56.492"}]}
{"table" : "line_oauth_attempts", "sample" : null}
{"table" : "line_webhook_events", "sample" : [{"alias":"afcce027a4","status":null,"created_at":"2026-12-01T22:37:18.306","updated_at":null}]}
{"table" : "merchant_ai_rules", "sample" : null}
{"table" : "merchant_knowledge_revisions", "sample" : [{"alias":"4e46590416","status":null,"created_at":null,"updated_at":"2026-12-03T07:40:56.483"}]}
{"table" : "merchant_users", "sample" : [{"alias":"97af7d6dbe","status":"active","created_at":"2026-12-01T22:22:20.019","updated_at":"2026-12-01T22:22:20.019"}]}
{"table" : "merchants", "sample" : [{"alias":"4e46590416","status":"trial","created_at":"2026-12-01T22:22:20.019","updated_at":"2026-12-03T07:40:56.488"}]}
{"table" : "messages", "sample" : [{"alias":"68875328f3","status":null,"created_at":"2026-12-01T22:37:18.315","updated_at":null}]}
{"table" : "permissions", "sample" : null}
{"table" : "platforms", "sample" : [{"alias":"5f76b3dc5e","status":"active","created_at":"2026-12-01T21:58:24.09","updated_at":"2026-12-01T21:58:24.09"}]}
{"table" : "product_images", "sample" : null}
{"table" : "product_variants", "sample" : null}
{"table" : "products", "sample" : null}
{"table" : "prompt_versions", "sample" : null}
{"table" : "role_permissions", "sample" : null}
{"table" : "roles", "sample" : [{"alias":"adc7bdf821","status":"active","created_at":"2026-12-01T22:22:20.017","updated_at":"2026-12-01T22:22:20.017"}]}
{"table" : "staff_invitations", "sample" : [{"alias":"b0714802b7","status":"REVOKED","created_at":"2026-12-03T07:01:37.363","updated_at":"2026-12-03T07:35:24.133"}]}
{"table" : "users", "sample" : [{"alias":"cf800b3cd8","status":"active","created_at":"2026-12-03T07:37:14.42","updated_at":"2026-12-03T07:37:14.42"}]}
{"table" : "vector_documents", "sample" : null}
```

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SET LOCAL statement_timeout='15s';
SELECT json_build_object('table','ai_action_logs','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.ai_action_logs t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','ai_executions','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.ai_executions t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','ai_playground_sessions','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.ai_playground_sessions t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','ai_settings','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.ai_settings t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','auth_sessions','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.auth_sessions t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','catalog_imports','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.catalog_imports t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','channels','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.channels t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','conversation_notes','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.conversation_notes t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','conversation_preferences','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.conversation_preferences t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','conversations','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.conversations t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','customer_memories','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.customer_memories t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','customers','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.customers t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','google_oauth_attempts','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.google_oauth_attempts t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','guardrail_events','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.guardrail_events t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','handover_assignments','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.handover_assignments t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','handover_messages','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.handover_messages t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','handover_tickets','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.handover_tickets t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','knowledge_base_documents','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.knowledge_base_documents t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','line_oauth_attempts','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.line_oauth_attempts t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','line_webhook_events','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.line_webhook_events t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','merchant_ai_rules','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.merchant_ai_rules t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','merchant_knowledge_revisions','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.merchant_knowledge_revisions t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','merchant_users','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.merchant_users t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','merchants','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.merchants t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','messages','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.messages t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','permissions','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.permissions t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','platforms','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.platforms t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','product_images','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.product_images t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','product_variants','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.product_variants t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','products','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.products t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','prompt_versions','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.prompt_versions t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','role_permissions','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.role_permissions t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','roles','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.roles t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','staff_invitations','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.staff_invitations t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','users','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.users t LIMIT 1)x))
UNION ALL
SELECT json_build_object('table','vector_documents','sample',(SELECT json_agg(row_to_json(x)) FROM (SELECT left(md5(coalesce(to_jsonb(t)->>'id',to_jsonb(t)->>'merchant_id','composite')),10) alias,to_jsonb(t)->>'status' status,to_jsonb(t)->>'created_at' created_at,to_jsonb(t)->>'updated_at' updated_at FROM public.vector_documents t LIMIT 1)x));
ROLLBACK;
```
