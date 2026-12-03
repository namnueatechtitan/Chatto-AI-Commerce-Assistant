# Store Management (Phase 2)

Route `/dashboard/store?merchantId=<uuid>` uses the existing Dashboard shell and merchant context. `tab=staff` and `tab=platforms` select the other tabs; General is default. The original onboarding, merchant detail and LINE routes remain available. Browser history uses Next links. No commerce module is introduced.

## Sources of truth

| Domain | Source / implementation |
| --- | --- |
| Business identity/contact/hours | Existing `Merchant`, `StoreInformationService` and optimistic `informationRevision` |
| OA identity | Existing `MerchantLineService.profile` + persisted LINE bot profile; shared `useStoreProfile` query key includes session user and merchant |
| Membership | Existing `MerchantUser` and `Role` (`Owner` / `Staff`), global user retained on removal |
| Staff permissions | Existing `Permission` / `RolePermission` key contract, with optional tenant role-level `Merchant.staffPermissions` overrides; no per-user overrides or custom roles |
| Invitations | Additive `StaffInvitation`, SHA-256 token hash; raw token returned once to authenticated Owner |
| Audit | Existing `AiActionLog`, actor/target IDs, bounded permission changes; no raw tokens or contacts |

The LINE OA name is distinct from the editable internal business name and from Google member identity. Store age is elapsed days since the Chatto merchant creation timestamp. A cover uses a blurred OA avatar or neutral background. Persistent image storage is absent; cover upload is unavailable. LINE Bot Info does not provide cover images.

## Business information and AI

`business-hours.ts` validates exactly seven days, 24-hour times, matching grouped weekdays and an IANA timezone. `Asia/Bangkok` is the migration default. Closed days normalize to empty times. Opening must precede closing; overnight hours are rejected. Legacy `operatingHours` text is retained until an Owner explicitly saves a structured schedule. Switching to grouped weekdays confirms replacement of differing Mon–Fri values and preserves the weekend.

Saving creates/updates one deterministic-ID `KnowledgeBaseDocument` of type `store_profile` in the existing knowledge pipeline. Business name/category/description/hours are included; phone/email/address are included only with an explicit public flag. Existing FAQs remain separate. Existing knowledge revision triggers invalidate stale snapshots; unchanged product content retains existing embedding hashes. Models and retrieval algorithms are unchanged (`qwen3.5:9b`, `bge-m3`).

`LocalAiAuthorityService.issue` optionally adds `ai_context.business_hours`: backend-calculated, timestamped current status/today's hours, with the current knowledge revision. This field is part of the signed request digest. `QaEngine` uses these ephemeral facts for current-opening questions, never a cached vector value. The existing planner, selector, exact quote binding, guardrails, tenant identity and final knowledge-version checks remain active. Missing structured hours, version mismatch or facts older than 60 seconds cause a handover. Closing a store does not toggle AI or conversation ownership.

## Invitation and membership rules

Owner issues a 48-hour invitation for any valid Google account email, including Workspace domains. Maximum 30 invitations per store per hour; duplicate unexpired pending emails and existing memberships are rejected. Pending invitations do not count as active members; no seat-limit/entitlement source exists.

The Owner shares `/staff-invitation#<token>` manually. Fragments keep the raw token out of server URL/access logs and referrers. Inspect is POST with Origin validation and does not consume the invitation. The employee signs in using the existing Google OAuth in another tab, then explicitly accepts in the invitation tab. Google `sub` and verified email must match. Previously registered Google users must sign in again to obtain verified identity proof; no unsafe identity backfill is used.

Acceptance serializes the merchant LINE/control lock, merchant row and global user row, then rechecks pending status, expiration, verified identity, store eligibility and active Staff membership elsewhere. Invite consumption and membership activation share a transaction. This serializes concurrent acceptance for different stores. Revocation uses the same merchant lock.

Removal suspends the membership, preserves global user/audit/history, and assigns its conversations and active handover tickets to the acting Owner. It increments `controlRevision` and never automatically returns a conversation to AI. Existing final human-send authorization runs under the same merchant lock, preventing stale removed/revoked sessions from sending.

## Authorization contract

Owner is immutable and bypasses tenant Staff capability checks only within its own merchant. An existing tenant override is respected; otherwise existing global `RolePermission` keys are used. Only an unconfigured role receives proposed Staff defaults (first three enabled). Missing keys in configured maps deny access. Sensitive actions remain Owner-only even if old global role data contains a grant.

| Key | Supported enforcement / integration |
| --- | --- |
| `chat.manage` | Inbox/list/history/latest, management stats/issues/detail, human send, takeover, return to AI, assignment and internal notes; checked for every request/final send |
| `products.manage` | Shared contract + navigation. Existing catalog import Owner restriction remains; Product/Inventory team must adopt helper on their supported endpoints |
| `orders.read` | Read-only future contract; does not grant cancellation, payment changes or refunds. No Order module implemented |
| `store.edit` | Owner-only existing store information mutation; Staff may view business details |
| `ai.configure` | Owner-only AI settings read/write; internal trusted context access remains unchanged |
| `line.configure` | Owner-only existing configure/verify/disconnect; safe metadata/profile remain readable to active members |
| `staff.manage` | Owner-only member list/invite/remove/revoke/permission changes |
| `billing.manage` | Owner-only future contract; no billing/subscription module implemented |

Current memberships expose effective permissions through existing `/merchants`. Dashboard refreshes them every five seconds/on focus and hides denied chat content/navigation. Backend checks take effect immediately in existing sessions; the frontend refresh is a usability mechanism, not the security boundary.

## Endpoints

All merchant UUIDs are parsed and scoped to cookie-session membership. Mutations require the configured web Origin. Responses are no-store. No invitation identity is taken from client-supplied user IDs.

| Method | Path | Access |
| --- | --- | --- |
| GET / PATCH | `/merchants/:merchantId/information` | Active member / Owner |
| GET | `/merchants/:merchantId/information/opening-status` | Active member |
| GET | `/merchants/:merchantId/staff` | Owner |
| POST | `/merchants/:merchantId/staff/invite` | Owner |
| POST | `/merchants/:merchantId/staff/:memberId/remove` | Owner; Staff target only |
| POST | `/merchants/:merchantId/staff/:inviteId/revoke` | Owner |
| POST | `/merchants/:merchantId/staff/permissions` | Owner + optimistic revision |
| POST | `/merchants/staff-invitations/inspect` | Public, Origin + unguessable valid token |
| POST | `/merchants/staff-invitations/accept` | Session + matching verified Google identity + token |

Existing `/merchants/:merchantId/line-channel` endpoints and form are reused. Secrets are never returned or prefilled. The embedded form confirms disconnect, omits onboarding navigation, refreshes shared profile cache after successful mutations, and allows verification of an already connected account. Credentials stored, credentials verified, Webhook verified, recent live message delivery and AI readiness remain distinct. No webhook URL is hardcoded.

## Migration / operations

`20261203000100_store_management` adds merchant schedule/timezone/public flags/permission map+revision, verified Google email/avatar and invitation table. A partial unique index prevents duplicate pending merchant/email invitations. Existing role assignments, memberships, LINE credentials and message data are not rewritten. Apply existing runtime provisioning grants after migration. No destructive reset or migration is needed.

No email transport or persistent image store exists. Email delivery and cover upload are unsupported. Real Google invitation acceptance, actual invitation email and real LINE account changes/customer messaging are not automatically tested. Product/Inventory/Order/Promotion authorization adoption belongs to those module owners. A legacy cloud-era `merchant-policy.test.cjs` references deleted `gemini-client`; it cannot run on the current local-only architecture and is not restored by this task.

Validation and resume evidence: [store-management-progress.md](../validation/store-management-progress.md).
