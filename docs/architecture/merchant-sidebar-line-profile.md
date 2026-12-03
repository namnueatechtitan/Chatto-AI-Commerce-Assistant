# Merchant sidebar and LINE OA profile

Implemented on `integration/local-llm-multi-tenant`, 2026-12-02. The working tree was clean before this task. The supplied CSS describes a whole dashboard; only its sidebar tokens and hierarchy are applied. No screenshot attachment was present alongside the two text attachments.

The previous `components/dashboard/sidebar.tsx` contained flat links, a Chatto brand block, Phase 2 badge, tips card, and an unused horizontal mobile variant. `DashboardShell` mounted that component inside the hamburger drawer. The separate legacy `components/ui/Sidebar.tsx` is not used by this layout and remains unchanged.

The shell now mounts a 281px white desktop sidebar at the existing 1200px desktop breakpoint. Smaller screens retain the modal drawer, native vertical scrolling, focus trap, Escape, close button, and focus restoration. Sidebar styles are isolated in a CSS module and use IBM Plex Sans Thai, lucide outline icons, `#F5F7FB` active fill, `#127223` active foreground, `#494949` default foreground and a `#CCCECD` border. Grid/Flex replace the reference's absolute coordinates. The existing main dashboard content is retained.

## Navigation

Every dashboard/onboarding link carries the selected `merchantId`. A single authorized membership is selected automatically; multiple memberships require a selection. An invalid selection never falls back to another merchant. No route is deleted.

| Group / label | Existing destination | Behavior |
| --- | --- | --- |
| MAIN / ภาพรวม (Dashboard) | `/dashboard` | Existing overview |
| MAIN / แชททั้งหมด / ปัญหาที่แจ้งมา | `/dashboard/conversations` | Direct All Chat page, preserving merchant context; active for both All Chat and Customer Issues tabs |
| MAIN / ตั้งค่า AI | `/dashboard/settings` | Existing automation settings |
| AI submenu / บริบทและกฎของ AI | `/onboarding/context` | Existing context settings and authorization |
| AI submenu / FAQ / Knowledge | `/dashboard/faq` | Existing route retained |
| STORE / จัดการร้านค้า | `/onboarding/store` | Existing store information and FAQ editor; active/trial Owner navigation only |
| Store submenu / เชื่อมต่อ LINE OA | `/onboarding/line` | Existing connection settings; active/trial Owner navigation only |
| STORE / สินค้า | `/dashboard/products` | Existing product route retained |
| View profile | `/merchants/:merchantId` | Existing membership-protected merchant profile |
| STORE / คำสั่งซื้อ, แคมเปญ/โปรโมชั่น, รายงาน & วิเคราะห์ | None | Disabled, Coming Soon |
| CONNECTIONS / Payment / Refund | None | Disabled, Coming Soon |
| SYSTEM / ประวัติร้าน | None | Disabled, Coming Soon |

Chat has one direct navigation item, with no nested All Chat/Handover items, connector or expansion behavior. All Chat and Customer Issues are selected through the existing in-page tabs. The chat item retains its icon, green active state, 14px typography and aligned icon/padding; it uses extra space in the right gutter to fit the full label on one line at 281px. AI and Store sub-navigation remain unchanged. Existing Handover routes and the manual takeover/return-to-AI controls remain available in their existing pages; this Sidebar simplification changes no authorization or backend behavior.

## Profile API and cache

Sidebar simplification verification (2026-12-02): production frontend build, strict typecheck and browser suite pass. Seven widths (1920/1440/1280/1024/768/390/320px) have no page/component overflow or runtime errors. Browser checks cover the direct All Chat link, green active state on both tabs, one-line label/equal menu height/icon alignment, absence of chat children/connector, unchanged AI navigation, merchant scope and mobile focus behavior. The Sidebar-only suite skips obsolete Dashboard font-scaling expectations; it retains all overflow, interaction and authorization-navigation checks. Only the local web container was updated; no backend routes or handover code changed, and no commit/push was made.

`GET /merchants/:merchantId/line-channel/profile` is added under the existing `MerchantLineGuard`. The existing Next `/api/merchants/:path*` rewrite exposes it to authenticated frontend requests. It returns only:

```ts
{ merchantId, channelId, displayName, pictureUrl, basicId, updatedAt }
```

All optional profile fields are nullable. Responses use `Cache-Control: private, no-store`. Profile reads retain the existing active membership checks; configure, verify and disconnect remain Owner-only writes with origin checks and revision fencing.

The [official LINE Bot Info API](https://developers.line.biz/en/reference/messaging-api/#get-bot-info) is called only by `LineProviderAdapter.botProfile()` using the server's channel token. It uses the existing opt-in flag, fixed HTTPS API host, bearer header, redirect rejection, seven-second timeout, 16KB response limit and sanitized errors. `userId` must be valid, and refresh results must match the verified bot identity. Optional pictures accept credential-free HTTPS URLs on `profile.line-scdn.net` or `obs.line-scdn.net`; other images use initials. The frontend uses a normal image with `object-fit: cover`, no-referrer policy and an error fallback; it requires no Next Image remote pattern changes.

1. Successful credential verification reuses its existing `/v2/bot/info` response to persist OA name, basic ID, picture and cache timestamps. It does not add another provider request or alter webhook verification.
2. Existing connected stores with no metadata are synchronized lazily by the profile endpoint. The existing partial unique index `channels_one_active_line_per_merchant` determines the sole active LINE channel; no arbitrary channel selection is introduced.
3. A database refresh deadline gives successful profiles a 24-hour TTL. A conditional 60-second lease deduplicates concurrent refreshes across API instances. Failures preserve the cached name/image and retry after five minutes, or one hour for invalid credentials. No provider request occurs on each React render.
4. Refresh I/O runs outside transactions. Persisting a successful result locks membership/store/role rows, reauthorizes the reader, and conditionally updates the same merchant, channel, credential revision and lease while still connected. A fresh authorized snapshot is read before returning. Disconnect or rotation cannot restore stale metadata.
5. Disconnect clears the cached profile. Unconnected, incompletely verified, invalid-selection or unselected stores return no OA display data. The frontend falls back to the registered store name and initials, including during provider failures without cached data.
6. React Query keys include the authenticated user and merchant. Queries consume cancellation signals, retain unused data for zero time and use a five-minute frontend freshness window. Merchant changes remount the avatar state, hide outgoing data while transitioning, and never reuse another merchant's cache. Session expiry uses the existing query suspension/clearing behavior.

Tokens and channel secrets remain encrypted with existing merchant/channel/field binding. They are never returned in the profile API, placed in browser storage, included in URLs, or logged. OAuth, webhook processing, AI generation, RAG, embedding, LLM, MCP and Handover implementations are unchanged.

## Database

The migration `20261202000200_line_oa_profile` adds four nullable channel columns: `line_basic_id`, `line_profile_picture_url`, `line_profile_updated_at`, and `line_profile_refresh_after`. The existing `channel_name` stores the OA display name and `line_bot_user_id` stores its identity. No table reset, record deletion, seed, new role or grant expansion is needed. Existing channel lifecycle constraints remain intact.

The local database was backed up to ignored `backups/sidebar-before-profile-20261202.dump` before migration. The tested migration was applied through the existing local `db-init` job; only API/web containers were replaced. The GPU Ollama, AI service, database and webhook gateway remain running. Validation and limitations are recorded in [the implementation report](../validation/merchant-sidebar-line-profile.md).
