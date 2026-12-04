# Frontend ? Backend ? Database

??????????: 2026-12-03 (Asia/Bangkok) ? Scope: current Working Tree + deployed Docker snapshot

?????: PARTIALLY_VERIFIED ? inventory ??? 17 page routes, 0 BFF route files; call chain ????????????????????????????

| Route | Source | Imports / Data access evidence |
| --- | --- | --- |
| /dashboard/conversations | [apps/web/app/dashboard/conversations/page.tsx:1](../../apps/web/app/dashboard/conversations/page.tsx#L1) | ../../../components/conversations/conversation-management-page |
| /dashboard/faq | [apps/web/app/dashboard/faq/page.tsx:1](../../apps/web/app/dashboard/faq/page.tsx#L1) | next/navigation |
| /dashboard/handover | [apps/web/app/dashboard/handover/page.tsx:1](../../apps/web/app/dashboard/handover/page.tsx#L1) | ../../../components/ui/Button; ../../../components/ui/Card; ../../../components/ui/EmptyState; ../../../components/ui/PageHeader |
| /dashboard | [apps/web/app/dashboard/page.tsx:1](../../apps/web/app/dashboard/page.tsx#L1) | ../../components/dashboard/merchant-owner-dashboard |
| /dashboard/products | [apps/web/app/dashboard/products/page.tsx:1](../../apps/web/app/dashboard/products/page.tsx#L1) | ../../../components/ui/Button; ../../../components/ui/Card; ../../../components/ui/DataTable; ../../../components/ui/PageHeader |
| /dashboard/settings | [apps/web/app/dashboard/settings/page.tsx:1](../../apps/web/app/dashboard/settings/page.tsx#L1) | ../../../components/ai-settings/ai-settings-page |
| /dashboard/store | [apps/web/app/dashboard/store/page.tsx:1](../../apps/web/app/dashboard/store/page.tsx#L1) | ../../../components/store-management/store-management-page; ../../../lib/line-webhook-url |
| /login | [apps/web/app/login/page.tsx:1](../../apps/web/app/login/page.tsx#L1) | next; next/image; next/font/google; lucide-react; ../../components/ui/Button; ./login.module.css |
| /merchants/new | [apps/web/app/merchants/new/page.tsx:1](../../apps/web/app/merchants/new/page.tsx#L1) | next/navigation; ../../../lib/auth; ../../plain-auth.module.css; ./create-merchant-form |
| /merchants | [apps/web/app/merchants/page.tsx:1](../../apps/web/app/merchants/page.tsx#L1) | next/link; next/navigation; ../../components/auth/logout-button; ../../lib/merchants; ../plain-auth.module.css |
| /merchants/:merchantId | [apps/web/app/merchants/[merchantId]/page.tsx:1](../../apps/web/app/merchants/[merchantId]/page.tsx#L1) | next/link; ../../../components/auth/logout-button; ../../../lib/merchants; ../../plain-auth.module.css |
| /onboarding | [apps/web/app/onboarding/page.tsx:1](../../apps/web/app/onboarding/page.tsx#L1) | next/navigation; ../../components/onboarding/onboarding-shell; ../../components/onboarding/onboarding-progress; ../../components/onboarding/status-refresh; ../../lib/onboarding; ../../lib/user-display; ./onboarding.module.css |
| /onboarding/store | [apps/web/app/onboarding/store/page.tsx:1](../../apps/web/app/onboarding/store/page.tsx#L1) | next/link; lucide-react; ../../../components/onboarding/onboarding-branding; ../../../components/onboarding/store-information-form; ../../../lib/onboarding; ../../../lib/store-information; ../onboarding.module.css; ../../../components/onboarding/store-information-form.module.css |
| /onboarding/store-information | [apps/web/app/onboarding/store-information/page.tsx:1](../../apps/web/app/onboarding/store-information/page.tsx#L1) | next/navigation; ../../../lib/onboarding |
| /onboarding/:step | [apps/web/app/onboarding/[step]/page.tsx:1](../../apps/web/app/onboarding/[step]/page.tsx#L1) | next/navigation; ../../../components/onboarding/line-connection-setup; ../../../components/onboarding/ai-context-settings; ../../../components/onboarding/activation-page; ../../../lib/merchant-ai-settings; ../../../lib/onboarding; ../../../lib/line-webhook-url |
| / | [apps/web/app/page.tsx:1](../../apps/web/app/page.tsx#L1) | ./plain-auth.module.css |
| /staff-invitation | [apps/web/app/staff-invitation/page.tsx:1](../../apps/web/app/staff-invitation/page.tsx#L1) | react |

## BFF routes

| Route file | Exported handlers | API / implementation evidence |
| --- | --- | --- |


VERIFIED ? /dashboard/products ???? productRows hardcoded; /dashboard/handover ???? scaffold empty state ????? ticket ?????? Database; /dashboard/faq redirect settings#faq. Main chat controls ???? conversation workspace ???? conversation-management API. Source: [apps/web/app/dashboard/products/page.tsx:1](../../apps/web/app/dashboard/products/page.tsx#L1), [apps/web/app/dashboard/handover/page.tsx:1](../../apps/web/app/dashboard/handover/page.tsx#L1), [apps/web/app/dashboard/faq/page.tsx:1](../../apps/web/app/dashboard/faq/page.tsx#L1).

Latest messages: lib/api.ts getLatestMessages ? /api/conversations/messages/latest BFF ? Nest GET /conversations/messages/latest ? ConversationsService ? scoped Conversation/Message/Customer/Channel. Merchant selection ??? merchantId ?? query/path; backend ???????? membership ????; session ?????? tenant authority ?????????????. Source: [apps/web/lib/api.ts:1](../../apps/web/lib/api.ts#L1), [apps/api/src/modules/conversations/conversations.service.ts:1](../../apps/api/src/modules/conversations/conversations.service.ts#L1).
