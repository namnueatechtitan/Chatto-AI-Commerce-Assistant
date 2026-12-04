# Database ER Diagrams

??????????: 2026-12-03 (Asia/Bangkok) ? Scope: current Working Tree + deployed Docker snapshot

?????: VERIFIED ? edges ???????????? live pg_constraint; ??????????????????? ID. Cardinality ??? nullable local FK ??? exact UNIQUE/PK column tuple; custom partial unique index ??????????????????? diagram ??????? ????? definition ?? 04. Optional composite FK ??? MATCH SIMPLE ??????? check ????? component ???? NULL.

???? edge ??? physical FK fields; merchant_id ?? composite tuple ??? tenant-scoped DB relation. Logical references ???? source_id ???????? Backend ???. PK/FK column types ??? cascade ????? [04](04-Database-Field-Dictionary.md).

## Master

```mermaid
erDiagram
  conversations |o--o{ ai_action_logs : "conversation_id"
  customers |o--o{ ai_action_logs : "customer_id"
  merchants ||--o{ ai_action_logs : "merchant_id"
  prompt_versions |o--o{ ai_action_logs : "prompt_version_id"
  ai_executions |o--o{ ai_action_logs : "merchant_id+execution_id"
  auth_sessions |o--o{ ai_executions : "session_authority_id+actor_user_id"
  users |o--o{ ai_executions : "actor_user_id"
  merchants ||--o{ ai_executions : "merchant_id"
  channels |o--o{ ai_executions : "merchant_id+channel_id"
  conversations |o--o{ ai_executions : "merchant_id+conversation_id+customer_id+channel_id"
  customers |o--o{ ai_executions : "merchant_id+customer_id+channel_id"
  messages |o--o{ ai_executions : "merchant_id+inbound_message_id+conversation_id"
  merchant_users |o--o{ ai_executions : "merchant_id+actor_membership_id+actor_user_id"
  auth_sessions ||--o{ ai_playground_sessions : "auth_session_id+user_id"
  merchants ||--o{ ai_playground_sessions : "merchant_id"
  merchant_users ||--o{ ai_playground_sessions : "merchant_id+membership_id+user_id"
  ai_executions |o--o| ai_playground_sessions : "merchant_id+pending_execution_id"
  users ||--o{ ai_playground_sessions : "user_id"
  users |o--o{ ai_settings : "ai_activated_by_user_id"
  merchants ||--o{ ai_settings : "merchant_id"
  users ||--o{ auth_sessions : "user_id"
  merchants ||--o{ catalog_imports : "merchant_id"
  merchants ||--o{ channels : "merchant_id"
  platforms ||--o{ channels : "platform_id"
  conversations ||--o{ conversation_notes : "merchant_id+conversation_id"
  merchant_users ||--o{ conversation_notes : "merchant_id+merchant_user_id"
  conversations ||--o{ conversation_preferences : "merchant_id+conversation_id"
  merchant_users ||--o{ conversation_preferences : "merchant_id+merchant_user_id"
  conversations |o--o{ conversations : "merchant_id+main_conversation_id+customer_id+channel_id"
  merchants ||--o{ conversations : "merchant_id"
  channels ||--o{ conversations : "merchant_id+channel_id"
  customers ||--o{ conversations : "merchant_id+customer_id"
  customers ||--o{ customer_memories : "customer_id"
  merchants ||--o{ customer_memories : "merchant_id"
  conversations |o--o{ customer_memories : "source_conversation_id"
  merchants ||--o{ customers : "merchant_id"
  channels ||--o{ customers : "merchant_id+channel_id"
  conversations |o--o{ guardrail_events : "conversation_id"
  customers |o--o{ guardrail_events : "customer_id"
  merchants ||--o{ guardrail_events : "merchant_id"
  users |o--o{ handover_assignments : "assigned_agent_id"
  users |o--o{ handover_assignments : "assigned_by_id"
  merchants ||--o{ handover_assignments : "merchant_id"
  handover_tickets ||--o{ handover_assignments : "ticket_id"
  merchants ||--o{ handover_messages : "merchant_id"
  customers |o--o{ handover_messages : "sender_customer_id"
  users |o--o{ handover_messages : "sender_user_id"
  handover_tickets ||--o{ handover_messages : "ticket_id"
  users |o--o{ handover_tickets : "assigned_chatto_admin_id"
  merchant_users |o--o{ handover_tickets : "assigned_merchant_user_id"
  conversations ||--o{ handover_tickets : "conversation_id"
  customers ||--o{ handover_tickets : "customer_id"
  merchants ||--o{ handover_tickets : "merchant_id"
  merchants ||--o{ knowledge_base_documents : "merchant_id"
  merchants ||--o{ line_webhook_events : "merchant_id"
  channels ||--o{ line_webhook_events : "merchant_id+channel_id"
  ai_settings ||--o{ merchant_ai_rules : "ai_settings_id"
  merchants ||--o| merchant_knowledge_revisions : "merchant_id"
  merchants ||--o{ merchant_users : "merchant_id"
  roles ||--o{ merchant_users : "role_id"
  users ||--o{ merchant_users : "user_id"
  merchants ||--o{ messages : "merchant_id"
  conversations ||--o{ messages : "merchant_id+conversation_id"
  merchants ||--o{ product_images : "merchant_id"
  products ||--o{ product_images : "merchant_id+product_id"
  merchants ||--o{ product_variants : "merchant_id"
  products ||--o{ product_variants : "merchant_id+product_id"
  merchants ||--o{ products : "merchant_id"
  permissions ||--o{ role_permissions : "permission_id"
  roles ||--o{ role_permissions : "role_id"
  users |o--o{ staff_invitations : "accepted_by_id"
  users ||--o{ staff_invitations : "invited_by_id"
  merchants ||--o{ staff_invitations : "merchant_id"
  merchants ||--o{ vector_documents : "merchant_id"
```

## Authentication

```mermaid
erDiagram
  users ||--o{ auth_sessions : "user_id"
  merchants ||--o{ merchant_users : "merchant_id"
  roles ||--o{ merchant_users : "role_id"
  users ||--o{ merchant_users : "user_id"
  permissions ||--o{ role_permissions : "permission_id"
  roles ||--o{ role_permissions : "role_id"
  users |o--o{ staff_invitations : "accepted_by_id"
  users ||--o{ staff_invitations : "invited_by_id"
  merchants ||--o{ staff_invitations : "merchant_id"
```

## Multi-tenant

```mermaid
erDiagram
  merchants ||--o{ channels : "merchant_id"
  platforms ||--o{ channels : "platform_id"
  merchants ||--o{ customers : "merchant_id"
  channels ||--o{ customers : "merchant_id+channel_id"
  merchants ||--o{ merchant_users : "merchant_id"
  roles ||--o{ merchant_users : "role_id"
  users ||--o{ merchant_users : "user_id"
```

## LINE

```mermaid
erDiagram
  merchants ||--o{ channels : "merchant_id"
  platforms ||--o{ channels : "platform_id"
  merchants ||--o{ customers : "merchant_id"
  channels ||--o{ customers : "merchant_id+channel_id"
  merchants ||--o{ line_webhook_events : "merchant_id"
  channels ||--o{ line_webhook_events : "merchant_id+channel_id"
```

## Customer / Conversation

```mermaid
erDiagram
  conversations ||--o{ conversation_notes : "merchant_id+conversation_id"
  merchant_users ||--o{ conversation_notes : "merchant_id+merchant_user_id"
  conversations ||--o{ conversation_preferences : "merchant_id+conversation_id"
  merchant_users ||--o{ conversation_preferences : "merchant_id+merchant_user_id"
  conversations |o--o{ conversations : "merchant_id+main_conversation_id+customer_id+channel_id"
  merchants ||--o{ conversations : "merchant_id"
  channels ||--o{ conversations : "merchant_id+channel_id"
  customers ||--o{ conversations : "merchant_id+customer_id"
  merchants ||--o{ messages : "merchant_id"
  conversations ||--o{ messages : "merchant_id+conversation_id"
```

## Human Handover

```mermaid
erDiagram
  users |o--o{ handover_assignments : "assigned_agent_id"
  users |o--o{ handover_assignments : "assigned_by_id"
  merchants ||--o{ handover_assignments : "merchant_id"
  handover_tickets ||--o{ handover_assignments : "ticket_id"
  merchants ||--o{ handover_messages : "merchant_id"
  customers |o--o{ handover_messages : "sender_customer_id"
  users |o--o{ handover_messages : "sender_user_id"
  handover_tickets ||--o{ handover_messages : "ticket_id"
  users |o--o{ handover_tickets : "assigned_chatto_admin_id"
  merchant_users |o--o{ handover_tickets : "assigned_merchant_user_id"
  conversations ||--o{ handover_tickets : "conversation_id"
  customers ||--o{ handover_tickets : "customer_id"
  merchants ||--o{ handover_tickets : "merchant_id"
```

## AI

```mermaid
erDiagram
  conversations |o--o{ ai_action_logs : "conversation_id"
  customers |o--o{ ai_action_logs : "customer_id"
  merchants ||--o{ ai_action_logs : "merchant_id"
  prompt_versions |o--o{ ai_action_logs : "prompt_version_id"
  ai_executions |o--o{ ai_action_logs : "merchant_id+execution_id"
  auth_sessions |o--o{ ai_executions : "session_authority_id+actor_user_id"
  users |o--o{ ai_executions : "actor_user_id"
  merchants ||--o{ ai_executions : "merchant_id"
  channels |o--o{ ai_executions : "merchant_id+channel_id"
  conversations |o--o{ ai_executions : "merchant_id+conversation_id+customer_id+channel_id"
  customers |o--o{ ai_executions : "merchant_id+customer_id+channel_id"
  messages |o--o{ ai_executions : "merchant_id+inbound_message_id+conversation_id"
  merchant_users |o--o{ ai_executions : "merchant_id+actor_membership_id+actor_user_id"
  auth_sessions ||--o{ ai_playground_sessions : "auth_session_id+user_id"
  merchants ||--o{ ai_playground_sessions : "merchant_id"
  merchant_users ||--o{ ai_playground_sessions : "merchant_id+membership_id+user_id"
  ai_executions |o--o| ai_playground_sessions : "merchant_id+pending_execution_id"
  users ||--o{ ai_playground_sessions : "user_id"
  users |o--o{ ai_settings : "ai_activated_by_user_id"
  merchants ||--o{ ai_settings : "merchant_id"
  ai_settings ||--o{ merchant_ai_rules : "ai_settings_id"
```

## Knowledge

```mermaid
erDiagram
  merchants ||--o{ knowledge_base_documents : "merchant_id"
  merchants ||--o| merchant_knowledge_revisions : "merchant_id"
  merchants ||--o{ vector_documents : "merchant_id"
```

## Product / Catalog

```mermaid
erDiagram
  merchants ||--o{ catalog_imports : "merchant_id"
  merchants ||--o{ product_images : "merchant_id"
  products ||--o{ product_images : "merchant_id+product_id"
  merchants ||--o{ product_variants : "merchant_id"
  products ||--o{ product_variants : "merchant_id+product_id"
  merchants ||--o{ products : "merchant_id"
```
