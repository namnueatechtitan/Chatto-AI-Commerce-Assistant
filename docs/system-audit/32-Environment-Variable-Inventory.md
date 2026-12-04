# Environment variable names

??????????: 2026-12-03 (Asia/Bangkok) ? Scope: current Working Tree + deployed Docker snapshot

?????: PARTIALLY_VERIFIED ? static process.env.NAME references; ??????? .env values, ?????? dynamic access ?????????? compose interpolation ???????

| Variable | Consumers |
| --- | --- |
| AI_ALLOWED_ORIGINS | [apps/ai-service/src/app.ts:41](../../apps/ai-service/src/app.ts#L41) |
| AI_RUNTIME_ENABLED | [apps/api/src/modules/ai-integration/ai-integration.service.ts:14](../../apps/api/src/modules/ai-integration/ai-integration.service.ts#L14); [apps/api/src/modules/ai-integration/ai-integration.service.ts:29](../../apps/api/src/modules/ai-integration/ai-integration.service.ts#L29); [apps/api/src/modules/conversations/ai-availability.service.ts:8](../../apps/api/src/modules/conversations/ai-availability.service.ts#L8); [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:198](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L198) |
| AI_SERVICE_BASE_URL | [apps/api/src/modules/ai-integration/ai-integration.service.ts:34](../../apps/api/src/modules/ai-integration/ai-integration.service.ts#L34); [apps/api/src/modules/conversations/ai-availability.service.ts:9](../../apps/api/src/modules/conversations/ai-availability.service.ts#L9) |
| AI_SERVICE_PORT | [apps/ai-service/src/index.ts:6](../../apps/ai-service/src/index.ts#L6) |
| AI_SERVICE_TIMEOUT_MS | [apps/api/src/modules/ai-integration/ai-integration.service.ts:70](../../apps/api/src/modules/ai-integration/ai-integration.service.ts#L70) |
| AI_SERVICE_TOKEN | [apps/ai-service/src/app.ts:30](../../apps/ai-service/src/app.ts#L30); [apps/ai-service/src/app.ts:36](../../apps/ai-service/src/app.ts#L36); [apps/ai-service/src/service-auth.ts:12](../../apps/ai-service/src/service-auth.ts#L12); [apps/ai-service/src/service-auth.ts:21](../../apps/ai-service/src/service-auth.ts#L21) |
| AI_TRACE_DIRECTORY | [packages/shared/scripts/ai-trace.test.cjs:115](../../packages/shared/scripts/ai-trace.test.cjs#L115); [packages/shared/src/ai-trace.ts:74](../../packages/shared/src/ai-trace.ts#L74) |
| AI_TRACE_ENABLED | [packages/shared/src/ai-trace.ts:55](../../packages/shared/src/ai-trace.ts#L55) |
| AI_TRACE_ENVIRONMENT | [packages/shared/src/ai-trace.ts:56](../../packages/shared/src/ai-trace.ts#L56) |
| AI_TRACE_FILE_ENABLED | [packages/shared/src/ai-trace.ts:72](../../packages/shared/src/ai-trace.ts#L72) |
| AI_TRACE_INCLUDE_CONTEXT | [packages/shared/src/ai-trace.ts:80](../../packages/shared/src/ai-trace.ts#L80) |
| AI_TRACE_INCLUDE_EMBEDDING_VECTOR | [packages/shared/scripts/ai-trace.test.cjs:59](../../packages/shared/scripts/ai-trace.test.cjs#L59); [packages/shared/src/ai-trace.ts:83](../../packages/shared/src/ai-trace.ts#L83) |
| AI_TRACE_INCLUDE_LLM_PAYLOAD | [packages/shared/src/ai-trace.ts:81](../../packages/shared/src/ai-trace.ts#L81) |
| AI_TRACE_INCLUDE_RETRIEVAL | [packages/shared/src/ai-trace.ts:82](../../packages/shared/src/ai-trace.ts#L82) |
| AI_TRACE_LEVEL | [packages/shared/src/ai-trace.ts:59](../../packages/shared/src/ai-trace.ts#L59) |
| AI_TRACE_SYNTHETIC_DATA | [packages/shared/src/ai-trace.ts:73](../../packages/shared/src/ai-trace.ts#L73) |
| AI_TRACE_TERMINAL_ENABLED | [packages/shared/scripts/ai-trace.test.cjs:118](../../packages/shared/scripts/ai-trace.test.cjs#L118); [packages/shared/src/ai-trace.ts:72](../../packages/shared/src/ai-trace.ts#L72) |
| API_INTERNAL_BASE_URL | [apps/web/lib/auth.ts:16](../../apps/web/lib/auth.ts#L16); [apps/web/lib/merchant-ai-settings.ts:7](../../apps/web/lib/merchant-ai-settings.ts#L7); [apps/web/lib/merchants.ts:20](../../apps/web/lib/merchants.ts#L20); [apps/web/lib/onboarding.ts:28](../../apps/web/lib/onboarding.ts#L28); [apps/web/lib/store-information.ts:7](../../apps/web/lib/store-information.ts#L7) |
| API_PORT | [apps/api/src/main.ts:15](../../apps/api/src/main.ts#L15) |
| CATALOG_STORAGE_DIR | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:36](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L36) |
| CHATTO_A1_BUILD_DIR | [apps/web/tests/latest-messages-ui.cjs:47](../../apps/web/tests/latest-messages-ui.cjs#L47) |
| CHATTO_AI_AVATAR_ONLY | [apps/web/tests/conversation-management-ui.cjs:27](../../apps/web/tests/conversation-management-ui.cjs#L27) |
| CHATTO_BIDIRECTIONAL_UI | [apps/web/tests/conversation-management-ui.cjs:98](../../apps/web/tests/conversation-management-ui.cjs#L98) |
| CHATTO_CONTEXT_UI | [apps/web/tests/ai-context-ui.cjs:3](../../apps/web/tests/ai-context-ui.cjs#L3); [apps/web/tests/responsive-ui.cjs:6](../../apps/web/tests/responsive-ui.cjs#L6) |
| CHATTO_CONVERSATION_TEST_OUTPUT | [apps/web/tests/conversation-management-ui.cjs:3](../../apps/web/tests/conversation-management-ui.cjs#L3) |
| CHATTO_DASHBOARD_UI | [apps/web/tests/owner-report-ui.cjs:1](../../apps/web/tests/owner-report-ui.cjs#L1); [apps/web/tests/responsive-ui.cjs:6](../../apps/web/tests/responsive-ui.cjs#L6); [apps/web/tests/sidebar-ui.cjs:1](../../apps/web/tests/sidebar-ui.cjs#L1) |
| CHATTO_INBOX_UI_META | [apps/web/tests/conversation-inbox-ui.cjs:15](../../apps/web/tests/conversation-inbox-ui.cjs#L15) |
| CHATTO_INBOX_UI_URL | [apps/web/tests/conversation-inbox-ui.cjs:6](../../apps/web/tests/conversation-inbox-ui.cjs#L6) |
| CHATTO_OWNER_REPORT_UI | [apps/web/tests/owner-report-ui.cjs:2](../../apps/web/tests/owner-report-ui.cjs#L2); [apps/web/tests/responsive-ui.cjs:7](../../apps/web/tests/responsive-ui.cjs#L7); [apps/web/tests/responsive-ui.cjs:9](../../apps/web/tests/responsive-ui.cjs#L9) |
| CHATTO_RESPONSIVE_BUILD_DIR | [apps/web/tests/owner-report-ui.cjs:3](../../apps/web/tests/owner-report-ui.cjs#L3); [apps/web/tests/responsive-ui.cjs:148](../../apps/web/tests/responsive-ui.cjs#L148); [apps/web/tests/sidebar-ui.cjs:3](../../apps/web/tests/sidebar-ui.cjs#L3) |
| CHATTO_RESPONSIVE_WIDTHS | [apps/web/tests/responsive-ui.cjs:10](../../apps/web/tests/responsive-ui.cjs#L10); [apps/web/tests/responsive-ui.cjs:10](../../apps/web/tests/responsive-ui.cjs#L10) |
| CHATTO_SIDEBAR_BASELINE | [apps/web/tests/responsive-ui.cjs:7](../../apps/web/tests/responsive-ui.cjs#L7); [apps/web/tests/responsive-ui.cjs:196](../../apps/web/tests/responsive-ui.cjs#L196) |
| CHATTO_SIDEBAR_UI | [apps/web/tests/responsive-ui.cjs:6](../../apps/web/tests/responsive-ui.cjs#L6); [apps/web/tests/sidebar-ui.cjs:2](../../apps/web/tests/sidebar-ui.cjs#L2) |
| CHATTO_UI_API_PORT | [apps/web/tests/onboarding-ui.cjs:13](../../apps/web/tests/onboarding-ui.cjs#L13) |
| CHATTO_UI_BUILD_DIR | [apps/web/tests/onboarding-ui.cjs:10](../../apps/web/tests/onboarding-ui.cjs#L10) |
| CHATTO_UI_LINE_ONLY | [apps/web/tests/onboarding-ui.cjs:16](../../apps/web/tests/onboarding-ui.cjs#L16) |
| CHATTO_UI_OUTPUT_DIR | [apps/web/tests/onboarding-ui.cjs:11](../../apps/web/tests/onboarding-ui.cjs#L11) |
| CHATTO_UI_STORE_ONLY | [apps/web/tests/onboarding-ui.cjs:236](../../apps/web/tests/onboarding-ui.cjs#L236) |
| CHROME_PATH | [apps/web/tests/ai-settings-playground-ui.cjs:9](../../apps/web/tests/ai-settings-playground-ui.cjs#L9); [apps/web/tests/conversation-inbox-ui.cjs:17](../../apps/web/tests/conversation-inbox-ui.cjs#L17); [apps/web/tests/conversation-management-ui.cjs:11](../../apps/web/tests/conversation-management-ui.cjs#L11); [apps/web/tests/latest-messages-ui.cjs:53](../../apps/web/tests/latest-messages-ui.cjs#L53); [apps/web/tests/onboarding-ui.cjs:144](../../apps/web/tests/onboarding-ui.cjs#L144); [apps/web/tests/responsive-ui.cjs:150](../../apps/web/tests/responsive-ui.cjs#L150); [apps/web/tests/store-management-ui.cjs:11](../../apps/web/tests/store-management-ui.cjs#L11) |
| DATABASE_URL | [packages/shared/scripts/ai-trace.test.cjs:42](../../packages/shared/scripts/ai-trace.test.cjs#L42) |
| GOOGLE_CLIENT_ID | [apps/api/src/auth/google-auth.service.ts:17](../../apps/api/src/auth/google-auth.service.ts#L17); [apps/api/src/auth/google-auth.service.ts:70](../../apps/api/src/auth/google-auth.service.ts#L70) |
| GOOGLE_CLIENT_SECRET | [apps/api/src/auth/google-auth.service.ts:18](../../apps/api/src/auth/google-auth.service.ts#L18) |
| GOOGLE_REDIRECT_URI | [apps/api/src/auth/google-auth.service.ts:19](../../apps/api/src/auth/google-auth.service.ts#L19) |
| INTERNAL_API_BASE_URL | [apps/ai-service/src/modules/qa/backend.ts:28](../../apps/ai-service/src/modules/qa/backend.ts#L28) |
| INTERNAL_SERVICE_TOKEN | [apps/ai-service/src/app.ts:30](../../apps/ai-service/src/app.ts#L30); [apps/ai-service/src/app.ts:47](../../apps/ai-service/src/app.ts#L47); [apps/ai-service/src/app.ts:75](../../apps/ai-service/src/app.ts#L75) |
| LINE_CREDENTIAL_ACTIVE_KEY_ID | [apps/api/src/security/credential-cipher.service.ts:15](../../apps/api/src/security/credential-cipher.service.ts#L15) |
| LINE_CREDENTIAL_KEYRING | [apps/api/src/security/credential-cipher.service.ts:16](../../apps/api/src/security/credential-cipher.service.ts#L16) |
| LINE_CREDENTIAL_VERIFICATION_ENABLED | [apps/api/src/modules/merchant-line/line-provider.adapter.ts:16](../../apps/api/src/modules/merchant-line/line-provider.adapter.ts#L16); [apps/api/src/modules/merchant-line/line-provider.adapter.ts:105](../../apps/api/src/modules/merchant-line/line-provider.adapter.ts#L105) |
| LINE_LOGIN_CHANNEL_ID | [apps/api/src/auth/line-auth.service.ts:16](../../apps/api/src/auth/line-auth.service.ts#L16) |
| LINE_LOGIN_CHANNEL_SECRET | [apps/api/src/auth/line-auth.service.ts:17](../../apps/api/src/auth/line-auth.service.ts#L17) |
| LINE_LOGIN_REDIRECT_URI | [apps/api/src/auth/line-auth.service.ts:18](../../apps/api/src/auth/line-auth.service.ts#L18) |
| LINE_PUBLIC_WEBHOOK_URL | [apps/web/app/dashboard/store/page.tsx:3](../../apps/web/app/dashboard/store/page.tsx#L3); [apps/web/app/onboarding/[step]/page.tsx:30](../../apps/web/app/onboarding/[step]/page.tsx#L30); [apps/web/tests/onboarding-ui.cjs:328](../../apps/web/tests/onboarding-ui.cjs#L328); [apps/web/tests/onboarding-ui.cjs:349](../../apps/web/tests/onboarding-ui.cjs#L349); [apps/web/tests/onboarding-ui.cjs:351](../../apps/web/tests/onboarding-ui.cjs#L351); [apps/web/tests/onboarding-ui.cjs:354](../../apps/web/tests/onboarding-ui.cjs#L354); [apps/web/tests/onboarding-ui.cjs:402](../../apps/web/tests/onboarding-ui.cjs#L402); [apps/web/tests/onboarding-ui.cjs:408](../../apps/web/tests/onboarding-ui.cjs#L408); [apps/web/tests/onboarding-ui.cjs:410](../../apps/web/tests/onboarding-ui.cjs#L410); [apps/web/tests/onboarding-ui.cjs:455](../../apps/web/tests/onboarding-ui.cjs#L455); [apps/web/tests/onboarding-ui.cjs:471](../../apps/web/tests/onboarding-ui.cjs#L471); [apps/web/tests/onboarding-ui.cjs:497](../../apps/web/tests/onboarding-ui.cjs#L497); [apps/web/tests/onboarding-ui.cjs:508](../../apps/web/tests/onboarding-ui.cjs#L508) |
| LINE_REPLY_ENABLED | [apps/api/src/modules/conversations/ai-availability.service.ts:8](../../apps/api/src/modules/conversations/ai-availability.service.ts#L8); [apps/api/src/modules/conversations/conversation-management.service.ts:53](../../apps/api/src/modules/conversations/conversation-management.service.ts#L53); [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:198](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L198); [apps/api/src/modules/merchant-line/line-provider.adapter.ts:127](../../apps/api/src/modules/merchant-line/line-provider.adapter.ts#L127); [apps/api/src/modules/merchant-line/line-provider.adapter.ts:141](../../apps/api/src/modules/merchant-line/line-provider.adapter.ts#L141) |
| NEXT_BUILD_DIR | [apps/web/tests/conversation-management-ui.cjs:9](../../apps/web/tests/conversation-management-ui.cjs#L9) |
| NODE_ENV | [apps/api/src/auth/auth-http.ts:6](../../apps/api/src/auth/auth-http.ts#L6); [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:117](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L117); [apps/api/src/prisma/prisma.service.ts:10](../../apps/api/src/prisma/prisma.service.ts#L10); [apps/api/src/prisma/runtime-role.ts:2](../../apps/api/src/prisma/runtime-role.ts#L2); [packages/shared/src/ai-trace.ts:57](../../packages/shared/src/ai-trace.ts#L57); [packages/shared/src/ai-trace.ts:57](../../packages/shared/src/ai-trace.ts#L57) |
| OLLAMA_BASE_URL | [apps/ai-service/src/modules/llm/ollama-client.ts:15](../../apps/ai-service/src/modules/llm/ollama-client.ts#L15) |
| SCAFFOLD_501_APPROVED_ROUTES | [apps/api/src/common/placeholders/scaffold-policy.ts:12](../../apps/api/src/common/placeholders/scaffold-policy.ts#L12) |
| SYSTEMROOT | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:112](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L112) |
| TEST_PASSWORD | [packages/shared/scripts/ai-trace.test.cjs:42](../../packages/shared/scripts/ai-trace.test.cjs#L42) |
| WEB_URL | [apps/api/src/auth/auth-http.ts:5](../../apps/api/src/auth/auth-http.ts#L5); [apps/web/tests/latest-messages-ui.cjs:16](../../apps/web/tests/latest-messages-ui.cjs#L16) |

Presence ?? code ???????????? configured ?? deployment. Secret variables ????????????????.
