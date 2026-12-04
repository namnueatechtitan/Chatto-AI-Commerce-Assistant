# Database Field Dictionary

??????????: 2026-12-03 (Asia/Bangkok) ? Scope: current Working Tree + deployed Docker snapshot

?????: PARTIALLY_VERIFIED ? ?????? scalar field ??? Prisma ?????? physical column ??? live catalog; ???????? field ???????? call site ????????????????????????

Default ??? Prisma annotation ??? DB default: uuid()/@updatedAt ???? Prisma behavior ??????????????? DB default. Relation field ???? object ?????? physical column. CRUD references ???????????? direct delegate calls; raw SQL/nested writes ???????? call sites.

## User ? users

???????: ???????????????????? Dashboard. Source: [apps/api/prisma/schema.prisma:106](../../apps/api/prisma/schema.prisma#L106). Runtime count: **4**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | PK | NO | DB: none; Prisma: String               @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| name | name | String; DB varchar(255) |  | NO | DB: none; Prisma: String               @db.VarChar(255) | ??????????????????? | ?? CRUD references ???????? |
| email | email | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?              @unique @db.VarChar(255) | ?????; ??????????????? | ?? CRUD references ???????? |
| passwordHash | password_hash | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?              @map("password_hash") @db.VarChar(255) | hash ????????; ???????????? | ?? CRUD references ???????? |
| googleVerifiedEmail | google_verified_email | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?              @map("google_verified_email") @db.VarChar(255) | ??? googleVerifiedEmail ??? User; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| googlePictureUrl | google_picture_url | String?; DB text |  | YES | DB: none; Prisma: String?              @map("google_picture_url") @db.Text | ??? googlePictureUrl ??? User; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| googleId | google_id | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?              @unique @map("google_id") @db.VarChar(255) | ??????????? google; ?? FK ???????? | ?? CRUD references ???????? |
| lineId | line_id | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?              @unique @map("line_id") @db.VarChar(255) | ??????????? line; ?? FK ???????? | ?? CRUD references ???????? |
| globalRole | global_role | String; DB varchar(50) |  | NO | DB: none; Prisma: String               @map("global_role") @db.VarChar(50) | ??? globalRole ??? User; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | UserStatus; DB UserStatus |  | NO | 'active'::"UserStatus"; Prisma: UserStatus           @default(ACTIVE) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime             @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime             @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| users_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| users_email_key | CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email) |
| users_google_id_key | CREATE UNIQUE INDEX users_google_id_key ON public.users USING btree (google_id) |
| users_line_id_key | CREATE UNIQUE INDEX users_line_id_key ON public.users USING btree (line_id) |
| users_pkey | CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiExecutions                  AiExecution[]
sessions                      AuthSession[]
playgroundSessions            AiPlaygroundSession[]
activatedAiSettings           AiSetting[]          @relation("AiActivationActor")
merchantUsers                 MerchantUser[]
handoverMessagesSent          HandoverMessage[]    @relation("HandoverMessageSenderUser")
assignedChattoAdminTickets    HandoverTicket[]     @relation("HandoverTicketAssignedChattoAdmin")
assignedAgentHandoverHistory  HandoverAssignment[] @relation("HandoverAssignmentAssignedAgent")
assignedByHandoverHistory     HandoverAssignment[] @relation("HandoverAssignmentAssignedBy")
```

### CRUD references

| Operation | Source |
| --- | --- |
| findUnique | [apps/api/src/auth/google-auth.service.ts:77](../../apps/api/src/auth/google-auth.service.ts#L77) |
| update | [apps/api/src/auth/google-auth.service.ts:81](../../apps/api/src/auth/google-auth.service.ts#L81) |
| findFirst | [apps/api/src/auth/google-auth.service.ts:86](../../apps/api/src/auth/google-auth.service.ts#L86) |
| create | [apps/api/src/auth/google-auth.service.ts:90](../../apps/api/src/auth/google-auth.service.ts#L90) |
| findUnique | [apps/api/src/auth/line-auth.service.ts:96](../../apps/api/src/auth/line-auth.service.ts#L96) |
| create | [apps/api/src/auth/line-auth.service.ts:103](../../apps/api/src/auth/line-auth.service.ts#L103) |
| findUnique | [apps/api/src/auth/line-auth.service.ts:110](../../apps/api/src/auth/line-auth.service.ts#L110) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:161](../../apps/api/src/modules/store-information/staff-management.service.ts#L161) |
| findUniqueOrThrow | [apps/api/src/modules/store-information/staff-management.service.ts:250](../../apps/api/src/modules/store-information/staff-management.service.ts#L250) |

## AuthSession ? auth_sessions

???????: Session ???????????? hash ??? token ?????????????. Source: [apps/api/prisma/schema.prisma:132](../../apps/api/prisma/schema.prisma#L132). Runtime count: **4**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | PK, auth_sessions_user_id_fkey | NO | DB: none; Prisma: String   @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| tokenHash | token_hash | String; DB varchar(64) |  | NO | DB: none; Prisma: g   @unique @map("token_hash") @db.VarChar(64) | ??? hash ??? token; ?????? token ???? | ?? CRUD references ???????? |
| userId | user_id | String; DB uuid | auth_sessions_user_id_fkey | NO | DB: none; Prisma: ring   @map("user_id") @db.Uuid | ??????????????? | ?? CRUD references ???????? |
| expiresAt | expires_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: e @map("expires_at") | ??????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| auth_sessions_pkey | p | PRIMARY KEY (id) | true |
| auth_sessions_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| auth_sessions_expires_at_idx | CREATE INDEX auth_sessions_expires_at_idx ON public.auth_sessions USING btree (expires_at) |
| auth_sessions_id_user_id_key | CREATE UNIQUE INDEX auth_sessions_id_user_id_key ON public.auth_sessions USING btree (id, user_id) |
| auth_sessions_pkey | CREATE UNIQUE INDEX auth_sessions_pkey ON public.auth_sessions USING btree (id) |
| auth_sessions_token_hash_key | CREATE UNIQUE INDEX auth_sessions_token_hash_key ON public.auth_sessions USING btree (token_hash) |
| auth_sessions_user_id_idx | CREATE INDEX auth_sessions_user_id_idx ON public.auth_sessions USING btree (user_id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiExecutions AiExecution[]
playgroundSessions AiPlaygroundSession[]
user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| updateMany | [apps/api/src/auth/auth-session.service.ts:22](../../apps/api/src/auth/auth-session.service.ts#L22) |
| deleteMany | [apps/api/src/auth/auth-session.service.ts:23](../../apps/api/src/auth/auth-session.service.ts#L23) |
| create | [apps/api/src/auth/auth-session.service.ts:26](../../apps/api/src/auth/auth-session.service.ts#L26) |
| findUnique | [apps/api/src/auth/auth-session.service.ts:36](../../apps/api/src/auth/auth-session.service.ts#L36) |
| updateMany | [apps/api/src/auth/auth-session.service.ts:48](../../apps/api/src/auth/auth-session.service.ts#L48) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:269](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L269) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:307](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L307) |
| findFirst | [apps/api/src/modules/ai-playground/ai-playground.service.ts:44](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L44) |
| findFirst | [apps/api/src/modules/ai-playground/ai-playground.service.ts:63](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L63) |

## GoogleOAuthAttempt ? google_oauth_attempts

???????: OAuth state/PKCE/nonce ??????????????????? Google. Source: [apps/api/prisma/schema.prisma:147](../../apps/api/prisma/schema.prisma#L147). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| stateHash | state_hash | String; DB varchar(64) | PK | NO | DB: none; Prisma: ing   @id @map("state_hash") @db.VarChar(64) | ??? hash/digest ????????????? stateHash | ?? CRUD references ???????? |
| browserHash | browser_hash | String; DB varchar(64) |  | NO | DB: none; Prisma: g   @map("browser_hash") @db.VarChar(64) | ??? hash/digest ????????????? browserHash | ?? CRUD references ???????? |
| verifier | verifier | String; DB varchar(128) |  | NO | DB: none; Prisma: ring   @db.VarChar(128) | ??? verifier ??? GoogleOAuthAttempt; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| nonce | nonce | String; DB varchar(128) |  | NO | DB: none; Prisma: String   @db.VarChar(128) | ??? nonce ??? GoogleOAuthAttempt; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| expiresAt | expires_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: ime @map("expires_at") | ??????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| google_oauth_attempts_pkey | p | PRIMARY KEY (state_hash) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| google_oauth_attempts_expires_at_idx | CREATE INDEX google_oauth_attempts_expires_at_idx ON public.google_oauth_attempts USING btree (expires_at) |
| google_oauth_attempts_pkey | CREATE UNIQUE INDEX google_oauth_attempts_pkey ON public.google_oauth_attempts USING btree (state_hash) |

### Prisma relation objects (?????? DB columns)

```prisma

```

### CRUD references

| Operation | Source |
| --- | --- |
| deleteMany | [apps/api/src/auth/google-auth.service.ts:36](../../apps/api/src/auth/google-auth.service.ts#L36) |
| create | [apps/api/src/auth/google-auth.service.ts:37](../../apps/api/src/auth/google-auth.service.ts#L37) |
| findFirst | [apps/api/src/auth/google-auth.service.ts:56](../../apps/api/src/auth/google-auth.service.ts#L56) |
| deleteMany | [apps/api/src/auth/google-auth.service.ts:60](../../apps/api/src/auth/google-auth.service.ts#L60) |

## LineOAuthAttempt ? line_oauth_attempts

???????: OAuth attempt ?????? LINE Login ?????? LINE OA. Source: [apps/api/prisma/schema.prisma:158](../../apps/api/prisma/schema.prisma#L158). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| stateHash | state_hash | String; DB varchar(64) | PK | NO | DB: none; Prisma: ing   @id @map("state_hash") @db.VarChar(64) | ??? hash/digest ????????????? stateHash | ?? CRUD references ???????? |
| browserHash | browser_hash | String; DB varchar(64) |  | NO | DB: none; Prisma: g   @map("browser_hash") @db.VarChar(64) | ??? hash/digest ????????????? browserHash | ?? CRUD references ???????? |
| verifier | verifier | String; DB varchar(128) |  | NO | DB: none; Prisma: ring   @db.VarChar(128) | ??? verifier ??? LineOAuthAttempt; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| nonce | nonce | String; DB varchar(128) |  | NO | DB: none; Prisma: String   @db.VarChar(128) | ??? nonce ??? LineOAuthAttempt; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| expiresAt | expires_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: ime @map("expires_at") | ??????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| line_oauth_attempts_pkey | p | PRIMARY KEY (state_hash) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| line_oauth_attempts_expires_at_idx | CREATE INDEX line_oauth_attempts_expires_at_idx ON public.line_oauth_attempts USING btree (expires_at) |
| line_oauth_attempts_pkey | CREATE UNIQUE INDEX line_oauth_attempts_pkey ON public.line_oauth_attempts USING btree (state_hash) |

### Prisma relation objects (?????? DB columns)

```prisma

```

### CRUD references

| Operation | Source |
| --- | --- |
| deleteMany | [apps/api/src/auth/line-auth.service.ts:34](../../apps/api/src/auth/line-auth.service.ts#L34) |
| create | [apps/api/src/auth/line-auth.service.ts:35](../../apps/api/src/auth/line-auth.service.ts#L35) |
| findFirst | [apps/api/src/auth/line-auth.service.ts:68](../../apps/api/src/auth/line-auth.service.ts#L68) |
| deleteMany | [apps/api/src/auth/line-auth.service.ts:70](../../apps/api/src/auth/line-auth.service.ts#L70) |

## Merchant ? merchants

???????: Tenant ??????????????????. Source: [apps/api/prisma/schema.prisma:169](../../apps/api/prisma/schema.prisma#L169). Runtime count: **3**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| aiPolicyRevision | ai_policy_revision | BigInt; DB int8 |  | NO | 0; Prisma: BigInt                  @default(0) @map("ai_policy_revision") | ??? aiPolicyRevision ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| id | id | String; DB uuid | PK | NO | DB: none; Prisma: String                  @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| shopName | shop_name | String; DB varchar(255) |  | NO | DB: none; Prisma: String                  @map("shop_name") @db.VarChar(255) | ??? shopName ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| slug | slug | String; DB varchar(255) |  | NO | DB: none; Prisma: String                  @unique @db.VarChar(255) | ??? slug ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| businessCategory | business_category | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?                 @map("business_category") @db.VarChar(255) | ??? businessCategory ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| businessSchedule | business_schedule | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?                   @map("business_schedule") | ??? businessSchedule ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| timeZone | time_zone | String; DB varchar(80) |  | NO | 'Asia/Bangkok'::character varying; Prisma: String                  @default("Asia/Bangkok") @map("time_zone") @db.VarChar(80) | ??? timeZone ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| publicContacts | public_contacts | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?                   @map("public_contacts") | ??? publicContacts ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| staffPermissions | staff_permissions | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?                   @map("staff_permissions") | ??? staffPermissions ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| staffPermissionRevision | staff_permission_revision | Int; DB int4 |  | NO | 0; Prisma: t                    @default(0) @map("staff_permission_revision") | ??? staffPermissionRevision ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| operatingHours | operating_hours | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?                 @map("operating_hours") @db.VarChar(255) | ??? operatingHours ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| description | description | String?; DB text |  | YES | DB: none; Prisma: String?                 @db.Text | ??? description ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| phone | phone | String?; DB varchar(50) |  | YES | DB: none; Prisma: String?                 @db.VarChar(50) | ??? phone ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| email | email | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?                 @db.VarChar(255) | ?????; ??????????????? | ?? CRUD references ???????? |
| address | address | String?; DB text |  | YES | DB: none; Prisma: String?                 @db.Text | ??? address ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| informationRevision | information_revision | Int; DB int4 |  | NO | 0; Prisma: Int                     @default(0) @map("information_revision") | ??? informationRevision ??? Merchant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| onboardingRequestId | onboarding_request_id | String?; DB uuid |  | YES | DB: none; Prisma: ing?                 @unique @map("onboarding_request_id") @db.Uuid | ??????????? onboardingRequest; ?? FK ???????? | ?? CRUD references ???????? |
| status | status | MerchantStatus; DB MerchantStatus |  | NO | 'trial'::"MerchantStatus"; Prisma: MerchantStatus          @default(TRIAL) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime                @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime                @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| merchants_ai_policy_revision_nonnegative | c | CHECK ((ai_policy_revision >= 0)) | true |
| merchants_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| merchants_onboarding_request_id_key | CREATE UNIQUE INDEX merchants_onboarding_request_id_key ON public.merchants USING btree (onboarding_request_id) |
| merchants_pkey | CREATE UNIQUE INDEX merchants_pkey ON public.merchants USING btree (id) |
| merchants_slug_key | CREATE UNIQUE INDEX merchants_slug_key ON public.merchants USING btree (slug) |

### Prisma relation objects (?????? DB columns)

```prisma
knowledgeRevision      MerchantKnowledgeRevision?
aiExecutions           AiExecution[]
staffInvitations       StaffInvitation[]
merchantUsers          MerchantUser[]
channels               Channel[]
lineWebhookEvents      LineWebhookEvent[]
products               Product[]
productVariants        ProductVariant[]
productImages          ProductImage[]
catalogImports         CatalogImport[]
knowledgeBaseDocuments KnowledgeBaseDocument[]
vectorDocuments        VectorDocument[]
customers              Customer[]
conversations          Conversation[]
messages               Message[]
aiSettings             AiSetting[]
aiActionLogs           AiActionLog[]
guardrailEvents        GuardrailEvent[]
customerMemories       CustomerMemory[]
handoverTickets        HandoverTicket[]
handoverMessages       HandoverMessage[]
handoverAssignments    HandoverAssignment[]
playgroundSessions     AiPlaygroundSession[]
```

### CRUD references

| Operation | Source |
| --- | --- |
| findUnique | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:165](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L165) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:208](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L208) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:277](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L277) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:316](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L316) |
| findFirst | [apps/api/src/modules/ai-playground/ai-playground.service.ts:73](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L73) |
| findUniqueOrThrow | [apps/api/src/modules/conversations/conversation-management.service.ts:188](../../apps/api/src/modules/conversations/conversation-management.service.ts#L188) |
| findUnique | [apps/api/src/modules/internal-ai/internal-ai.service.ts:223](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L223) |
| findUnique | [apps/api/src/modules/internal-ai/internal-ai.service.ts:351](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L351) |
| findUnique | [apps/api/src/modules/merchant-activation/merchant-activation.service.ts:21](../../apps/api/src/modules/merchant-activation/merchant-activation.service.ts#L21) |
| findUniqueOrThrow | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:54](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L54) |
| findUniqueOrThrow | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:63](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L63) |
| findUniqueOrThrow | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:98](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L98) |
| update | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:150](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L150) |
| create | [apps/api/src/modules/merchants.module.ts:90](../../apps/api/src/modules/merchants.module.ts#L90) |
| findUnique | [apps/api/src/modules/store-information/merchant-permissions.ts:23](../../apps/api/src/modules/store-information/merchant-permissions.ts#L23) |
| findUniqueOrThrow | [apps/api/src/modules/store-information/staff-management.service.ts:29](../../apps/api/src/modules/store-information/staff-management.service.ts#L29) |
| findUniqueOrThrow | [apps/api/src/modules/store-information/staff-management.service.ts:109](../../apps/api/src/modules/store-information/staff-management.service.ts#L109) |
| updateMany | [apps/api/src/modules/store-information/staff-management.service.ts:395](../../apps/api/src/modules/store-information/staff-management.service.ts#L395) |
| findUniqueOrThrow | [apps/api/src/modules/store-information/store-information.service.ts:32](../../apps/api/src/modules/store-information/store-information.service.ts#L32) |
| findUnique | [apps/api/src/modules/store-information/store-information.service.ts:65](../../apps/api/src/modules/store-information/store-information.service.ts#L65) |
| findUniqueOrThrow | [apps/api/src/modules/store-information/store-information.service.ts:81](../../apps/api/src/modules/store-information/store-information.service.ts#L81) |
| updateMany | [apps/api/src/modules/store-information/store-information.service.ts:88](../../apps/api/src/modules/store-information/store-information.service.ts#L88) |
| findUniqueOrThrow | [apps/api/src/modules/store-information/store-information.service.ts:102](../../apps/api/src/modules/store-information/store-information.service.ts#L102) |

## CatalogImport ? catalog_imports

???????: ?????????????????? parse/confirm. Source: [apps/api/prisma/schema.prisma:217](../../apps/api/prisma/schema.prisma#L217). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | catalog_imports_merchant_id_fkey, PK | NO | DB: none; Prisma: String   @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | catalog_imports_merchant_id_fkey | NO | DB: none; Prisma: ing   @map("merchant_id") @db.Uuid | ????????????????????? | ?? CRUD references ???????? |
| uploadedById | uploaded_by_id | String; DB uuid |  | NO | DB: none; Prisma: g   @map("uploaded_by_id") @db.Uuid | ??????????? uploadedBy; ?? FK ???????? | ?? CRUD references ???????? |
| originalName | original_name | String; DB varchar(255) |  | NO | DB: none; Prisma: g   @map("original_name") @db.VarChar(255) | ??? originalName ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| format | format | String; DB varchar(10) |  | NO | DB: none; Prisma: String   @db.VarChar(10) | ??? format ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| mimeType | mime_type | String; DB varchar(100) |  | NO | DB: none; Prisma: tring   @map("mime_type") @db.VarChar(100) | ??? mimeType ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| byteSize | byte_size | Int; DB int4 |  | NO | DB: none; Prisma: Int      @map("byte_size") | ??? byteSize ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| sha256 | sha256 | String; DB varchar(64) |  | NO | DB: none; Prisma: String   @db.VarChar(64) | ??? sha256 ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| storageKey | storage_key | String?; DB varchar(100) |  | YES | DB: none; Prisma: ng?  @map("storage_key") @db.VarChar(100) | ??? storageKey ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | String; DB varchar(20) |  | NO | DB: none; Prisma: String   @db.VarChar(20) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| preview | preview | Json?; DB jsonb |  | YES | DB: none; Prisma: Json? | ??? preview ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| error | error | String?; DB varchar(500) |  | YES | DB: none; Prisma: String?  @db.VarChar(500) | ??? error ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| createdCount | created_count | Int; DB int4 |  | NO | 0; Prisma: t      @default(0) @map("created_count") | ??? createdCount ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| updatedCount | updated_count | Int; DB int4 |  | NO | 0; Prisma: t      @default(0) @map("updated_count") | ??? updatedCount ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| rejectedCount | rejected_count | Int; DB int4 |  | NO | 0; Prisma: t     @default(0) @map("rejected_count") | ??? rejectedCount ??? CatalogImport; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| confirmedById | confirmed_by_id | String?; DB uuid |  | YES | DB: none; Prisma: ? @map("confirmed_by_id") @db.Uuid | ??????????? confirmedBy; ?? FK ???????? | ?? CRUD references ???????? |
| confirmedAt | confirmed_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: e? @map("confirmed_at") | ???? confirmedAt ?????? lifecycle | ?? CRUD references ???????? |
| expiresAt | expires_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: Time @map("expires_at") | ??????????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: Time @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: Time @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| catalog_imports_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| catalog_imports_pkey | p | PRIMARY KEY (id) | true |
| catalog_imports_status_check | c | CHECK (((status)::text = ANY ((ARRAY['PARSING'::character varying, 'PREVIEW'::character varying, 'IMPORTED'::character varying, 'CANCELLED'::character varying, 'FAILED'::character varying])::text[]))) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| catalog_imports_merchant_id_created_at_idx | CREATE INDEX catalog_imports_merchant_id_created_at_idx ON public.catalog_imports USING btree (merchant_id, created_at) |
| catalog_imports_merchant_id_sha256_key | CREATE UNIQUE INDEX catalog_imports_merchant_id_sha256_key ON public.catalog_imports USING btree (merchant_id, sha256) |
| catalog_imports_pkey | CREATE UNIQUE INDEX catalog_imports_pkey ON public.catalog_imports USING btree (id) |
| catalog_imports_status_expires_at_idx | CREATE INDEX catalog_imports_status_expires_at_idx ON public.catalog_imports USING btree (status, expires_at) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant     Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| updateMany | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:65](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L65) |
| updateMany | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:66](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L66) |
| findMany | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:76](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L76) |
| findFirst | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:80](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L80) |
| findUnique | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:96](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L96) |
| findUniqueOrThrow | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:97](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L97) |
| update | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:102](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L102) |
| create | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:102](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L102) |
| findUnique | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:132](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L132) |
| updateMany | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:145](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L145) |
| findFirst | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:160](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L160) |
| update | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:163](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L163) |
| findFirst | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:173](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L173) |
| update | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:194](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L194) |
| updateMany | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:199](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L199) |

## Role ? roles

???????: ????????? Owner/Staff ????????. Source: [apps/api/prisma/schema.prisma:246](../../apps/api/prisma/schema.prisma#L246). Runtime count: **1**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | PK | NO | DB: none; Prisma: String           @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| name | name | String; DB varchar(100) |  | NO | DB: none; Prisma: String           @db.VarChar(100) | ??????????????????? | ?? CRUD references ???????? |
| description | description | String?; DB text |  | YES | DB: none; Prisma: ring?          @db.Text | ??? description ??? Role; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | String; DB varchar(50) |  | NO | DB: none; Prisma: String           @db.VarChar(50) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: ateTime         @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: ateTime         @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| roles_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| roles_pkey | CREATE UNIQUE INDEX roles_pkey ON public.roles USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchantUsers   MerchantUser[]
rolePermissions RolePermission[]
```

### CRUD references

| Operation | Source |
| --- | --- |
| findFirst | [apps/api/src/modules/merchants.module.ts:85](../../apps/api/src/modules/merchants.module.ts#L85) |
| upsert | [apps/api/src/modules/merchants.module.ts:86](../../apps/api/src/modules/merchants.module.ts#L86) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:113](../../apps/api/src/modules/store-information/staff-management.service.ts#L113) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:293](../../apps/api/src/modules/store-information/staff-management.service.ts#L293) |
| upsert | [apps/api/src/modules/store-information/staff-management.service.ts:297](../../apps/api/src/modules/store-information/staff-management.service.ts#L297) |

## Permission ? permissions

???????: ?????????????????. Source: [apps/api/prisma/schema.prisma:259](../../apps/api/prisma/schema.prisma#L259). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: NOT_VERIFIED ? ????? direct delegate call ?? scan ???; ??????? UNUSED.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | PK | NO | DB: none; Prisma: String           @id @default(uuid()) @db.Uuid | ?????????? | ????? direct call; NOT_VERIFIED |
| key | key | String; DB varchar(150) |  | NO | DB: none; Prisma: String           @unique @db.VarChar(150) | ??? key ??? Permission; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| description | description | String?; DB text |  | YES | DB: none; Prisma: ring?          @db.Text | ??? description ??? Permission; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: ateTime         @default(now()) @map("created_at") | ??????????????? | ????? direct call; NOT_VERIFIED |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: ateTime         @updatedAt @map("updated_at") | ??????????????? | ????? direct call; NOT_VERIFIED |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| permissions_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| permissions_key_key | CREATE UNIQUE INDEX permissions_key_key ON public.permissions USING btree (key) |
| permissions_pkey | CREATE UNIQUE INDEX permissions_pkey ON public.permissions USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
rolePermissions RolePermission[]
```

### CRUD references

NOT_VERIFIED ? ???????? raw SQL/nested relation writes ???

## RolePermission ? role_permissions

???????: ??????????????? Role. Source: [apps/api/prisma/schema.prisma:270](../../apps/api/prisma/schema.prisma#L270). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | role_permissions_permission_id_fkey, PK, role_permissions_role_id_fkey | NO | DB: none; Prisma: String     @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| roleId | role_id | String; DB uuid | role_permissions_role_id_fkey | NO | DB: none; Prisma: String     @db.Uuid @map("role_id") | ????????? | ?? CRUD references ???????? |
| permissionId | permission_id | String; DB uuid | role_permissions_permission_id_fkey | NO | DB: none; Prisma: g     @db.Uuid @map("permission_id") | ?????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| role_permissions_permission_id_fkey | f | FOREIGN KEY (permission_id) REFERENCES permissions(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| role_permissions_pkey | p | PRIMARY KEY (id) | true |
| role_permissions_role_id_fkey | f | FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| role_permissions_permission_id_idx | CREATE INDEX role_permissions_permission_id_idx ON public.role_permissions USING btree (permission_id) |
| role_permissions_pkey | CREATE UNIQUE INDEX role_permissions_pkey ON public.role_permissions USING btree (id) |
| role_permissions_role_id_idx | CREATE INDEX role_permissions_role_id_idx ON public.role_permissions USING btree (role_id) |
| role_permissions_role_id_permission_id_key | CREATE UNIQUE INDEX role_permissions_role_id_permission_id_key ON public.role_permissions USING btree (role_id, permission_id) |

### Prisma relation objects (?????? DB columns)

```prisma
role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findMany | [apps/api/src/modules/store-information/merchant-permissions.ts:39](../../apps/api/src/modules/store-information/merchant-permissions.ts#L39) |

## MerchantUser ? merchant_users

???????: ???????????????? ?????? User ??? Merchant ??? Role. Source: [apps/api/prisma/schema.prisma:283](../../apps/api/prisma/schema.prisma#L283). Runtime count: **3**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | merchant_users_merchant_id_fkey, PK, merchant_users_role_id_fkey, merchant_users_user_id_fkey | NO | DB: none; Prisma: String          @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | merchant_users_merchant_id_fkey | NO | DB: none; Prisma: String          @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| userId | user_id | String; DB uuid | merchant_users_user_id_fkey | NO | DB: none; Prisma: String          @db.Uuid @map("user_id") | ??????????????? | ?? CRUD references ???????? |
| roleId | role_id | String; DB uuid | merchant_users_role_id_fkey | NO | DB: none; Prisma: String          @db.Uuid @map("role_id") | ????????? | ?? CRUD references ???????? |
| customPermissions | custom_permissions | Json?; DB jsonb |  | YES | DB: none; Prisma: ?         @map("custom_permissions") | ??? customPermissions ??? MerchantUser; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | UserStatus; DB UserStatus |  | NO | 'active'::"UserStatus"; Prisma: UserStatus      @default(ACTIVE) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: ateTime        @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: ateTime        @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| merchant_users_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| merchant_users_pkey | p | PRIMARY KEY (id) | true |
| merchant_users_role_id_fkey | f | FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE CASCADE ON DELETE RESTRICT | true |
| merchant_users_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| merchant_users_merchant_id_id_key | CREATE UNIQUE INDEX merchant_users_merchant_id_id_key ON public.merchant_users USING btree (merchant_id, id) |
| merchant_users_merchant_id_id_user_id_key | CREATE UNIQUE INDEX merchant_users_merchant_id_id_user_id_key ON public.merchant_users USING btree (merchant_id, id, user_id) |
| merchant_users_merchant_id_idx | CREATE INDEX merchant_users_merchant_id_idx ON public.merchant_users USING btree (merchant_id) |
| merchant_users_merchant_id_user_id_key | CREATE UNIQUE INDEX merchant_users_merchant_id_user_id_key ON public.merchant_users USING btree (merchant_id, user_id) |
| merchant_users_pkey | CREATE UNIQUE INDEX merchant_users_pkey ON public.merchant_users USING btree (id) |
| merchant_users_role_id_idx | CREATE INDEX merchant_users_role_id_idx ON public.merchant_users USING btree (role_id) |
| merchant_users_user_id_idx | CREATE INDEX merchant_users_user_id_idx ON public.merchant_users USING btree (user_id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiExecutions    AiExecution[]
playgroundSessions AiPlaygroundSession[]
merchant        Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
role            Role            @relation(fields: [roleId], references: [id], onDelete: Restrict)
assignedTickets HandoverTicket[] @relation("HandoverTicketAssignedMerchantUser")
conversationPreferences ConversationPreference[]
conversationNotes ConversationNote[]
```

### CRUD references

| Operation | Source |
| --- | --- |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:20](../../apps/api/src/modules/conversations/conversation-management.service.ts#L20) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:81](../../apps/api/src/modules/conversations/conversation-management.service.ts#L81) |
| findMany | [apps/api/src/modules/conversations/conversation-management.service.ts:82](../../apps/api/src/modules/conversations/conversation-management.service.ts#L82) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:189](../../apps/api/src/modules/conversations/conversation-management.service.ts#L189) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:206](../../apps/api/src/modules/conversations/conversation-management.service.ts#L206) |
| findFirst | [apps/api/src/modules/merchant-activation/merchant-activation.service.ts:23](../../apps/api/src/modules/merchant-activation/merchant-activation.service.ts#L23) |
| findMany | [apps/api/src/modules/merchants.module.ts:33](../../apps/api/src/modules/merchants.module.ts#L33) |
| findMany | [apps/api/src/modules/merchants.module.ts:44](../../apps/api/src/modules/merchants.module.ts#L44) |
| findMany | [apps/api/src/modules/merchants.module.ts:51](../../apps/api/src/modules/merchants.module.ts#L51) |
| findUnique | [apps/api/src/modules/merchants.module.ts:59](../../apps/api/src/modules/merchants.module.ts#L59) |
| findFirst | [apps/api/src/modules/merchants.module.ts:75](../../apps/api/src/modules/merchants.module.ts#L75) |
| findUnique | [apps/api/src/modules/store-information/merchant-permissions.ts:58](../../apps/api/src/modules/store-information/merchant-permissions.ts#L58) |
| findMany | [apps/api/src/modules/store-information/staff-management.service.ts:81](../../apps/api/src/modules/store-information/staff-management.service.ts#L81) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:172](../../apps/api/src/modules/store-information/staff-management.service.ts#L172) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:269](../../apps/api/src/modules/store-information/staff-management.service.ts#L269) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:280](../../apps/api/src/modules/store-information/staff-management.service.ts#L280) |
| upsert | [apps/api/src/modules/store-information/staff-management.service.ts:318](../../apps/api/src/modules/store-information/staff-management.service.ts#L318) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:344](../../apps/api/src/modules/store-information/staff-management.service.ts#L344) |
| update | [apps/api/src/modules/store-information/staff-management.service.ts:351](../../apps/api/src/modules/store-information/staff-management.service.ts#L351) |
| findUnique | [apps/api/src/modules/store-information/store-information.service.ts:23](../../apps/api/src/modules/store-information/store-information.service.ts#L23) |
| findFirst | [apps/api/src/modules/store-information/store-information.service.ts:70](../../apps/api/src/modules/store-information/store-information.service.ts#L70) |

## Platform ? platforms

???????: ?????????????? ???? LINE. Source: [apps/api/prisma/schema.prisma:310](../../apps/api/prisma/schema.prisma#L310). Runtime count: **1**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: NOT_VERIFIED ? ????? direct delegate call ?? scan ???; ??????? UNUSED.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | PK | NO | DB: none; Prisma: String    @id @default(uuid()) @db.Uuid | ?????????? | ????? direct call; NOT_VERIFIED |
| code | code | String; DB varchar(50) |  | NO | DB: none; Prisma: String    @unique @db.VarChar(50) | ??? code ??? Platform; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| name | name | String; DB varchar(100) |  | NO | DB: none; Prisma: String    @db.VarChar(100) | ??????????????????? | ????? direct call; NOT_VERIFIED |
| status | status | String; DB varchar(50) |  | NO | DB: none; Prisma: ring    @db.VarChar(50) | ?????????????? contract ???????? | ????? direct call; NOT_VERIFIED |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: e  @default(now()) @map("created_at") | ??????????????? | ????? direct call; NOT_VERIFIED |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: e  @updatedAt @map("updated_at") | ??????????????? | ????? direct call; NOT_VERIFIED |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| platforms_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| platforms_canonical_line_key | CREATE UNIQUE INDEX platforms_canonical_line_key ON public.platforms USING btree (lower(btrim((code)::text))) WHERE (lower(btrim((code)::text)) = 'line'::text) |
| platforms_code_key | CREATE UNIQUE INDEX platforms_code_key ON public.platforms USING btree (code) |
| platforms_pkey | CREATE UNIQUE INDEX platforms_pkey ON public.platforms USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
channels  Channel[]
```

### CRUD references

NOT_VERIFIED ? ???????? raw SQL/nested relation writes ???

## Channel ? channels

???????: ???????????? OA ??????? ????? encrypted credentials. Source: [apps/api/prisma/schema.prisma:322](../../apps/api/prisma/schema.prisma#L322). Runtime count: **2**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | channels_merchant_id_fkey, PK, channels_platform_id_fkey | NO | DB: none; Prisma: String        @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | channels_merchant_id_fkey | NO | DB: none; Prisma: String        @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| platformId | platform_id | String; DB uuid | channels_platform_id_fkey | NO | DB: none; Prisma: String        @db.Uuid @map("platform_id") | ??????????? platform; ?? FK ???????? | ?? CRUD references ???????? |
| channelName | channel_name | String; DB varchar(255) |  | NO | DB: none; Prisma: String        @map("channel_name") @db.VarChar(255) | ??? channelName ??? Channel; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| externalChannelId | external_channel_id | String?; DB varchar(255) |  | YES | DB: none; Prisma: ring?       @map("external_channel_id") @db.VarChar(255) | ??????????? externalChannel; ?? FK ???????? | ?? CRUD references ???????? |
| accessTokenEncrypted | access_token_encrypted | String?; DB text |  | YES | DB: none; Prisma: g?       @map("access_token_encrypted") @db.Text | ??????????????????; ?????????????????? | ?? CRUD references ???????? |
| refreshTokenEncrypted | refresh_token_encrypted | String?; DB text |  | YES | DB: none; Prisma: ?       @map("refresh_token_encrypted") @db.Text | ??????????????????; ?????????????????? | ?? CRUD references ???????? |
| channelSecretEncrypted | channel_secret_encrypted | String?; DB text |  | YES | DB: none; Prisma: ?      @map("channel_secret_encrypted") @db.Text | ??????????????????; ?????????????????? | ?? CRUD references ???????? |
| webhookUrl | webhook_url | String?; DB text |  | YES | DB: none; Prisma: String?       @map("webhook_url") @db.Text | ??? webhookUrl ??? Channel; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| isConnected | is_connected | Boolean; DB bool |  | NO | false; Prisma: Boolean       @default(false) @map("is_connected") | ??? isConnected ??? Channel; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| credentialRevision | credential_revision | Int; DB int4 |  | NO | 0; Prisma: Int           @default(0) @map("credential_revision") | ??? credentialRevision ??? Channel; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| credentialsVerifiedAt | credentials_verified_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: ?     @map("credentials_verified_at") | ???? credentialsVerifiedAt ?????? lifecycle | ?? CRUD references ???????? |
| webhookVerifiedAt | webhook_verified_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: Time?     @map("webhook_verified_at") | ???? webhookVerifiedAt ?????? lifecycle | ?? CRUD references ???????? |
| lineBotUserId | line_bot_user_id | String?; DB varchar(33) |  | YES | DB: none; Prisma: String?       @map("line_bot_user_id") @db.VarChar(33) | ??????????? lineBotUser; ?? FK ???????? | ?? CRUD references ???????? |
| lineClaimedAt | line_claimed_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: DateTime?     @map("line_claimed_at") | ???? lineClaimedAt ?????? lifecycle | ?? CRUD references ???????? |
| lineBasicId | line_basic_id | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?       @map("line_basic_id") @db.VarChar(255) | ??????????? lineBasic; ?? FK ???????? | ?? CRUD references ???????? |
| lineProfilePictureUrl | line_profile_picture_url | String?; DB text |  | YES | DB: none; Prisma: ?       @map("line_profile_picture_url") @db.Text | ??? lineProfilePictureUrl ??? Channel; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| lineProfileUpdatedAt | line_profile_updated_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: e?     @map("line_profile_updated_at") | ???? lineProfileUpdatedAt ?????? lifecycle | ?? CRUD references ???????? |
| lineProfileRefreshAfter | line_profile_refresh_after | DateTime?; DB timestamp |  | YES | DB: none; Prisma: ?   @map("line_profile_refresh_after") | ??? lineProfileRefreshAfter ??? Channel; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | ChannelStatus; DB ChannelStatus |  | NO | 'disconnected'::"ChannelStatus"; Prisma: ChannelStatus @default(DISCONNECTED) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime      @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime      @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| channels_line_connection_proof_check | c | CHECK (((platform_id <> 'c2222033-b229-430d-a10d-8e49b511c477'::uuid) OR ((credential_revision >= 0) AND (is_connected = (status = 'connected'::"ChannelStatus")) AND ((status <> ALL (ARRAY['credentials_verified'::"ChannelStatus", 'webhook_pending'::"ChannelStatus", 'connected'::"ChannelStatus"])) OR ((access_token_encrypted IS NOT NULL) AND (channel_secret_encrypted IS NOT NULL) AND (credentials_verified_at IS NOT NULL) AND (line_claimed_at IS NOT NULL) AND (line_bot_user_id IS NOT NULL) AND ((line_bot_user_id)::text ~ '^U[0-9a-f]{32}$'::text))) AND ((status <> 'connected'::"ChannelStatus") OR ((webhook_verified_at IS NOT NULL) AND (line_bot_user_id IS NOT NULL)))))) NOT VALID | false |
| channels_line_identity_check | c | CHECK (((platform_id <> 'c2222033-b229-430d-a10d-8e49b511c477'::uuid) OR (status = ANY (ARRAY['disconnected'::"ChannelStatus", 'disabled'::"ChannelStatus"])) OR ((external_channel_id IS NOT NULL) AND ((external_channel_id)::text ~ '^[0-9]{1,255}$'::text)))) | true |
| channels_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| channels_pkey | p | PRIMARY KEY (id) | true |
| channels_platform_id_fkey | f | FOREIGN KEY (platform_id) REFERENCES platforms(id) ON UPDATE CASCADE ON DELETE RESTRICT | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| channels_external_channel_id_idx | CREATE INDEX channels_external_channel_id_idx ON public.channels USING btree (external_channel_id) |
| channels_merchant_id_id_key | CREATE UNIQUE INDEX channels_merchant_id_id_key ON public.channels USING btree (merchant_id, id) |
| channels_merchant_id_idx | CREATE INDEX channels_merchant_id_idx ON public.channels USING btree (merchant_id) |
| channels_merchant_id_platform_id_external_channel_id_key | CREATE UNIQUE INDEX channels_merchant_id_platform_id_external_channel_id_key ON public.channels USING btree (merchant_id, platform_id, external_channel_id) |
| channels_one_active_line_per_merchant | CREATE UNIQUE INDEX channels_one_active_line_per_merchant ON public.channels USING btree (merchant_id) WHERE ((platform_id = 'c2222033-b229-430d-a10d-8e49b511c477'::uuid) AND (status <> ALL (ARRAY['disconnected'::"ChannelStatus", 'disabled'::"ChannelStatus"]))) |
| channels_one_claim_per_line_bot | CREATE UNIQUE INDEX channels_one_claim_per_line_bot ON public.channels USING btree (line_bot_user_id) WHERE ((platform_id = 'c2222033-b229-430d-a10d-8e49b511c477'::uuid) AND (line_claimed_at IS NOT NULL)) |
| channels_one_claim_per_line_oa | CREATE UNIQUE INDEX channels_one_claim_per_line_oa ON public.channels USING btree (btrim((external_channel_id)::text)) WHERE ((platform_id = 'c2222033-b229-430d-a10d-8e49b511c477'::uuid) AND ((status = 'connected'::"ChannelStatus") OR (line_claimed_at IS NOT NULL))) |
| channels_pkey | CREATE UNIQUE INDEX channels_pkey ON public.channels USING btree (id) |
| channels_platform_id_idx | CREATE INDEX channels_platform_id_idx ON public.channels USING btree (platform_id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiExecutions          AiExecution[]
merchant              Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
platform              Platform      @relation(fields: [platformId], references: [id], onDelete: Restrict)
lineWebhookEvents     LineWebhookEvent[]
customers             Customer[]
conversations         Conversation[]
```

### CRUD references

| Operation | Source |
| --- | --- |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:276](../../apps/api/src/modules/conversations/conversation-management.service.ts#L276) |
| findFirst | [apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts:24](../../apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts#L24) |
| findMany | [apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts:31](../../apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts#L31) |
| update | [apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts:69](../../apps/api/src/modules/line-webhooks/line-channel-runtime.service.ts#L69) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:266](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L266) |
| findMany | [apps/api/src/modules/merchant-activation/activation-readiness.ts:15](../../apps/api/src/modules/merchant-activation/activation-readiness.ts#L15) |
| findFirst | [apps/api/src/modules/merchant-line/merchant-line.service.ts:71](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L71) |
| findFirst | [apps/api/src/modules/merchant-line/merchant-line.service.ts:79](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L79) |
| findFirst | [apps/api/src/modules/merchant-line/merchant-line.service.ts:90](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L90) |
| findMany | [apps/api/src/modules/merchant-line/merchant-line.service.ts:93](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L93) |
| findFirst | [apps/api/src/modules/merchant-line/merchant-line.service.ts:104](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L104) |
| updateMany | [apps/api/src/modules/merchant-line/merchant-line.service.ts:116](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L116) |
| updateMany | [apps/api/src/modules/merchant-line/merchant-line.service.ts:132](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L132) |
| updateMany | [apps/api/src/modules/merchant-line/merchant-line.service.ts:137](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L137) |
| findFirst | [apps/api/src/modules/merchant-line/merchant-line.service.ts:161](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L161) |
| findUnique | [apps/api/src/modules/merchant-line/merchant-line.service.ts:165](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L165) |
| update | [apps/api/src/modules/merchant-line/merchant-line.service.ts:194](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L194) |
| create | [apps/api/src/modules/merchant-line/merchant-line.service.ts:195](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L195) |
| update | [apps/api/src/modules/merchant-line/merchant-line.service.ts:221](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L221) |
| update | [apps/api/src/modules/merchant-line/merchant-line.service.ts:236](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L236) |
| update | [apps/api/src/modules/merchant-line/merchant-line.service.ts:251](../../apps/api/src/modules/merchant-line/merchant-line.service.ts#L251) |

## LineWebhookEvent ? line_webhook_events

???????: ???????? event ?????????? duplicate. Source: [apps/api/prisma/schema.prisma:360](../../apps/api/prisma/schema.prisma#L360). Runtime count: **15**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | line_webhook_events_merchant_id_fkey, PK, line_webhook_events_tenant_channel_fkey | NO | DB: none; Prisma: String    @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | line_webhook_events_merchant_id_fkey, line_webhook_events_tenant_channel_fkey | NO | DB: none; Prisma: tring    @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| channelId | channel_id | String; DB uuid | line_webhook_events_tenant_channel_fkey | NO | DB: none; Prisma: String    @db.Uuid @map("channel_id") | ?????????????????? | ?? CRUD references ???????? |
| webhookEventId | webhook_event_id | String; DB varchar(255) |  | NO | DB: none; Prisma: g    @unique @map("webhook_event_id") @db.VarChar(255) | ??????????? webhookEvent; ?? FK ???????? | ?? CRUD references ???????? |
| eventType | event_type | String; DB varchar(100) |  | NO | DB: none; Prisma: String    @map("event_type") @db.VarChar(100) | ??? eventType ??? LineWebhookEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| rawPayload | raw_payload | Json; DB jsonb |  | NO | DB: none; Prisma: Json      @map("raw_payload") | ??? rawPayload ??? LineWebhookEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| isDuplicate | is_duplicate | Boolean; DB bool |  | NO | false; Prisma: lean   @default(false) @map("is_duplicate") | ??? isDuplicate ??? LineWebhookEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| processedAt | processed_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: ime? @map("processed_at") | ???? processedAt ?????? lifecycle | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: teTime  @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| line_webhook_events_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| line_webhook_events_pkey | p | PRIMARY KEY (id) | true |
| line_webhook_events_tenant_channel_fkey | f | FOREIGN KEY (merchant_id, channel_id) REFERENCES channels(merchant_id, id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| line_webhook_events_channel_id_idx | CREATE INDEX line_webhook_events_channel_id_idx ON public.line_webhook_events USING btree (channel_id) |
| line_webhook_events_merchant_id_idx | CREATE INDEX line_webhook_events_merchant_id_idx ON public.line_webhook_events USING btree (merchant_id) |
| line_webhook_events_pkey | CREATE UNIQUE INDEX line_webhook_events_pkey ON public.line_webhook_events USING btree (id) |
| line_webhook_events_webhook_event_id_key | CREATE UNIQUE INDEX line_webhook_events_webhook_event_id_key ON public.line_webhook_events USING btree (webhook_event_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant       Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
channel        Channel   @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "line_webhook_events_tenant_channel_fkey")
```

### CRUD references

| Operation | Source |
| --- | --- |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:217](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L217) |
| findUnique | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:103](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L103) |
| updateMany | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:108](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L108) |
| create | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:111](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L111) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:115](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L115) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:133](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L133) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:151](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L151) |
| findFirst | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:175](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L175) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:189](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L189) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:203](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L203) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:226](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L226) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:237](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L237) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:274](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L274) |
| updateMany | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:282](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L282) |

## Product ? products

???????: ?????????????????????? catalog. Source: [apps/api/prisma/schema.prisma:378](../../apps/api/prisma/schema.prisma#L378). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | products_merchant_id_fkey, PK | NO | DB: none; Prisma: String        @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | products_merchant_id_fkey | NO | DB: none; Prisma: ng        @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| name | name | String; DB varchar(255) |  | NO | DB: none; Prisma: String        @db.VarChar(255) | ??????????????????? | ?? CRUD references ???????? |
| description | description | String?; DB text |  | YES | DB: none; Prisma: ?       @db.Text | ??? description ??? Product; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| category | category | String?; DB varchar(255) |  | YES | DB: none; Prisma: ing?       @db.VarChar(255) | ??? category ??? Product; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| brand | brand | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?       @db.VarChar(255) | ??? brand ??? Product; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | ProductStatus; DB ProductStatus |  | NO | 'draft'::"ProductStatus"; Prisma: Status @default(DRAFT) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: ime      @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: ime      @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| products_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| products_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| products_merchant_id_id_key | CREATE UNIQUE INDEX products_merchant_id_id_key ON public.products USING btree (merchant_id, id) |
| products_merchant_id_idx | CREATE INDEX products_merchant_id_idx ON public.products USING btree (merchant_id) |
| products_pkey | CREATE UNIQUE INDEX products_pkey ON public.products USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant    Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
variants    ProductVariant[]
images      ProductImage[]
```

### CRUD references

| Operation | Source |
| --- | --- |
| findMany | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:134](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L134) |
| findMany | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:179](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L179) |
| update | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:190](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L190) |
| create | [apps/api/src/modules/catalog-imports/catalog-imports.service.ts:192](../../apps/api/src/modules/catalog-imports/catalog-imports.service.ts#L192) |
| findMany | [apps/api/src/modules/internal-ai/internal-ai.service.ts:59](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L59) |
| findFirst | [apps/api/src/modules/internal-ai/internal-ai.service.ts:237](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L237) |
| findMany | [apps/api/src/modules/internal-ai/local-knowledge.service.ts:30](../../apps/api/src/modules/internal-ai/local-knowledge.service.ts#L30) |
| count | [apps/api/src/modules/merchant-activation/activation-readiness.ts:22](../../apps/api/src/modules/merchant-activation/activation-readiness.ts#L22) |
| count | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:170](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L170) |

## ProductVariant ? product_variants

???????: ????????????????? ????? stock workflow. Source: [apps/api/prisma/schema.prisma:397](../../apps/api/prisma/schema.prisma#L397). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | product_variants_merchant_id_fkey, PK, product_variants_tenant_product_fkey | NO | DB: none; Prisma: String        @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | product_variants_merchant_id_fkey, product_variants_tenant_product_fkey | NO | DB: none; Prisma: String        @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| productId | product_id | String; DB uuid | product_variants_tenant_product_fkey | NO | DB: none; Prisma: String        @db.Uuid @map("product_id") | ??????????? product; ?? FK ???????? | ?? CRUD references ???????? |
| variantName | variant_name | String; DB varchar(255) |  | NO | DB: none; Prisma: String        @map("variant_name") @db.VarChar(255) | ??? variantName ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| sku | sku | String?; DB varchar(100) |  | YES | DB: none; Prisma: String?       @db.VarChar(100) | ??? sku ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| color | color | String?; DB varchar(100) |  | YES | DB: none; Prisma: String?       @db.VarChar(100) | ??? color ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| size | size | String?; DB varchar(100) |  | YES | DB: none; Prisma: String?       @db.VarChar(100) | ??? size ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| price | price | Decimal?; DB numeric |  | YES | DB: none; Prisma: Decimal?      @db.Decimal(12, 2) | ??? price ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| currency | currency | String?; DB varchar(10) |  | YES | DB: none; Prisma: String?       @db.VarChar(10) | ??? currency ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| stockOnHand | stock_on_hand | Int?; DB int4 |  | YES | DB: none; Prisma: Int?          @map("stock_on_hand") | ??? stockOnHand ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| stockReserved | stock_reserved | Int?; DB int4 |  | YES | DB: none; Prisma: Int?          @map("stock_reserved") | ??? stockReserved ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| lowStockThreshold | low_stock_threshold | Int?; DB int4 |  | YES | DB: none; Prisma: ?          @map("low_stock_threshold") | ??? lowStockThreshold ??? ProductVariant; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | ProductStatus; DB ProductStatus |  | NO | 'draft'::"ProductStatus"; Prisma: roductStatus @default(DRAFT) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime      @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime      @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| product_variants_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| product_variants_pkey | p | PRIMARY KEY (id) | true |
| product_variants_tenant_product_fkey | f | FOREIGN KEY (merchant_id, product_id) REFERENCES products(merchant_id, id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| product_variants_merchant_id_idx | CREATE INDEX product_variants_merchant_id_idx ON public.product_variants USING btree (merchant_id) |
| product_variants_pkey | CREATE UNIQUE INDEX product_variants_pkey ON public.product_variants USING btree (id) |
| product_variants_product_id_idx | CREATE INDEX product_variants_product_id_idx ON public.product_variants USING btree (product_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant          Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
product           Product       @relation(fields: [merchantId, productId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "product_variants_tenant_product_fkey")
```

### CRUD references

| Operation | Source |
| --- | --- |
| findFirst | [apps/api/src/modules/internal-ai/internal-ai.service.ts:239](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L239) |

## ProductImage ? product_images

???????: ??????????????? product. Source: [apps/api/prisma/schema.prisma:421](../../apps/api/prisma/schema.prisma#L421). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: NOT_VERIFIED ? ????? direct delegate call ?? scan ???; ??????? UNUSED.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | product_images_merchant_id_fkey, PK, product_images_tenant_product_fkey | NO | DB: none; Prisma: String   @id @default(uuid()) @db.Uuid | ?????????? | ????? direct call; NOT_VERIFIED |
| merchantId | merchant_id | String; DB uuid | product_images_merchant_id_fkey, product_images_tenant_product_fkey | NO | DB: none; Prisma: g   @db.Uuid @map("merchant_id") | ????????????????????? | ????? direct call; NOT_VERIFIED |
| productId | product_id | String; DB uuid | product_images_tenant_product_fkey | NO | DB: none; Prisma: ng   @db.Uuid @map("product_id") | ??????????? product; ?? FK ???????? | ????? direct call; NOT_VERIFIED |
| imageUrl | image_url | String; DB text |  | NO | DB: none; Prisma: ing   @map("image_url") @db.Text | ??? imageUrl ??? ProductImage; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| altText | alt_text | String?; DB varchar(255) |  | YES | DB: none; Prisma: ing?  @map("alt_text") @db.VarChar(255) | ??? altText ??? ProductImage; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| sortOrder | sort_order | Int; DB int4 |  | NO | 0; Prisma: nt      @default(0) @map("sort_order") | ??? sortOrder ??? ProductImage; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: me @default(now()) @map("created_at") | ??????????????? | ????? direct call; NOT_VERIFIED |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| product_images_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| product_images_pkey | p | PRIMARY KEY (id) | true |
| product_images_tenant_product_fkey | f | FOREIGN KEY (merchant_id, product_id) REFERENCES products(merchant_id, id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| product_images_merchant_id_idx | CREATE INDEX product_images_merchant_id_idx ON public.product_images USING btree (merchant_id) |
| product_images_pkey | CREATE UNIQUE INDEX product_images_pkey ON public.product_images USING btree (id) |
| product_images_product_id_idx | CREATE INDEX product_images_product_id_idx ON public.product_images USING btree (product_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant   Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
product    Product  @relation(fields: [merchantId, productId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "product_images_tenant_product_fkey")
```

### CRUD references

NOT_VERIFIED ? ???????? raw SQL/nested relation writes ???

## KnowledgeBaseDocument ? knowledge_base_documents

???????: FAQ ??? store_profile ?????????????????. Source: [apps/api/prisma/schema.prisma:437](../../apps/api/prisma/schema.prisma#L437). Runtime count: **1**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | knowledge_base_documents_merchant_id_fkey, PK | NO | DB: none; Prisma: String         @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | knowledge_base_documents_merchant_id_fkey | NO | DB: none; Prisma: g         @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| type | type | String; DB varchar(100) |  | NO | DB: none; Prisma: String         @db.VarChar(100) | ??? type ??? KnowledgeBaseDocument; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| title | title | String; DB varchar(255) |  | NO | DB: none; Prisma: String         @db.VarChar(255) | ??? title ??? KnowledgeBaseDocument; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| content | content | String; DB text |  | NO | DB: none; Prisma: ring         @db.Text | ????????????????? ????????????????? | ?? CRUD references ???????? |
| status | status | DocumentStatus; DB DocumentStatus |  | NO | 'active'::"DocumentStatus"; Prisma: tatus @default(ACTIVE) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: me       @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: me       @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| knowledge_base_documents_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| knowledge_base_documents_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| knowledge_base_documents_merchant_id_idx | CREATE INDEX knowledge_base_documents_merchant_id_idx ON public.knowledge_base_documents USING btree (merchant_id) |
| knowledge_base_documents_pkey | CREATE UNIQUE INDEX knowledge_base_documents_pkey ON public.knowledge_base_documents USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant   Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findMany | [apps/api/src/modules/internal-ai/internal-ai.service.ts:139](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L139) |
| findFirst | [apps/api/src/modules/internal-ai/internal-ai.service.ts:240](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L240) |
| findMany | [apps/api/src/modules/internal-ai/local-knowledge.service.ts:46](../../apps/api/src/modules/internal-ai/local-knowledge.service.ts#L46) |
| count | [apps/api/src/modules/merchant-activation/activation-readiness.ts:23](../../apps/api/src/modules/merchant-activation/activation-readiness.ts#L23) |
| findMany | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:121](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L121) |
| count | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:171](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L171) |
| findMany | [apps/api/src/modules/store-information/store-information.service.ts:33](../../apps/api/src/modules/store-information/store-information.service.ts#L33) |
| findMany | [apps/api/src/modules/store-information/store-information.service.ts:53](../../apps/api/src/modules/store-information/store-information.service.ts#L53) |
| updateMany | [apps/api/src/modules/store-information/store-information.service.ts:55](../../apps/api/src/modules/store-information/store-information.service.ts#L55) |
| update | [apps/api/src/modules/store-information/store-information.service.ts:58](../../apps/api/src/modules/store-information/store-information.service.ts#L58) |
| create | [apps/api/src/modules/store-information/store-information.service.ts:59](../../apps/api/src/modules/store-information/store-information.service.ts#L59) |
| upsert | [apps/api/src/modules/store-information/store-information.service.ts:97](../../apps/api/src/modules/store-information/store-information.service.ts#L97) |

## VectorDocument ? vector_documents

???????: ????????? chunk/embedding ?? DB; live local QA ????? RAM documents. Source: [apps/api/prisma/schema.prisma:452](../../apps/api/prisma/schema.prisma#L452). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | vector_documents_merchant_id_fkey, PK | NO | DB: none; Prisma: String         @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | vector_documents_merchant_id_fkey | NO | DB: none; Prisma: g         @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| sourceType | source_type | String; DB varchar(100) |  | NO | DB: none; Prisma: g         @map("source_type") @db.VarChar(100) | ??? sourceType ??? VectorDocument; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| sourceId | source_id | String; DB uuid |  | NO | DB: none; Prisma: ing         @map("source_id") @db.Uuid | ??????????? source; ?? FK ???????? | ?? CRUD references ???????? |
| chunkText | chunk_text | String; DB text |  | NO | DB: none; Prisma: ng         @map("chunk_text") @db.Text | ??? chunkText ??? VectorDocument; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| embedding | embedding | Json?; DB jsonb |  | YES | DB: none; Prisma: n? | ???????? JSON ??? schema ?????? | ?? CRUD references ???????? |
| metadata | metadata | Json?; DB jsonb |  | YES | DB: none; Prisma: on? | ??????????????? JSON; ???????? schema ?????????????? | ?? CRUD references ???????? |
| status | status | DocumentStatus; DB DocumentStatus |  | NO | 'active'::"DocumentStatus"; Prisma: tatus @default(ACTIVE) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: me       @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: me       @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| vector_documents_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| vector_documents_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| vector_documents_merchant_id_idx | CREATE INDEX vector_documents_merchant_id_idx ON public.vector_documents USING btree (merchant_id) |
| vector_documents_pkey | CREATE UNIQUE INDEX vector_documents_pkey ON public.vector_documents USING btree (id) |
| vector_documents_source_id_idx | CREATE INDEX vector_documents_source_id_idx ON public.vector_documents USING btree (source_id) |
| vector_documents_source_type_idx | CREATE INDEX vector_documents_source_type_idx ON public.vector_documents USING btree (source_type) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant   Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findMany | [apps/api/src/modules/internal-ai/internal-ai.service.ts:165](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L165) |
| findMany | [apps/api/src/modules/internal-ai/internal-ai.service.ts:229](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L229) |
| updateMany | [apps/api/src/modules/internal-ai/internal-ai.service.ts:256](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L256) |
| create | [apps/api/src/modules/internal-ai/internal-ai.service.ts:262](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L262) |
| deleteMany | [apps/api/src/modules/internal-ai/internal-ai.service.ts:281](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L281) |

## Customer ? customers

???????: ??????????????????????? channel ??? external user ID. Source: [apps/api/prisma/schema.prisma:472](../../apps/api/prisma/schema.prisma#L472). Runtime count: **2**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | customers_merchant_id_fkey, PK, customers_tenant_channel_fkey | NO | DB: none; Prisma: String            @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | customers_merchant_id_fkey, customers_tenant_channel_fkey | NO | DB: none; Prisma: String            @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| channelId | channel_id | String; DB uuid | customers_tenant_channel_fkey | NO | DB: none; Prisma: String            @db.Uuid @map("channel_id") | ?????????????????? | ?? CRUD references ???????? |
| externalUserId | external_user_id | String; DB varchar(255) |  | NO | DB: none; Prisma: tring            @map("external_user_id") @db.VarChar(255) | ??????????????????????????; ????????? | ?? CRUD references ???????? |
| displayName | display_name | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?           @map("display_name") @db.VarChar(255) | ??? displayName ??? Customer; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| phone | phone | String?; DB varchar(50) |  | YES | DB: none; Prisma: String?           @db.VarChar(50) | ??? phone ??? Customer; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| email | email | String?; DB varchar(255) |  | YES | DB: none; Prisma: String?           @db.VarChar(255) | ?????; ??????????????? | ?? CRUD references ???????? |
| profilePictureUrl | profile_picture_url | String?; DB text |  | YES | DB: none; Prisma: g?           @map("profile_picture_url") @db.Text | ??? profilePictureUrl ??? Customer; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| profileUpdatedAt | profile_updated_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: me?         @map("profile_updated_at") | ???? profileUpdatedAt ?????? lifecycle | ?? CRUD references ???????? |
| profileRefreshAfter | profile_refresh_after | DateTime?; DB timestamp |  | YES | DB: none; Prisma: ?        @map("profile_refresh_after") | ??? profileRefreshAfter ??? Customer; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| profileRefreshFailures | profile_refresh_failures | Int; DB int4 |  | NO | 0; Prisma: t           @default(0) @map("profile_refresh_failures") | ??? profileRefreshFailures ??? Customer; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| isBlocked | is_blocked | Boolean; DB bool |  | NO | false; Prisma: Boolean           @default(false) @map("is_blocked") | ??? isBlocked ??? Customer; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| blockedReason | blocked_reason | String?; DB text |  | YES | DB: none; Prisma: tring?           @map("blocked_reason") @db.Text | ??? blockedReason ??? Customer; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime          @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime          @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| customers_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| customers_pkey | p | PRIMARY KEY (id) | true |
| customers_profile_failures_check | c | CHECK (((profile_refresh_failures >= 0) AND (profile_refresh_failures <= 10))) | true |
| customers_tenant_channel_fkey | f | FOREIGN KEY (merchant_id, channel_id) REFERENCES channels(merchant_id, id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| customers_channel_id_external_user_id_key | CREATE UNIQUE INDEX customers_channel_id_external_user_id_key ON public.customers USING btree (channel_id, external_user_id) |
| customers_channel_id_idx | CREATE INDEX customers_channel_id_idx ON public.customers USING btree (channel_id) |
| customers_email_idx | CREATE INDEX customers_email_idx ON public.customers USING btree (email) |
| customers_external_user_id_idx | CREATE INDEX customers_external_user_id_idx ON public.customers USING btree (external_user_id) |
| customers_merchant_id_id_channel_id_key | CREATE UNIQUE INDEX customers_merchant_id_id_channel_id_key ON public.customers USING btree (merchant_id, id, channel_id) |
| customers_merchant_id_id_key | CREATE UNIQUE INDEX customers_merchant_id_id_key ON public.customers USING btree (merchant_id, id) |
| customers_merchant_id_idx | CREATE INDEX customers_merchant_id_idx ON public.customers USING btree (merchant_id) |
| customers_pkey | CREATE UNIQUE INDEX customers_pkey ON public.customers USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiExecutions       AiExecution[]
merchant           Merchant          @relation(fields: [merchantId], references: [id], onDelete: Cascade)
channel            Channel           @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "customers_tenant_channel_fkey")
conversations      Conversation[]
aiActionLogs       AiActionLog[]
guardrailEvents    GuardrailEvent[]
customerMemories   CustomerMemory[]
handoverTickets    HandoverTicket[]
handoverMessagesSent HandoverMessage[] @relation("HandoverMessageSenderCustomer")
```

### CRUD references

| Operation | Source |
| --- | --- |
| findFirst | [apps/api/src/modules/line-profiles/line-customer-profile.service.ts:39](../../apps/api/src/modules/line-profiles/line-customer-profile.service.ts#L39) |
| updateMany | [apps/api/src/modules/line-profiles/line-customer-profile.service.ts:51](../../apps/api/src/modules/line-profiles/line-customer-profile.service.ts#L51) |
| updateMany | [apps/api/src/modules/line-profiles/line-customer-profile.service.ts:65](../../apps/api/src/modules/line-profiles/line-customer-profile.service.ts#L65) |
| updateMany | [apps/api/src/modules/line-profiles/line-customer-profile.service.ts:75](../../apps/api/src/modules/line-profiles/line-customer-profile.service.ts#L75) |
| findUnique | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:119](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L119) |
| create | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:122](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L122) |

## Conversation ? conversations

???????: ???????????/??????????????????????????. Source: [apps/api/prisma/schema.prisma:508](../../apps/api/prisma/schema.prisma#L508). Runtime count: **2**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | conversations_main_identity_fkey, conversations_merchant_id_fkey, PK, conversations_tenant_channel_fkey, conversations_tenant_customer_fkey | NO | DB: none; Prisma: String             @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | conversations_main_identity_fkey, conversations_merchant_id_fkey, conversations_tenant_channel_fkey, conversations_tenant_customer_fkey | NO | DB: none; Prisma: String             @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| customerId | customer_id | String; DB uuid | conversations_main_identity_fkey, conversations_tenant_customer_fkey | NO | DB: none; Prisma: String             @db.Uuid @map("customer_id") | ?????????? | ?? CRUD references ???????? |
| channelId | channel_id | String; DB uuid | conversations_main_identity_fkey, conversations_tenant_channel_fkey | NO | DB: none; Prisma: String             @db.Uuid @map("channel_id") | ?????????????????? | ?? CRUD references ???????? |
| status | status | ConversationStatus; DB ConversationStatus |  | NO | 'ai_active'::"ConversationStatus"; Prisma: tionStatus @default(AI_ACTIVE) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| ownerType | owner_type | String?; DB varchar(50) |  | YES | DB: none; Prisma: String?            @map("owner_type") @db.VarChar(50) | ??? ownerType ??? Conversation; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| controlRevision | control_revision | Int; DB int4 |  | NO | 0; Prisma: t               @default(0) @map("control_revision") | ??? version ?????????????????????????????????? | ?? CRUD references ???????? |
| assignedStaffId | assigned_staff_id | String?; DB uuid |  | YES | DB: none; Prisma: ?            @db.Uuid @map("assigned_staff_id") | ??????????? assignedStaff; ?? FK ???????? | ?? CRUD references ???????? |
| lastMessageAt | last_message_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: me?          @map("last_message_at") | ???? lastMessageAt ?????? lifecycle | ?? CRUD references ???????? |
| mainConversationId | main_conversation_id | String?; DB uuid | conversations_main_identity_fkey | YES | DB: none; Prisma: ?        @db.Uuid @map("main_conversation_id") | ????????????????????????????????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: ateTime           @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: ateTime           @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| conversations_control_revision_check | c | CHECK ((control_revision >= 0)) | true |
| conversations_main_identity_fkey | f | FOREIGN KEY (merchant_id, main_conversation_id, customer_id, channel_id) REFERENCES conversations(merchant_id, id, customer_id, channel_id) | true |
| conversations_main_not_self_check | c | CHECK ((main_conversation_id IS DISTINCT FROM id)) | true |
| conversations_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| conversations_pkey | p | PRIMARY KEY (id) | true |
| conversations_tenant_channel_fkey | f | FOREIGN KEY (merchant_id, channel_id) REFERENCES channels(merchant_id, id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| conversations_tenant_customer_fkey | f | FOREIGN KEY (merchant_id, customer_id) REFERENCES customers(merchant_id, id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| conversations_assigned_staff_id_idx | CREATE INDEX conversations_assigned_staff_id_idx ON public.conversations USING btree (assigned_staff_id) |
| conversations_channel_id_idx | CREATE INDEX conversations_channel_id_idx ON public.conversations USING btree (channel_id) |
| conversations_customer_id_idx | CREATE INDEX conversations_customer_id_idx ON public.conversations USING btree (customer_id) |
| conversations_merchant_id_id_customer_id_channel_id_key | CREATE UNIQUE INDEX conversations_merchant_id_id_customer_id_channel_id_key ON public.conversations USING btree (merchant_id, id, customer_id, channel_id) |
| conversations_merchant_id_id_key | CREATE UNIQUE INDEX conversations_merchant_id_id_key ON public.conversations USING btree (merchant_id, id) |
| conversations_merchant_id_idx | CREATE INDEX conversations_merchant_id_idx ON public.conversations USING btree (merchant_id) |
| conversations_merchant_id_last_message_at_id_idx | CREATE INDEX conversations_merchant_id_last_message_at_id_idx ON public.conversations USING btree (merchant_id, last_message_at, id) |
| conversations_merchant_id_main_conversation_id_idx | CREATE INDEX conversations_merchant_id_main_conversation_id_idx ON public.conversations USING btree (merchant_id, main_conversation_id) |
| conversations_one_main_per_customer | CREATE UNIQUE INDEX conversations_one_main_per_customer ON public.conversations USING btree (merchant_id, channel_id, customer_id) WHERE (main_conversation_id IS NULL) |
| conversations_pkey | CREATE UNIQUE INDEX conversations_pkey ON public.conversations USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiExecutions    AiExecution[]
mainConversation Conversation?    @relation("InboxConversationGroup", fields: [merchantId, mainConversationId, customerId, channelId], references: [merchantId, id, customerId, channelId], onDelete: NoAction, onUpdate: NoAction, map: "conversations_main_identity_fkey")
previousConversations Conversation[] @relation("InboxConversationGroup")
merchant        Merchant           @relation(fields: [merchantId], references: [id], onDelete: Cascade)
customer        Customer           @relation(fields: [merchantId, customerId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_customer_fkey")
channel         Channel            @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "conversations_tenant_channel_fkey")
messages        Message[]
aiActionLogs    AiActionLog[]
guardrailEvents GuardrailEvent[]
sourceMemories  CustomerMemory[]   @relation("CustomerMemorySourceConversation")
handoverTickets HandoverTicket[]
preferences ConversationPreference[]
notes ConversationNote[]
```

### CRUD references

| Operation | Source |
| --- | --- |
| update | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:152](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L152) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:29](../../apps/api/src/modules/conversations/conversation-management.service.ts#L29) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:152](../../apps/api/src/modules/conversations/conversation-management.service.ts#L152) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:196](../../apps/api/src/modules/conversations/conversation-management.service.ts#L196) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:211](../../apps/api/src/modules/conversations/conversation-management.service.ts#L211) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:239](../../apps/api/src/modules/conversations/conversation-management.service.ts#L239) |
| findFirst | [apps/api/src/modules/conversations/conversations.service.ts:76](../../apps/api/src/modules/conversations/conversations.service.ts#L76) |
| findFirst | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:124](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L124) |
| create | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:127](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L127) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:139](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L139) |
| updateMany | [apps/api/src/modules/store-information/staff-management.service.ts:355](../../apps/api/src/modules/store-information/staff-management.service.ts#L355) |

## ConversationPreference ? conversation_preferences

???????: favorite/read marker ????????????????. Source: [apps/api/prisma/schema.prisma:547](../../apps/api/prisma/schema.prisma#L547). Runtime count: **2**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| merchantId | merchant_id | String; DB uuid | conversation_preferences_merchant_id_conversation_id_fkey, conversation_preferences_merchant_id_merchant_user_id_fkey, PK | NO | DB: none; Prisma: g @map("merchant_id") @db.Uuid | ????????????????????? | ?? CRUD references ???????? |
| conversationId | conversation_id | String; DB uuid | conversation_preferences_merchant_id_conversation_id_fkey, PK | NO | DB: none; Prisma: g @map("conversation_id") @db.Uuid | ????????????? | ?? CRUD references ???????? |
| merchantUserId | merchant_user_id | String; DB uuid | conversation_preferences_merchant_id_merchant_user_id_fkey, PK | NO | DB: none; Prisma: g @map("merchant_user_id") @db.Uuid | ??????????? merchantUser; ?? FK ???????? | ?? CRUD references ???????? |
| favorite | favorite | Boolean; DB bool |  | NO | false; Prisma: n @default(false) | ??? favorite ??? ConversationPreference; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| lastReadAt | last_read_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: ? @map("last_read_at") | ???? lastReadAt ?????? lifecycle | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| conversation_preferences_merchant_id_conversation_id_fkey | f | FOREIGN KEY (merchant_id, conversation_id) REFERENCES conversations(merchant_id, id) ON DELETE CASCADE | true |
| conversation_preferences_merchant_id_merchant_user_id_fkey | f | FOREIGN KEY (merchant_id, merchant_user_id) REFERENCES merchant_users(merchant_id, id) ON DELETE CASCADE | true |
| conversation_preferences_pkey | p | PRIMARY KEY (merchant_id, conversation_id, merchant_user_id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| conversation_preferences_pkey | CREATE UNIQUE INDEX conversation_preferences_pkey ON public.conversation_preferences USING btree (merchant_id, conversation_id, merchant_user_id) |

### Prisma relation objects (?????? DB columns)

```prisma
conversation Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade)
member MerchantUser @relation(fields: [merchantId, merchantUserId], references: [merchantId, id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findUnique | [apps/api/src/modules/conversations/conversation-management.service.ts:75](../../apps/api/src/modules/conversations/conversation-management.service.ts#L75) |
| upsert | [apps/api/src/modules/conversations/conversation-management.service.ts:101](../../apps/api/src/modules/conversations/conversation-management.service.ts#L101) |

## ConversationNote ? conversation_notes

???????: ????????????????????????. Source: [apps/api/prisma/schema.prisma:559](../../apps/api/prisma/schema.prisma#L559). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | conversation_notes_merchant_id_conversation_id_fkey, conversation_notes_merchant_id_merchant_user_id_fkey, PK | NO | DB: none; Prisma: g @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | conversation_notes_merchant_id_conversation_id_fkey, conversation_notes_merchant_id_merchant_user_id_fkey | NO | DB: none; Prisma: g @map("merchant_id") @db.Uuid | ????????????????????? | ?? CRUD references ???????? |
| conversationId | conversation_id | String; DB uuid | conversation_notes_merchant_id_conversation_id_fkey | NO | DB: none; Prisma: g @map("conversation_id") @db.Uuid | ????????????? | ?? CRUD references ???????? |
| merchantUserId | merchant_user_id | String; DB uuid | conversation_notes_merchant_id_merchant_user_id_fkey | NO | DB: none; Prisma: g @map("merchant_user_id") @db.Uuid | ??????????? merchantUser; ?? FK ???????? | ?? CRUD references ???????? |
| content | content | String; DB varchar(4000) |  | NO | DB: none; Prisma: g @db.VarChar(4000) | ????????????????? ????????????????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: e @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| conversation_notes_content_check | c | CHECK ((length(btrim((content)::text)) > 0)) | true |
| conversation_notes_merchant_id_conversation_id_fkey | f | FOREIGN KEY (merchant_id, conversation_id) REFERENCES conversations(merchant_id, id) ON DELETE CASCADE | true |
| conversation_notes_merchant_id_merchant_user_id_fkey | f | FOREIGN KEY (merchant_id, merchant_user_id) REFERENCES merchant_users(merchant_id, id) ON DELETE RESTRICT | true |
| conversation_notes_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| conversation_notes_merchant_id_conversation_id_created_at_idx | CREATE INDEX conversation_notes_merchant_id_conversation_id_created_at_idx ON public.conversation_notes USING btree (merchant_id, conversation_id, created_at) |
| conversation_notes_pkey | CREATE UNIQUE INDEX conversation_notes_pkey ON public.conversation_notes USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
conversation Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade)
author MerchantUser @relation(fields: [merchantId, merchantUserId], references: [merchantId, id], onDelete: Restrict)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findMany | [apps/api/src/modules/conversations/conversation-management.service.ts:76](../../apps/api/src/modules/conversations/conversation-management.service.ts#L76) |
| findUnique | [apps/api/src/modules/conversations/conversation-management.service.ts:120](../../apps/api/src/modules/conversations/conversation-management.service.ts#L120) |
| create | [apps/api/src/modules/conversations/conversation-management.service.ts:126](../../apps/api/src/modules/conversations/conversation-management.service.ts#L126) |

## Message ? messages

???????: ???????????????? AI ????????? system. Source: [apps/api/prisma/schema.prisma:572](../../apps/api/prisma/schema.prisma#L572). Runtime count: **47**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | messages_merchant_id_fkey, PK, messages_tenant_conversation_fkey | NO | DB: none; Prisma: String       @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | messages_merchant_id_fkey, messages_tenant_conversation_fkey | NO | DB: none; Prisma: String       @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| conversationId | conversation_id | String; DB uuid | messages_tenant_conversation_fkey | NO | DB: none; Prisma: ring       @db.Uuid @map("conversation_id") | ????????????? | ?? CRUD references ???????? |
| senderType | sender_type | SenderType; DB SenderType |  | NO | DB: none; Prisma: nderType   @map("sender_type") | ??? senderType ??? Message; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| senderId | sender_id | String?; DB uuid |  | YES | DB: none; Prisma: String?      @db.Uuid @map("sender_id") | ??????????? sender; ?? FK ???????? | ?? CRUD references ???????? |
| messageType | message_type | MessageType; DB MessageType |  | NO | DB: none; Prisma: ageType  @map("message_type") | ??? messageType ??? Message; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| content | content | String; DB text |  | NO | DB: none; Prisma: String       @db.Text | ????????????????? ????????????????? | ?? CRUD references ???????? |
| receivedAt | received_at | DateTime; DB timestamp |  | NO | clock_timestamp(); Prisma: DateTime     @default(dbgenerated("clock_timestamp()")) @map("received_at") | ???? receivedAt ?????? lifecycle | ?? CRUD references ???????? |
| metadata | metadata | Json?; DB jsonb |  | YES | DB: none; Prisma: Json? | ??????????????? JSON; ???????? schema ?????????????? | ?? CRUD references ???????? |
| externalMessageId | external_message_id | String?; DB varchar(255) |  | YES | DB: none; Prisma: ?      @map("external_message_id") @db.VarChar(255) | ??????????? externalMessage; ?? FK ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime     @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| messages_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| messages_pkey | p | PRIMARY KEY (id) | true |
| messages_tenant_conversation_fkey | f | FOREIGN KEY (merchant_id, conversation_id) REFERENCES conversations(merchant_id, id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| messages_conversation_id_idx | CREATE INDEX messages_conversation_id_idx ON public.messages USING btree (conversation_id) |
| messages_external_message_id_idx | CREATE INDEX messages_external_message_id_idx ON public.messages USING btree (external_message_id) |
| messages_merchant_conversation_received_idx | CREATE INDEX messages_merchant_conversation_received_idx ON public.messages USING btree (merchant_id, conversation_id, received_at) |
| messages_merchant_id_conversation_id_created_at_id_idx | CREATE INDEX messages_merchant_id_conversation_id_created_at_id_idx ON public.messages USING btree (merchant_id, conversation_id, created_at, id) |
| messages_merchant_id_id_conversation_id_key | CREATE UNIQUE INDEX messages_merchant_id_id_conversation_id_key ON public.messages USING btree (merchant_id, id, conversation_id) |
| messages_merchant_id_idx | CREATE INDEX messages_merchant_id_idx ON public.messages USING btree (merchant_id) |
| messages_pkey | CREATE UNIQUE INDEX messages_pkey ON public.messages USING btree (id) |
| messages_sender_id_idx | CREATE INDEX messages_sender_id_idx ON public.messages USING btree (sender_id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiExecutions      AiExecution[]
merchant          Merchant     @relation(fields: [merchantId], references: [id], onDelete: Cascade)
conversation      Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "messages_tenant_conversation_fkey")
```

### CRUD references

| Operation | Source |
| --- | --- |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:210](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L210) |
| findMany | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:467](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L467) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:109](../../apps/api/src/modules/conversations/conversation-management.service.ts#L109) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:178](../../apps/api/src/modules/conversations/conversation-management.service.ts#L178) |
| create | [apps/api/src/modules/conversations/conversation-management.service.ts:223](../../apps/api/src/modules/conversations/conversation-management.service.ts#L223) |
| findUnique | [apps/api/src/modules/conversations/conversation-management.service.ts:247](../../apps/api/src/modules/conversations/conversation-management.service.ts#L247) |
| create | [apps/api/src/modules/conversations/conversation-management.service.ts:255](../../apps/api/src/modules/conversations/conversation-management.service.ts#L255) |
| findFirstOrThrow | [apps/api/src/modules/conversations/conversation-management.service.ts:267](../../apps/api/src/modules/conversations/conversation-management.service.ts#L267) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:271](../../apps/api/src/modules/conversations/conversation-management.service.ts#L271) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:279](../../apps/api/src/modules/conversations/conversation-management.service.ts#L279) |
| updateMany | [apps/api/src/modules/conversations/conversation-management.service.ts:284](../../apps/api/src/modules/conversations/conversation-management.service.ts#L284) |
| findFirst | [apps/api/src/modules/conversations/conversations.service.ts:57](../../apps/api/src/modules/conversations/conversations.service.ts#L57) |
| findMany | [apps/api/src/modules/conversations/conversations.service.ts:85](../../apps/api/src/modules/conversations/conversations.service.ts#L85) |
| findMany | [apps/api/src/modules/conversations/conversations.service.ts:102](../../apps/api/src/modules/conversations/conversations.service.ts#L102) |
| findMany | [apps/api/src/modules/internal-ai/internal-ai.service.ts:324](../../apps/api/src/modules/internal-ai/internal-ai.service.ts#L324) |
| findFirst | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:129](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L129) |
| create | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:142](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L142) |
| findFirst | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:176](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L176) |
| create | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:232](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L232) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:247](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L247) |
| update | [apps/api/src/modules/line-webhooks/line-webhooks.service.ts:271](../../apps/api/src/modules/line-webhooks/line-webhooks.service.ts#L271) |

## AiSetting ? ai_settings

???????: ?????????????? activation ??? AI ???????. Source: [apps/api/prisma/schema.prisma:609](../../apps/api/prisma/schema.prisma#L609). Runtime count: **2**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | ai_settings_activation_actor_fkey, ai_settings_merchant_id_fkey, PK | NO | DB: none; Prisma: String    @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | ai_settings_merchant_id_fkey | NO | DB: none; Prisma: String    @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| botName | bot_name | String; DB varchar(100) |  | NO | DB: none; Prisma: String    @map("bot_name") @db.VarChar(100) | ??? botName ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| language | language | String; DB varchar(20) |  | NO | DB: none; Prisma: String    @db.VarChar(20) | ??? language ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| tone | tone | String?; DB varchar(100) |  | YES | DB: none; Prisma: String?   @db.VarChar(100) | ??? tone ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| formality | formality | String?; DB varchar(100) |  | YES | DB: none; Prisma: String?   @db.VarChar(100) | ??? formality ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| handoverThreshold | handover_threshold | Decimal?; DB numeric |  | YES | DB: none; Prisma: cimal?  @map("handover_threshold") @db.Decimal(5, 4) | ??? handoverThreshold ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| maxRecommendedProducts | max_recommended_products | Int?; DB int4 |  | YES | DB: none; Prisma: ?      @map("max_recommended_products") | ??? maxRecommendedProducts ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| memoryEnabled | memory_enabled | Boolean?; DB bool |  | YES | DB: none; Prisma: Boolean?  @map("memory_enabled") | ??? memoryEnabled ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| allowedTopics | allowed_topics | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?     @map("allowed_topics") | ??? allowedTopics ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| forbiddenActions | forbidden_actions | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?     @map("forbidden_actions") | ??? forbiddenActions ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| storeRules | store_rules | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?     @map("store_rules") | ??? storeRules ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| pronoun | pronoun | String?; DB varchar(80) |  | YES | DB: none; Prisma: String?   @db.VarChar(80) | ??? pronoun ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| useEmoji | use_emoji | Boolean; DB bool |  | NO | true; Prisma: Boolean   @default(true) @map("use_emoji") | ??? useEmoji ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| responseLength | response_length | AiResponseLength; DB AiResponseLength |  | NO | 'medium'::"AiResponseLength"; Prisma: nseLength @default(MEDIUM) @map("response_length") | ??? responseLength ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| recommendProducts | recommend_products | Boolean; DB bool |  | NO | true; Prisma: oolean   @default(true) @map("recommend_products") | ??? recommendProducts ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| checkStock | check_stock | Boolean; DB bool |  | NO | true; Prisma: Boolean   @default(true) @map("check_stock") | ??? checkStock ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| compareProducts | compare_products | Boolean; DB bool |  | NO | true; Prisma: Boolean   @default(true) @map("compare_products") | ??? compareProducts ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| answerFaq | answer_faq | Boolean; DB bool |  | NO | true; Prisma: Boolean   @default(true) @map("answer_faq") | ??? answerFaq ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| showPrices | show_prices | Boolean; DB bool |  | NO | true; Prisma: Boolean   @default(true) @map("show_prices") | ??? showPrices ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| showPromotions | show_promotions | Boolean; DB bool |  | NO | true; Prisma: Boolean   @default(true) @map("show_promotions") | ??? showPromotions ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| recommendRelatedProducts | recommend_related_products | Boolean; DB bool |  | NO | true; Prisma: n @default(true) @map("recommend_related_products") | ??? recommendRelatedProducts ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| fallbackBehavior | fallback_behavior | AiFallbackBehavior; DB AiFallbackBehavior |  | NO | 'notify_and_handoff'::"AiFallbackBehavior"; Prisma: ehavior @default(NOTIFY_AND_HANDOFF) @map("fallback_behavior") | ??? fallbackBehavior ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| rulesConfigured | rules_configured | Boolean; DB bool |  | NO | false; Prisma: Boolean   @default(false) @map("rules_configured") | ??? rulesConfigured ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| aiEnabled | ai_enabled | Boolean; DB bool |  | NO | false; Prisma: Boolean   @default(false) @map("ai_enabled") | ??? aiEnabled ??? AiSetting; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| aiActivatedAt | ai_activated_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: DateTime? @map("ai_activated_at") | ???? aiActivatedAt ?????? lifecycle | ?? CRUD references ???????? |
| aiActivatedByUserId | ai_activated_by_user_id | String?; DB uuid | ai_settings_activation_actor_fkey | YES | DB: none; Prisma: ing?   @db.Uuid @map("ai_activated_by_user_id") | ??????????? aiActivatedByUser; ?? FK ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime  @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime  @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| ai_settings_activation_actor_fkey | f | FOREIGN KEY (ai_activated_by_user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| ai_settings_enabled_activation_proof_check | c | CHECK (((NOT ai_enabled) OR (ai_activated_at IS NOT NULL))) | true |
| ai_settings_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| ai_settings_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| ai_settings_merchant_id_idx | CREATE INDEX ai_settings_merchant_id_idx ON public.ai_settings USING btree (merchant_id) |
| ai_settings_merchant_id_key | CREATE UNIQUE INDEX ai_settings_merchant_id_key ON public.ai_settings USING btree (merchant_id) |
| ai_settings_pkey | CREATE UNIQUE INDEX ai_settings_pkey ON public.ai_settings USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
activationActor        User?     @relation("AiActivationActor", fields: [aiActivatedByUserId], references: [id], onDelete: SetNull, map: "ai_settings_activation_actor_fkey")
rules                  MerchantAiRule[]
merchant               Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findUnique | [apps/api/src/modules/merchant-activation/activation-readiness.ts:20](../../apps/api/src/modules/merchant-activation/activation-readiness.ts#L20) |
| findFirst | [apps/api/src/modules/merchant-activation/activation-readiness.ts:50](../../apps/api/src/modules/merchant-activation/activation-readiness.ts#L50) |
| update | [apps/api/src/modules/merchant-activation/merchant-activation.service.ts:52](../../apps/api/src/modules/merchant-activation/merchant-activation.service.ts#L52) |
| findUnique | [apps/api/src/modules/merchant-activation/merchant-activation.service.ts:60](../../apps/api/src/modules/merchant-activation/merchant-activation.service.ts#L60) |
| update | [apps/api/src/modules/merchant-activation/merchant-activation.service.ts:62](../../apps/api/src/modules/merchant-activation/merchant-activation.service.ts#L62) |
| findUnique | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:19](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L19) |
| findUnique | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:55](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L55) |
| findUnique | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:64](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L64) |
| upsert | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:83](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L83) |
| update | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:96](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L96) |

## MerchantAiRule ? merchant_ai_rules

???????: ????????????/??????????? AI ???????. Source: [apps/api/prisma/schema.prisma:648](../../apps/api/prisma/schema.prisma#L648). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | merchant_ai_rules_ai_settings_id_fkey, PK | NO | DB: none; Prisma: String    @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| aiSettingsId | ai_settings_id | String; DB uuid | merchant_ai_rules_ai_settings_id_fkey | NO | DB: none; Prisma: g    @map("ai_settings_id") @db.Uuid | ??????????? aiSettings; ?? FK ???????? | ?? CRUD references ???????? |
| text | text | String; DB varchar(500) |  | NO | DB: none; Prisma: String    @db.VarChar(500) | ??? text ??? MerchantAiRule; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| sortOrder | sort_order | Int; DB int4 |  | NO | DB: none; Prisma: Int       @map("sort_order") | ??? sortOrder ??? MerchantAiRule; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| isEnabled | is_enabled | Boolean; DB bool |  | NO | true; Prisma: lean   @default(true) @map("is_enabled") | ??? isEnabled ??? MerchantAiRule; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: Time  @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: Time  @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| merchant_ai_rules_ai_settings_id_fkey | f | FOREIGN KEY (ai_settings_id) REFERENCES ai_settings(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| merchant_ai_rules_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| merchant_ai_rules_ai_settings_id_sort_order_idx | CREATE INDEX merchant_ai_rules_ai_settings_id_sort_order_idx ON public.merchant_ai_rules USING btree (ai_settings_id, sort_order) |
| merchant_ai_rules_pkey | CREATE UNIQUE INDEX merchant_ai_rules_pkey ON public.merchant_ai_rules USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiSettings   AiSetting @relation(fields: [aiSettingsId], references: [id], onDelete: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| count | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:68](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L68) |
| deleteMany | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:91](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L91) |
| update | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:93](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L93) |
| create | [apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts:94](../../apps/api/src/modules/merchant-ai-settings/merchant-ai-settings.service.ts#L94) |

## PromptVersion ? prompt_versions

???????: ????????? version ??? prompt. Source: [apps/api/prisma/schema.prisma:662](../../apps/api/prisma/schema.prisma#L662). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ????? merchant_id ??????; scope ??????? parent ???????? shared/auth table ?? FK. ????? usage: NOT_VERIFIED ? ????? direct delegate call ?? scan ???; ??????? UNUSED.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | PK | NO | DB: none; Prisma: String        @id @default(uuid()) @db.Uuid | ?????????? | ????? direct call; NOT_VERIFIED |
| name | name | String; DB varchar(255) |  | NO | DB: none; Prisma: String        @db.VarChar(255) | ??????????????????? | ????? direct call; NOT_VERIFIED |
| version | version | String; DB varchar(50) |  | NO | DB: none; Prisma: String        @db.VarChar(50) | ??? version ??? PromptVersion; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| content | content | String; DB text |  | NO | DB: none; Prisma: String        @db.Text | ????????????????? ????????????????? | ????? direct call; NOT_VERIFIED |
| status | status | String; DB varchar(50) |  | NO | DB: none; Prisma: String        @db.VarChar(50) | ?????????????? contract ???????? | ????? direct call; NOT_VERIFIED |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: Time      @default(now()) @map("created_at") | ??????????????? | ????? direct call; NOT_VERIFIED |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: Time      @updatedAt @map("updated_at") | ??????????????? | ????? direct call; NOT_VERIFIED |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| prompt_versions_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| prompt_versions_name_version_key | CREATE UNIQUE INDEX prompt_versions_name_version_key ON public.prompt_versions USING btree (name, version) |
| prompt_versions_pkey | CREATE UNIQUE INDEX prompt_versions_pkey ON public.prompt_versions USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
aiActionLogs AiActionLog[]
```

### CRUD references

NOT_VERIFIED ? ???????? raw SQL/nested relation writes ???

## AiActionLog ? ai_action_logs

???????: decision ??? audit action ??? AI/Staff. Source: [apps/api/prisma/schema.prisma:676](../../apps/api/prisma/schema.prisma#L676). Runtime count: **10**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| logicalDecisionKey | logical_decision_key | String?; DB varchar(255) |  | YES | DB: none; Prisma: ?       @unique @map("logical_decision_key") @db.VarChar(255) | ??? logicalDecisionKey ??? AiActionLog; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| executionId | execution_id | String?; DB uuid | ai_action_logs_tenant_execution_fkey | YES | DB: none; Prisma: tring?         @unique @map("execution_id") @db.Uuid | ???????? AI ???????????? decision | ?? CRUD references ???????? |
| id | id | String; DB uuid | ai_action_logs_conversation_id_fkey, ai_action_logs_customer_id_fkey, ai_action_logs_merchant_id_fkey, PK, ai_action_logs_prompt_version_id_fkey, ai_action_logs_tenant_execution_fkey | NO | DB: none; Prisma: String         @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | ai_action_logs_merchant_id_fkey, ai_action_logs_tenant_execution_fkey | NO | DB: none; Prisma: String         @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| conversationId | conversation_id | String?; DB uuid | ai_action_logs_conversation_id_fkey | YES | DB: none; Prisma: ng?        @db.Uuid @map("conversation_id") | ????????????? | ?? CRUD references ???????? |
| customerId | customer_id | String?; DB uuid | ai_action_logs_customer_id_fkey | YES | DB: none; Prisma: String?        @db.Uuid @map("customer_id") | ?????????? | ?? CRUD references ???????? |
| actionType | action_type | String; DB varchar(100) |  | NO | DB: none; Prisma: String         @map("action_type") @db.VarChar(100) | ??? actionType ??? AiActionLog; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | AiActionStatus; DB AiActionStatus |  | NO | 'proposed'::"AiActionStatus"; Prisma: ctionStatus @default(PROPOSED) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| confidence | confidence | Decimal?; DB numeric |  | YES | DB: none; Prisma: ecimal?       @db.Decimal(5, 4) | ??????????/acceptance ????? ??????????????????????? | ?? CRUD references ???????? |
| inputJson | input_json | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?          @map("input_json") | ??? inputJson ??? AiActionLog; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| outputJson | output_json | Json?; DB jsonb |  | YES | DB: none; Prisma: Json?          @map("output_json") | ??? outputJson ??? AiActionLog; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| validationResult | validation_result | Json?; DB jsonb |  | YES | DB: none; Prisma: ?          @map("validation_result") | ??? validationResult ??? AiActionLog; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| reason | reason | String?; DB text |  | YES | DB: none; Prisma: String?        @db.Text | ??? reason ??? AiActionLog; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| promptVersionId | prompt_version_id | String?; DB uuid | ai_action_logs_prompt_version_id_fkey | YES | DB: none; Prisma: g?        @db.Uuid @map("prompt_version_id") | ??????????? promptVersion; ?? FK ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime       @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| ai_action_logs_conversation_id_fkey | f | FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| ai_action_logs_customer_id_fkey | f | FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| ai_action_logs_decision_pair_check | c | CHECK ((((logical_decision_key IS NULL) AND (execution_id IS NULL)) OR ((logical_decision_key IS NOT NULL) AND (execution_id IS NOT NULL) AND ((action_type)::text = 'ai_reply_decision'::text)))) | true |
| ai_action_logs_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| ai_action_logs_pkey | p | PRIMARY KEY (id) | true |
| ai_action_logs_prompt_version_id_fkey | f | FOREIGN KEY (prompt_version_id) REFERENCES prompt_versions(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| ai_action_logs_tenant_execution_fkey | f | FOREIGN KEY (merchant_id, execution_id) REFERENCES ai_executions(merchant_id, id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| ai_action_logs_conversation_id_idx | CREATE INDEX ai_action_logs_conversation_id_idx ON public.ai_action_logs USING btree (conversation_id) |
| ai_action_logs_customer_id_idx | CREATE INDEX ai_action_logs_customer_id_idx ON public.ai_action_logs USING btree (customer_id) |
| ai_action_logs_execution_id_key | CREATE UNIQUE INDEX ai_action_logs_execution_id_key ON public.ai_action_logs USING btree (execution_id) |
| ai_action_logs_logical_decision_key_key | CREATE UNIQUE INDEX ai_action_logs_logical_decision_key_key ON public.ai_action_logs USING btree (logical_decision_key) |
| ai_action_logs_merchant_id_execution_id_key | CREATE UNIQUE INDEX ai_action_logs_merchant_id_execution_id_key ON public.ai_action_logs USING btree (merchant_id, execution_id) |
| ai_action_logs_merchant_id_idx | CREATE INDEX ai_action_logs_merchant_id_idx ON public.ai_action_logs USING btree (merchant_id) |
| ai_action_logs_pkey | CREATE UNIQUE INDEX ai_action_logs_pkey ON public.ai_action_logs USING btree (id) |
| ai_action_logs_prompt_version_id_idx | CREATE INDEX ai_action_logs_prompt_version_id_idx ON public.ai_action_logs USING btree (prompt_version_id) |

### Prisma relation objects (?????? DB columns)

```prisma
execution        AiExecution?   @relation(fields: [merchantId, executionId], references: [merchantId, id], onDelete: NoAction, onUpdate: NoAction, map: "ai_action_logs_tenant_execution_fkey")
merchant         Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
conversation     Conversation?  @relation(fields: [conversationId], references: [id], onDelete: SetNull)
customer         Customer?      @relation(fields: [customerId], references: [id], onDelete: SetNull)
promptVersion    PromptVersion? @relation(fields: [promptVersionId], references: [id], onDelete: SetNull)
```

### CRUD references

| Operation | Source |
| --- | --- |
| create | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:140](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L140) |
| create | [apps/api/src/modules/merchant-activation/merchant-activation.service.ts:53](../../apps/api/src/modules/merchant-activation/merchant-activation.service.ts#L53) |
| create | [apps/api/src/modules/merchant-activation/merchant-activation.service.ts:63](../../apps/api/src/modules/merchant-activation/merchant-activation.service.ts#L63) |
| create | [apps/api/src/modules/store-information/staff-management.service.ts:67](../../apps/api/src/modules/store-information/staff-management.service.ts#L67) |
| create | [apps/api/src/modules/store-information/store-information.service.ts:98](../../apps/api/src/modules/store-information/store-information.service.ts#L98) |

## GuardrailEvent ? guardrail_events

???????: ?????????????????? guardrail. Source: [apps/api/prisma/schema.prisma:706](../../apps/api/prisma/schema.prisma#L706). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: NOT_VERIFIED ? ????? direct delegate call ?? scan ???; ??????? UNUSED.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | guardrail_events_conversation_id_fkey, guardrail_events_customer_id_fkey, guardrail_events_merchant_id_fkey, PK | NO | DB: none; Prisma: String            @id @default(uuid()) @db.Uuid | ?????????? | ????? direct call; NOT_VERIFIED |
| merchantId | merchant_id | String; DB uuid | guardrail_events_merchant_id_fkey | NO | DB: none; Prisma: String            @db.Uuid @map("merchant_id") | ????????????????????? | ????? direct call; NOT_VERIFIED |
| conversationId | conversation_id | String?; DB uuid | guardrail_events_conversation_id_fkey | YES | DB: none; Prisma: g?           @db.Uuid @map("conversation_id") | ????????????? | ????? direct call; NOT_VERIFIED |
| customerId | customer_id | String?; DB uuid | guardrail_events_customer_id_fkey | YES | DB: none; Prisma: tring?           @db.Uuid @map("customer_id") | ?????????? | ????? direct call; NOT_VERIFIED |
| eventType | event_type | String; DB varchar(100) |  | NO | DB: none; Prisma: String            @map("event_type") @db.VarChar(100) | ??? eventType ??? GuardrailEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| severity | severity | GuardrailSeverity; DB GuardrailSeverity |  | NO | 'low'::"GuardrailSeverity"; Prisma: Severity @default(LOW) | ??? severity ??? GuardrailEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| customerMessage | customer_message | String?; DB text |  | YES | DB: none; Prisma: ?           @map("customer_message") @db.Text | ??? customerMessage ??? GuardrailEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| blockedAction | blocked_action | String?; DB varchar(100) |  | YES | DB: none; Prisma: ng?           @map("blocked_action") @db.VarChar(100) | ??? blockedAction ??? GuardrailEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| aiReply | ai_reply | String?; DB text |  | YES | DB: none; Prisma: String?           @map("ai_reply") @db.Text | ??? aiReply ??? GuardrailEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| description | description | String?; DB text |  | YES | DB: none; Prisma: ring?           @db.Text | ??? description ??? GuardrailEvent; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: ateTime          @default(now()) @map("created_at") | ??????????????? | ????? direct call; NOT_VERIFIED |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| guardrail_events_conversation_id_fkey | f | FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| guardrail_events_customer_id_fkey | f | FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| guardrail_events_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| guardrail_events_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| guardrail_events_conversation_id_idx | CREATE INDEX guardrail_events_conversation_id_idx ON public.guardrail_events USING btree (conversation_id) |
| guardrail_events_customer_id_idx | CREATE INDEX guardrail_events_customer_id_idx ON public.guardrail_events USING btree (customer_id) |
| guardrail_events_merchant_id_idx | CREATE INDEX guardrail_events_merchant_id_idx ON public.guardrail_events USING btree (merchant_id) |
| guardrail_events_pkey | CREATE UNIQUE INDEX guardrail_events_pkey ON public.guardrail_events USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant        Merchant          @relation(fields: [merchantId], references: [id], onDelete: Cascade)
conversation    Conversation?     @relation(fields: [conversationId], references: [id], onDelete: SetNull)
customer        Customer?         @relation(fields: [customerId], references: [id], onDelete: SetNull)
```

### CRUD references

NOT_VERIFIED ? ???????? raw SQL/nested relation writes ???

## CustomerMemory ? customer_memories

???????: ?????????????????????. Source: [apps/api/prisma/schema.prisma:728](../../apps/api/prisma/schema.prisma#L728). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: NOT_VERIFIED ? ????? direct delegate call ?? scan ???; ??????? UNUSED.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | customer_memories_customer_id_fkey, customer_memories_merchant_id_fkey, PK, customer_memories_source_conversation_id_fkey | NO | DB: none; Prisma: String        @id @default(uuid()) @db.Uuid | ?????????? | ????? direct call; NOT_VERIFIED |
| merchantId | merchant_id | String; DB uuid | customer_memories_merchant_id_fkey | NO | DB: none; Prisma: String        @db.Uuid @map("merchant_id") | ????????????????????? | ????? direct call; NOT_VERIFIED |
| customerId | customer_id | String; DB uuid | customer_memories_customer_id_fkey | NO | DB: none; Prisma: String        @db.Uuid @map("customer_id") | ?????????? | ????? direct call; NOT_VERIFIED |
| memoryType | memory_type | String; DB varchar(100) |  | NO | DB: none; Prisma: String        @map("memory_type") @db.VarChar(100) | ??? memoryType ??? CustomerMemory; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| key | key | String; DB varchar(150) |  | NO | DB: none; Prisma: String        @db.VarChar(150) | ??? key ??? CustomerMemory; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| value | value | String; DB text |  | NO | DB: none; Prisma: String        @db.Text | ??? value ??? CustomerMemory; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| confidence | confidence | Decimal?; DB numeric |  | YES | DB: none; Prisma: Decimal?      @db.Decimal(5, 4) | ??????????/acceptance ????? ??????????????????????? | ????? direct call; NOT_VERIFIED |
| sourceConversationId | source_conversation_id | String?; DB uuid | customer_memories_source_conversation_id_fkey | YES | DB: none; Prisma: ?       @db.Uuid @map("source_conversation_id") | ??????????? sourceConversation; ?? FK ???????? | ????? direct call; NOT_VERIFIED |
| lastUsedAt | last_used_at | DateTime?; DB timestamp |  | YES | DB: none; Prisma: DateTime?     @map("last_used_at") | ???? lastUsedAt ?????? lifecycle | ????? direct call; NOT_VERIFIED |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime      @default(now()) @map("created_at") | ??????????????? | ????? direct call; NOT_VERIFIED |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime      @updatedAt @map("updated_at") | ??????????????? | ????? direct call; NOT_VERIFIED |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| customer_memories_customer_id_fkey | f | FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| customer_memories_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| customer_memories_pkey | p | PRIMARY KEY (id) | true |
| customer_memories_source_conversation_id_fkey | f | FOREIGN KEY (source_conversation_id) REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE SET NULL | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| customer_memories_customer_id_idx | CREATE INDEX customer_memories_customer_id_idx ON public.customer_memories USING btree (customer_id) |
| customer_memories_customer_id_key_idx | CREATE INDEX customer_memories_customer_id_key_idx ON public.customer_memories USING btree (customer_id, key) |
| customer_memories_merchant_id_idx | CREATE INDEX customer_memories_merchant_id_idx ON public.customer_memories USING btree (merchant_id) |
| customer_memories_pkey | CREATE UNIQUE INDEX customer_memories_pkey ON public.customer_memories USING btree (id) |
| customer_memories_source_conversation_id_idx | CREATE INDEX customer_memories_source_conversation_id_idx ON public.customer_memories USING btree (source_conversation_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant             Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
customer             Customer      @relation(fields: [customerId], references: [id], onDelete: Cascade)
sourceConversation   Conversation? @relation("CustomerMemorySourceConversation", fields: [sourceConversationId], references: [id], onDelete: SetNull)
```

### CRUD references

NOT_VERIFIED ? ???????? raw SQL/nested relation writes ???

## HandoverTicket ? handover_tickets

???????: ????????????????????????????. Source: [apps/api/prisma/schema.prisma:751](../../apps/api/prisma/schema.prisma#L751). Runtime count: **2**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | handover_tickets_assigned_chatto_admin_id_fkey, handover_tickets_assigned_merchant_user_id_fkey, handover_tickets_conversation_id_fkey, handover_tickets_customer_id_fkey, handover_tickets_merchant_id_fkey, PK | NO | DB: none; Prisma: String          @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | handover_tickets_merchant_id_fkey | NO | DB: none; Prisma: String          @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| conversationId | conversation_id | String; DB uuid | handover_tickets_conversation_id_fkey | NO | DB: none; Prisma: String          @db.Uuid @map("conversation_id") | ????????????? | ?? CRUD references ???????? |
| customerId | customer_id | String; DB uuid | handover_tickets_customer_id_fkey | NO | DB: none; Prisma: String          @db.Uuid @map("customer_id") | ?????????? | ?? CRUD references ???????? |
| reason | reason | String; DB varchar(100) |  | NO | DB: none; Prisma: String          @db.VarChar(100) | ??? reason ??? HandoverTicket; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| priority | priority | TicketPriority; DB TicketPriority |  | NO | 'medium'::"TicketPriority"; Prisma: TicketPriority  @default(MEDIUM) | ??? priority ??? HandoverTicket; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| status | status | TicketStatus; DB TicketStatus |  | NO | 'open'::"TicketStatus"; Prisma: TicketStatus    @default(OPEN) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| aiSummary | ai_summary | String?; DB text |  | YES | DB: none; Prisma: String?         @map("ai_summary") @db.Text | ??? aiSummary ??? HandoverTicket; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| assignedMerchantUserId | assigned_merchant_user_id | String?; DB uuid | handover_tickets_assigned_merchant_user_id_fkey | YES | DB: none; Prisma: ?        @db.Uuid @map("assigned_merchant_user_id") | ??????????? assignedMerchantUser; ?? FK ???????? | ?? CRUD references ???????? |
| assignedChattoAdminId | assigned_chatto_admin_id | String?; DB uuid | handover_tickets_assigned_chatto_admin_id_fkey | YES | DB: none; Prisma: ?         @db.Uuid @map("assigned_chatto_admin_id") | ??????????? assignedChattoAdmin; ?? FK ???????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime        @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: DateTime        @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| handover_tickets_assigned_chatto_admin_id_fkey | f | FOREIGN KEY (assigned_chatto_admin_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| handover_tickets_assigned_merchant_user_id_fkey | f | FOREIGN KEY (assigned_merchant_user_id) REFERENCES merchant_users(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| handover_tickets_conversation_id_fkey | f | FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| handover_tickets_customer_id_fkey | f | FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| handover_tickets_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| handover_tickets_pkey | p | PRIMARY KEY (id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| handover_tickets_assigned_chatto_admin_id_idx | CREATE INDEX handover_tickets_assigned_chatto_admin_id_idx ON public.handover_tickets USING btree (assigned_chatto_admin_id) |
| handover_tickets_assigned_merchant_user_id_idx | CREATE INDEX handover_tickets_assigned_merchant_user_id_idx ON public.handover_tickets USING btree (assigned_merchant_user_id) |
| handover_tickets_conversation_id_idx | CREATE INDEX handover_tickets_conversation_id_idx ON public.handover_tickets USING btree (conversation_id) |
| handover_tickets_customer_id_idx | CREATE INDEX handover_tickets_customer_id_idx ON public.handover_tickets USING btree (customer_id) |
| handover_tickets_merchant_id_idx | CREATE INDEX handover_tickets_merchant_id_idx ON public.handover_tickets USING btree (merchant_id) |
| handover_tickets_merchant_status_created_idx | CREATE INDEX handover_tickets_merchant_status_created_idx ON public.handover_tickets USING btree (merchant_id, status, created_at, id) |
| handover_tickets_pkey | CREATE UNIQUE INDEX handover_tickets_pkey ON public.handover_tickets USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant              Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
conversation          Conversation    @relation(fields: [conversationId], references: [id], onDelete: Cascade)
customer              Customer        @relation(fields: [customerId], references: [id], onDelete: Cascade)
assignedMerchantUser  MerchantUser?   @relation("HandoverTicketAssignedMerchantUser", fields: [assignedMerchantUserId], references: [id], onDelete: SetNull)
assignedChattoAdmin   User?           @relation("HandoverTicketAssignedChattoAdmin", fields: [assignedChattoAdminId], references: [id], onDelete: SetNull)
messages              HandoverMessage[]
assignments           HandoverAssignment[]
```

### CRUD references

| Operation | Source |
| --- | --- |
| create | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:150](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L150) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:78](../../apps/api/src/modules/conversations/conversation-management.service.ts#L78) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:132](../../apps/api/src/modules/conversations/conversation-management.service.ts#L132) |
| updateMany | [apps/api/src/modules/conversations/conversation-management.service.ts:139](../../apps/api/src/modules/conversations/conversation-management.service.ts#L139) |
| findMany | [apps/api/src/modules/conversations/conversation-management.service.ts:150](../../apps/api/src/modules/conversations/conversation-management.service.ts#L150) |
| updateMany | [apps/api/src/modules/conversations/conversation-management.service.ts:153](../../apps/api/src/modules/conversations/conversation-management.service.ts#L153) |
| count | [apps/api/src/modules/conversations/conversation-management.service.ts:184](../../apps/api/src/modules/conversations/conversation-management.service.ts#L184) |
| findMany | [apps/api/src/modules/conversations/conversation-management.service.ts:212](../../apps/api/src/modules/conversations/conversation-management.service.ts#L212) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:215](../../apps/api/src/modules/conversations/conversation-management.service.ts#L215) |
| findFirst | [apps/api/src/modules/conversations/conversation-management.service.ts:229](../../apps/api/src/modules/conversations/conversation-management.service.ts#L229) |
| update | [apps/api/src/modules/conversations/conversation-management.service.ts:234](../../apps/api/src/modules/conversations/conversation-management.service.ts#L234) |
| count | [apps/api/src/modules/conversations/conversation-management.service.ts:235](../../apps/api/src/modules/conversations/conversation-management.service.ts#L235) |
| updateMany | [apps/api/src/modules/store-information/staff-management.service.ts:359](../../apps/api/src/modules/store-information/staff-management.service.ts#L359) |

## HandoverMessage ? handover_messages

???????: ????????????????????? ticket ?????? inbox Message. Source: [apps/api/prisma/schema.prisma:780](../../apps/api/prisma/schema.prisma#L780). Runtime count: **0**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: NOT_VERIFIED ? ????? direct delegate call ?? scan ???; ??????? UNUSED.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | handover_messages_merchant_id_fkey, PK, handover_messages_sender_customer_id_fkey, handover_messages_sender_user_id_fkey, handover_messages_ticket_id_fkey | NO | DB: none; Prisma: String         @id @default(uuid()) @db.Uuid | ?????????? | ????? direct call; NOT_VERIFIED |
| merchantId | merchant_id | String; DB uuid | handover_messages_merchant_id_fkey | NO | DB: none; Prisma: String         @db.Uuid @map("merchant_id") | ????????????????????? | ????? direct call; NOT_VERIFIED |
| ticketId | ticket_id | String; DB uuid | handover_messages_ticket_id_fkey | NO | DB: none; Prisma: String         @db.Uuid @map("ticket_id") | ??????????? ticket; ?? FK ???????? | ????? direct call; NOT_VERIFIED |
| senderType | sender_type | SenderType; DB SenderType |  | NO | DB: none; Prisma: derType     @map("sender_type") | ??? senderType ??? HandoverMessage; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| senderUserId | sender_user_id | String?; DB uuid | handover_messages_sender_user_id_fkey | YES | DB: none; Prisma: ring?        @db.Uuid @map("sender_user_id") | ??????????? senderUser; ?? FK ???????? | ????? direct call; NOT_VERIFIED |
| senderCustomerId | sender_customer_id | String?; DB uuid | handover_messages_sender_customer_id_fkey | YES | DB: none; Prisma: ?        @db.Uuid @map("sender_customer_id") | ??????????? senderCustomer; ?? FK ???????? | ????? direct call; NOT_VERIFIED |
| message | message | String; DB text |  | NO | DB: none; Prisma: String         @db.Text | ??? message ??? HandoverMessage; ?????????????????????? Used By ??????????? NOT_VERIFIED | ????? direct call; NOT_VERIFIED |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime       @default(now()) @map("created_at") | ??????????????? | ????? direct call; NOT_VERIFIED |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| handover_messages_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| handover_messages_pkey | p | PRIMARY KEY (id) | true |
| handover_messages_sender_customer_id_fkey | f | FOREIGN KEY (sender_customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| handover_messages_sender_user_id_fkey | f | FOREIGN KEY (sender_user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| handover_messages_ticket_id_fkey | f | FOREIGN KEY (ticket_id) REFERENCES handover_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| handover_messages_merchant_id_idx | CREATE INDEX handover_messages_merchant_id_idx ON public.handover_messages USING btree (merchant_id) |
| handover_messages_pkey | CREATE UNIQUE INDEX handover_messages_pkey ON public.handover_messages USING btree (id) |
| handover_messages_sender_customer_id_idx | CREATE INDEX handover_messages_sender_customer_id_idx ON public.handover_messages USING btree (sender_customer_id) |
| handover_messages_sender_user_id_idx | CREATE INDEX handover_messages_sender_user_id_idx ON public.handover_messages USING btree (sender_user_id) |
| handover_messages_ticket_id_idx | CREATE INDEX handover_messages_ticket_id_idx ON public.handover_messages USING btree (ticket_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant         Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
ticket           HandoverTicket @relation(fields: [ticketId], references: [id], onDelete: Cascade)
senderUser       User?          @relation("HandoverMessageSenderUser", fields: [senderUserId], references: [id], onDelete: SetNull)
senderCustomer   Customer?      @relation("HandoverMessageSenderCustomer", fields: [senderCustomerId], references: [id], onDelete: SetNull)
```

### CRUD references

NOT_VERIFIED ? ???????? raw SQL/nested relation writes ???

## HandoverAssignment ? handover_assignments

???????: ?????????????? ticket. Source: [apps/api/prisma/schema.prisma:801](../../apps/api/prisma/schema.prisma#L801). Runtime count: **2**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | handover_assignments_assigned_agent_id_fkey, handover_assignments_assigned_by_id_fkey, handover_assignments_merchant_id_fkey, PK, handover_assignments_ticket_id_fkey | NO | DB: none; Prisma: String         @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | handover_assignments_merchant_id_fkey | NO | DB: none; Prisma: String         @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| ticketId | ticket_id | String; DB uuid | handover_assignments_ticket_id_fkey | NO | DB: none; Prisma: String         @db.Uuid @map("ticket_id") | ??????????? ticket; ?? FK ???????? | ?? CRUD references ???????? |
| assignedAgentId | assigned_agent_id | String?; DB uuid | handover_assignments_assigned_agent_id_fkey | YES | DB: none; Prisma: ?        @db.Uuid @map("assigned_agent_id") | ??????????? assignedAgent; ?? FK ???????? | ?? CRUD references ???????? |
| assignedById | assigned_by_id | String?; DB uuid | handover_assignments_assigned_by_id_fkey | YES | DB: none; Prisma: ing?        @db.Uuid @map("assigned_by_id") | ??????????? assignedBy; ?? FK ???????? | ?? CRUD references ???????? |
| assignedAt | assigned_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: teTime       @default(now()) @map("assigned_at") | ???? assignedAt ?????? lifecycle | ?? CRUD references ???????? |
| status | status | String; DB varchar(50) |  | NO | DB: none; Prisma: String         @db.VarChar(50) | ?????????????? contract ???????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| handover_assignments_assigned_agent_id_fkey | f | FOREIGN KEY (assigned_agent_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| handover_assignments_assigned_by_id_fkey | f | FOREIGN KEY (assigned_by_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL | true |
| handover_assignments_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| handover_assignments_pkey | p | PRIMARY KEY (id) | true |
| handover_assignments_ticket_id_fkey | f | FOREIGN KEY (ticket_id) REFERENCES handover_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| handover_assignments_assigned_agent_id_idx | CREATE INDEX handover_assignments_assigned_agent_id_idx ON public.handover_assignments USING btree (assigned_agent_id) |
| handover_assignments_assigned_by_id_idx | CREATE INDEX handover_assignments_assigned_by_id_idx ON public.handover_assignments USING btree (assigned_by_id) |
| handover_assignments_merchant_id_idx | CREATE INDEX handover_assignments_merchant_id_idx ON public.handover_assignments USING btree (merchant_id) |
| handover_assignments_pkey | CREATE UNIQUE INDEX handover_assignments_pkey ON public.handover_assignments USING btree (id) |
| handover_assignments_ticket_id_idx | CREATE INDEX handover_assignments_ticket_id_idx ON public.handover_assignments USING btree (ticket_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant        Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
ticket          HandoverTicket @relation(fields: [ticketId], references: [id], onDelete: Cascade)
assignedAgent   User?          @relation("HandoverAssignmentAssignedAgent", fields: [assignedAgentId], references: [id], onDelete: SetNull)
assignedBy      User?          @relation("HandoverAssignmentAssignedBy", fields: [assignedById], references: [id], onDelete: SetNull)
```

### CRUD references

| Operation | Source |
| --- | --- |
| create | [apps/api/src/modules/conversations/conversation-management.service.ts:141](../../apps/api/src/modules/conversations/conversation-management.service.ts#L141) |
| create | [apps/api/src/modules/conversations/conversation-management.service.ts:156](../../apps/api/src/modules/conversations/conversation-management.service.ts#L156) |
| create | [apps/api/src/modules/conversations/conversation-management.service.ts:216](../../apps/api/src/modules/conversations/conversation-management.service.ts#L216) |

## MerchantKnowledgeRevision ? merchant_knowledge_revisions

???????: ??? revision ?????? invalidation ??????????. Source: [apps/api/prisma/schema.prisma:821](../../apps/api/prisma/schema.prisma#L821). Runtime count: **1**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| merchantId | merchant_id | String; DB uuid | merchant_knowledge_revisions_merchant_id_fkey, PK | NO | DB: none; Prisma: g   @id @map("merchant_id") @db.Uuid | ????????????????????? | ?? CRUD references ???????? |
| revision | revision | BigInt; DB int8 |  | NO | 0; Prisma: Int   @default(0) | ??? revision ?????????????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: me @default(now()) @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| merchant_knowledge_revisions_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON UPDATE CASCADE ON DELETE CASCADE | true |
| merchant_knowledge_revisions_nonnegative | c | CHECK ((revision >= 0)) | true |
| merchant_knowledge_revisions_pkey | p | PRIMARY KEY (merchant_id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| merchant_knowledge_revisions_pkey | CREATE UNIQUE INDEX merchant_knowledge_revisions_pkey ON public.merchant_knowledge_revisions USING btree (merchant_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant   Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade, onUpdate: Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findUnique | [apps/api/src/modules/internal-ai/local-knowledge.service.ts:111](../../apps/api/src/modules/internal-ai/local-knowledge.service.ts#L111) |

## AiExecution ? ai_executions

???????: ???????? lifecycle ??????? AI ??????????. Source: [apps/api/prisma/schema.prisma:831](../../apps/api/prisma/schema.prisma#L831). Runtime count: **12**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | ai_executions_actor_session_fkey, ai_executions_actor_user_id_fkey, ai_executions_merchant_id_fkey, PK, ai_executions_tenant_channel_fkey, ai_executions_tenant_conversation_fkey, ai_executions_tenant_customer_fkey, ai_executions_tenant_inbound_fkey, ai_executions_tenant_membership_fkey | NO | DB: none; Prisma: String   @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | ai_executions_merchant_id_fkey, ai_executions_tenant_channel_fkey, ai_executions_tenant_conversation_fkey, ai_executions_tenant_customer_fkey, ai_executions_tenant_inbound_fkey, ai_executions_tenant_membership_fkey | NO | DB: none; Prisma: String   @map("merchant_id") @db.Uuid | ????????????????????? | ?? CRUD references ???????? |
| requestId | request_id | String; DB varchar(128) |  | NO | DB: none; Prisma: String   @map("request_id") @db.VarChar(128) | ??????????? request; ?? FK ???????? | ?? CRUD references ???????? |
| purpose | purpose | String; DB varchar(20) |  | NO | DB: none; Prisma: String   @db.VarChar(20) | ??? purpose ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| scopedOperation | scoped_operation | String?; DB varchar(64) |  | YES | DB: none; Prisma: String?  @map("scoped_operation") @db.VarChar(64) | ??? scopedOperation ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| requestDigest | request_digest | String; DB varchar(64) |  | NO | DB: none; Prisma: String   @map("request_digest") @db.VarChar(64) | ??? hash/digest ????????????? requestDigest | ?? CRUD references ???????? |
| capabilityHash | capability_hash | String; DB varchar(64) |  | NO | DB: none; Prisma: String   @unique @map("capability_hash") @db.VarChar(64) | ??? hash/digest ????????????? capabilityHash | ?? CRUD references ???????? |
| channelId | channel_id | String?; DB uuid | ai_executions_tenant_channel_fkey, ai_executions_tenant_conversation_fkey, ai_executions_tenant_customer_fkey | YES | DB: none; Prisma: String?  @map("channel_id") @db.Uuid | ?????????????????? | ?? CRUD references ???????? |
| customerId | customer_id | String?; DB uuid | ai_executions_tenant_conversation_fkey, ai_executions_tenant_customer_fkey | YES | DB: none; Prisma: String?  @map("customer_id") @db.Uuid | ?????????? | ?? CRUD references ???????? |
| conversationId | conversation_id | String?; DB uuid | ai_executions_tenant_conversation_fkey, ai_executions_tenant_inbound_fkey | YES | DB: none; Prisma: String?  @map("conversation_id") @db.Uuid | ????????????? | ?? CRUD references ???????? |
| inboundMessageId | inbound_message_id | String?; DB uuid | ai_executions_tenant_inbound_fkey | YES | DB: none; Prisma: String?  @map("inbound_message_id") @db.Uuid | ??????????? inboundMessage; ?? FK ???????? | ?? CRUD references ???????? |
| actorUserId | actor_user_id | String?; DB uuid | ai_executions_actor_session_fkey, ai_executions_actor_user_id_fkey, ai_executions_tenant_membership_fkey | YES | DB: none; Prisma: String?  @map("actor_user_id") @db.Uuid | ??????????? actorUser; ?? FK ???????? | ?? CRUD references ???????? |
| actorMembershipId | actor_membership_id | String?; DB uuid | ai_executions_tenant_membership_fkey | YES | DB: none; Prisma: tring?  @map("actor_membership_id") @db.Uuid | ??????????? actorMembership; ?? FK ???????? | ?? CRUD references ???????? |
| sessionAuthorityId | session_authority_id | String?; DB uuid | ai_executions_actor_session_fkey | YES | DB: none; Prisma: ring?  @map("session_authority_id") @db.Uuid | ??????????? sessionAuthority; ?? FK ???????? | ?? CRUD references ???????? |
| policyIdentity | policy_identity | String; DB varchar(64) |  | NO | DB: none; Prisma: String   @map("policy_identity") @db.VarChar(64) | ??? policyIdentity ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| policyRevision | policy_revision | BigInt; DB int8 |  | NO | DB: none; Prisma: BigInt   @map("policy_revision") | ??? policyRevision ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| allowedOperations | allowed_operations | Json; DB jsonb |  | NO | DB: none; Prisma: Json     @map("allowed_operations") | ??? allowedOperations ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| responseClass | response_class | String; DB varchar(30) |  | NO | DB: none; Prisma: String   @map("response_class") @db.VarChar(30) | ??? responseClass ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| activationEpoch | activation_epoch | DateTime?; DB timestamp |  | YES | DB: none; Prisma: ateTime? @map("activation_epoch") | ??? activationEpoch ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| credentialRevision | credential_revision | Int?; DB int4 |  | YES | DB: none; Prisma: Int?     @map("credential_revision") | ??? credentialRevision ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| workDeadline | work_deadline | DateTime; DB timestamptz |  | NO | DB: none; Prisma: DateTime @db.Timestamptz(3) @map("work_deadline") | ???? workDeadline ?????? lifecycle | ?? CRUD references ???????? |
| decisionDeadline | decision_deadline | DateTime; DB timestamptz |  | NO | DB: none; Prisma: ateTime @db.Timestamptz(3) @map("decision_deadline") | ???? decisionDeadline ?????? lifecycle | ?? CRUD references ???????? |
| deliveryDeadline | delivery_deadline | DateTime; DB timestamptz |  | NO | DB: none; Prisma: ateTime @db.Timestamptz(3) @map("delivery_deadline") | ???? deliveryDeadline ?????? lifecycle | ?? CRUD references ???????? |
| authorizationState | authorization_state | String; DB varchar(20) |  | NO | 'issued'::character varying; Prisma: tring   @default("issued") @map("authorization_state") @db.VarChar(20) | ??? authorizationState ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| decisionState | decision_state | String; DB varchar(20) |  | NO | DB: none; Prisma: String   @map("decision_state") @db.VarChar(20) | ??? decisionState ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| resourceState | resource_state | String; DB varchar(20) |  | NO | 'not_required'::character varying; Prisma: String   @default("not_required") @map("resource_state") @db.VarChar(20) | ??? resourceState ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| deliveryState | delivery_state | String; DB varchar(20) |  | NO | DB: none; Prisma: String   @map("delivery_state") @db.VarChar(20) | ??? deliveryState ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| rowVersion | row_version | BigInt; DB int8 |  | NO | 0; Prisma: BigInt   @default(0) @map("row_version") | ??? rowVersion ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| runtimeId | runtime_id | String; DB varchar(64) |  | NO | DB: none; Prisma: String   @map("runtime_id") @db.VarChar(64) | ??????????? runtime; ?? FK ???????? | ?? CRUD references ???????? |
| runtimeEpoch | runtime_epoch | String; DB uuid |  | NO | DB: none; Prisma: String   @map("runtime_epoch") @db.Uuid | ??? runtimeEpoch ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| workerId | worker_id | String?; DB varchar(64) |  | YES | DB: none; Prisma: String?  @map("worker_id") @db.VarChar(64) | ??????????? worker; ?? FK ???????? | ?? CRUD references ???????? |
| ownerFence | owner_fence | String?; DB uuid |  | YES | DB: none; Prisma: String?  @map("owner_fence") @db.Uuid | ??? ownerFence ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| ownerLeaseUntil | owner_lease_until | DateTime?; DB timestamptz |  | YES | DB: none; Prisma: ateTime? @db.Timestamptz(3) @map("owner_lease_until") | ???? ownerLeaseUntil ?????? lifecycle | ?? CRUD references ???????? |
| leaseObservedAt | lease_observed_at | DateTime?; DB timestamptz |  | YES | DB: none; Prisma: ateTime? @db.Timestamptz(3) @map("lease_observed_at") | ???? leaseObservedAt ?????? lifecycle | ?? CRUD references ???????? |
| evidenceLedger | evidence_ledger | Json; DB jsonb |  | NO | '[]'::jsonb; Prisma: Json     @default("[]") @map("evidence_ledger") | ??? evidenceLedger ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| ledgerSequence | ledger_sequence | BigInt; DB int8 |  | NO | 0; Prisma: BigInt   @default(0) @map("ledger_sequence") | ??? ledgerSequence ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| registeredOperations | registered_operations | Json; DB jsonb |  | NO | '[]'::jsonb; Prisma: son     @default("[]") @map("registered_operations") | ??? registeredOperations ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| terminalObservations | terminal_observations | Json; DB jsonb |  | NO | '[]'::jsonb; Prisma: son     @default("[]") @map("terminal_observations") | ??? terminalObservations ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| terminalProofs | terminal_proofs | Json; DB jsonb |  | NO | '[]'::jsonb; Prisma: Json     @default("[]") @map("terminal_proofs") | ??? terminalProofs ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| compactedLedger | compacted_ledger | Json; DB jsonb |  | NO | '{"digest": null, "terminal_count": 0, "through_sequence": 0}'::jsonb; Prisma: Json     @default("{\"through_sequence\":0,\"terminal_count\":0,\"digest\":null}") @map("compacted_ledger") | ??? compactedLedger ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| sharedBuildOwnership | shared_build_ownership | Json; DB jsonb |  | NO | '[]'::jsonb; Prisma: son     @default("[]") @map("shared_build_ownership") | ??? sharedBuildOwnership ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| terminalProofSummary | terminal_proof_summary | Json; DB jsonb |  | NO | '[]'::jsonb; Prisma: son     @default("[]") @map("terminal_proof_summary") | ??? terminalProofSummary ??? AiExecution; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| generationOutstanding | generation_outstanding | Int; DB int4 |  | NO | 0; Prisma: nt      @default(0) @map("generation_outstanding") | ???????? generation ??????????? | ?? CRUD references ???????? |
| embeddingOutstanding | embedding_outstanding | Int; DB int4 |  | NO | 0; Prisma: Int      @default(0) @map("embedding_outstanding") | ???????? embedding ??????????? | ?? CRUD references ???????? |
| sqlOutstanding | sql_outstanding | Int; DB int4 |  | NO | 0; Prisma: Int      @default(0) @map("sql_outstanding") | ???????? sql ??????????? | ?? CRUD references ???????? |
| callbackOutstanding | callback_outstanding | Int; DB int4 |  | NO | 0; Prisma: Int      @default(0) @map("callback_outstanding") | ???????? callback ??????????? | ?? CRUD references ???????? |
| cpuOutstanding | cpu_outstanding | Int; DB int4 |  | NO | 0; Prisma: Int      @default(0) @map("cpu_outstanding") | ???????? cpu ??????????? | ?? CRUD references ???????? |
| buildOutstanding | build_outstanding | Int; DB int4 |  | NO | 0; Prisma: Int      @default(0) @map("build_outstanding") | ???????? build ??????????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamptz |  | NO | CURRENT_TIMESTAMP; Prisma: DateTime @db.Timestamptz(3) @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamptz |  | NO | DB: none; Prisma: DateTime @db.Timestamptz(3) @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| ai_executions_actor_session_fkey | f | FOREIGN KEY (session_authority_id, actor_user_id) REFERENCES auth_sessions(id, user_id) | true |
| ai_executions_actor_user_id_fkey | f | FOREIGN KEY (actor_user_id) REFERENCES users(id) | true |
| ai_executions_counts_check | c | CHECK ((((generation_outstanding >= 0) AND (generation_outstanding <= 1)) AND ((embedding_outstanding >= 0) AND (embedding_outstanding <= 3)) AND ((generation_outstanding + embedding_outstanding) <= 3) AND ((sql_outstanding >= 0) AND (sql_outstanding <= 1)) AND ((callback_outstanding >= 0) AND (callback_outstanding <= 1)) AND ((cpu_outstanding >= 0) AND (cpu_outstanding <= 1)) AND ((build_outstanding >= 0) AND (build_outstanding <= 1)) AND (((resource_state)::text = ANY ((ARRAY['owned'::character varying, 'draining'::character varying])::text[])) OR ((((((generation_outstanding + embedding_outstanding) + sql_outstanding) + callback_outstanding) + cpu_outstanding) + build_outstanding) = 0)))) | true |
| ai_executions_deadlines_check | c | CHECK (((created_at <= work_deadline) AND (work_deadline <= decision_deadline) AND (decision_deadline <= delivery_deadline) AND (created_at >= '1970-01-01 00:00:00+00'::timestamp with time zone) AND (delivery_deadline <= to_timestamp(('8640000000000'::bigint)::double precision)))) | true |
| ai_executions_identity_check | c | CHECK ((((length(btrim((request_id)::text)) >= 1) AND (length(btrim((request_id)::text)) <= 128)) AND ((length(btrim((runtime_id)::text)) >= 1) AND (length(btrim((runtime_id)::text)) <= 64)) AND ((request_digest)::text ~ '^[0-9a-f]{64}$'::text) AND ((capability_hash)::text ~ '^[0-9a-f]{64}$'::text) AND ((policy_identity)::text ~ '^[0-9a-f]{64}$'::text) AND (policy_revision >= 0) AND ((row_version >= 0) AND (row_version <= '9007199254740991'::bigint)) AND ((ledger_sequence >= 0) AND (ledger_sequence <= '9007199254740991'::bigint)) AND (((worker_id IS NULL) AND (owner_fence IS NULL)) OR ((worker_id IS NOT NULL) AND (owner_fence IS NOT NULL) AND ((length(btrim((worker_id)::text)) >= 1) AND (length(btrim((worker_id)::text)) <= 64)))))) | true |
| ai_executions_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE | true |
| ai_executions_pkey | p | PRIMARY KEY (id) | true |
| ai_executions_scope_check | c | CHECK (((((purpose)::text = 'chat_line'::text) AND (channel_id IS NOT NULL) AND (customer_id IS NOT NULL) AND (conversation_id IS NOT NULL) AND (inbound_message_id IS NOT NULL) AND (actor_user_id IS NULL) AND (actor_membership_id IS NULL) AND (session_authority_id IS NULL) AND (scoped_operation IS NULL) AND (activation_epoch IS NOT NULL) AND (credential_revision >= 1) AND (credential_revision IS NOT NULL) AND ((response_class)::text = ANY ((ARRAY['merchant_qa'::character varying, 'general_knowledge'::character varying, 'deterministic'::character varying])::text[])) AND ((decision_state)::text <> 'not_applicable'::text) AND ((delivery_state)::text <> 'not_applicable'::text)) OR (((purpose)::text = ANY ((ARRAY['mcp_tool'::character varying, 'mcp_resource'::character varying])::text[])) AND (channel_id IS NULL) AND (customer_id IS NULL) AND (conversation_id IS NULL) AND (inbound_message_id IS NULL) AND (actor_user_id IS NOT NULL) AND (actor_membership_id IS NOT NULL) AND (session_authority_id IS NOT NULL) AND (activation_epoch IS NULL) AND (credential_revision IS NULL) AND (scoped_operation IS NOT NULL) AND ((response_class)::text = 'deterministic'::text) AND ((decision_state)::text = 'not_applicable'::text) AND ((delivery_state)::text = 'not_applicable'::text)) OR (((purpose)::text = 'ai_playground'::text) AND (channel_id IS NULL) AND (customer_id IS NULL) AND (conversation_id IS NULL) AND (inbound_message_id IS NULL) AND (actor_user_id IS NOT NULL) AND (actor_membership_id IS NOT NULL) AND (session_authority_id IS NOT NULL) AND (activation_epoch IS NULL) AND (credential_revision IS NULL) AND (scoped_operation IS NULL) AND ((response_class)::text = 'merchant_qa'::text) AND ((decision_state)::text <> 'not_applicable'::text) AND ((delivery_state)::text = 'not_applicable'::text) AND (allowed_operations <@ '["execution.checkpoint", "knowledge.version", "knowledge.snapshot", "knowledge.query"]'::jsonb)))) | true |
| ai_executions_states_check | c | CHECK ((((authorization_state)::text = ANY ((ARRAY['issued'::character varying, 'live'::character varying, 'revoked'::character varying, 'expired'::character varying, 'closed'::character varying])::text[])) AND ((decision_state)::text = ANY ((ARRAY['pending'::character varying, 'validating'::character varying, 'accepted'::character varying, 'rejected'::character varying, 'failed'::character varying, 'suppressed'::character varying, 'not_applicable'::character varying])::text[])) AND ((resource_state)::text = ANY ((ARRAY['not_required'::character varying, 'queued'::character varying, 'owned'::character varying, 'draining'::character varying, 'released'::character varying])::text[])) AND ((delivery_state)::text = ANY ((ARRAY['not_applicable'::character varying, 'unreserved'::character varying, 'reserved'::character varying, 'sending'::character varying, 'delivered'::character varying, 'rejected'::character varying, 'unknown'::character varying, 'suppressed'::character varying])::text[])) AND (((delivery_state)::text = ANY ((ARRAY['not_applicable'::character varying, 'unreserved'::character varying])::text[])) OR ((decision_state)::text = 'accepted'::text)) AND (((resource_state)::text <> ALL ((ARRAY['owned'::character varying, 'draining'::character varying])::text[])) OR (worker_id IS NOT NULL)))) | true |
| ai_executions_tenant_channel_fkey | f | FOREIGN KEY (merchant_id, channel_id) REFERENCES channels(merchant_id, id) | true |
| ai_executions_tenant_conversation_fkey | f | FOREIGN KEY (merchant_id, conversation_id, customer_id, channel_id) REFERENCES conversations(merchant_id, id, customer_id, channel_id) | true |
| ai_executions_tenant_customer_fkey | f | FOREIGN KEY (merchant_id, customer_id, channel_id) REFERENCES customers(merchant_id, id, channel_id) | true |
| ai_executions_tenant_inbound_fkey | f | FOREIGN KEY (merchant_id, inbound_message_id, conversation_id) REFERENCES messages(merchant_id, id, conversation_id) | true |
| ai_executions_tenant_membership_fkey | f | FOREIGN KEY (merchant_id, actor_membership_id, actor_user_id) REFERENCES merchant_users(merchant_id, id, user_id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| ai_executions_actor_membership_id_idx | CREATE INDEX ai_executions_actor_membership_id_idx ON public.ai_executions USING btree (actor_membership_id) |
| ai_executions_capability_hash_key | CREATE UNIQUE INDEX ai_executions_capability_hash_key ON public.ai_executions USING btree (capability_hash) |
| ai_executions_channel_id_idx | CREATE INDEX ai_executions_channel_id_idx ON public.ai_executions USING btree (channel_id) |
| ai_executions_conversation_id_idx | CREATE INDEX ai_executions_conversation_id_idx ON public.ai_executions USING btree (conversation_id) |
| ai_executions_customer_id_idx | CREATE INDEX ai_executions_customer_id_idx ON public.ai_executions USING btree (customer_id) |
| ai_executions_inbound_message_id_idx | CREATE INDEX ai_executions_inbound_message_id_idx ON public.ai_executions USING btree (inbound_message_id) |
| ai_executions_merchant_authorization_deadline_idx | CREATE INDEX ai_executions_merchant_authorization_deadline_idx ON public.ai_executions USING btree (merchant_id, authorization_state, work_deadline) |
| ai_executions_merchant_decision_deadline_idx | CREATE INDEX ai_executions_merchant_decision_deadline_idx ON public.ai_executions USING btree (merchant_id, decision_state, decision_deadline) |
| ai_executions_merchant_delivery_deadline_idx | CREATE INDEX ai_executions_merchant_delivery_deadline_idx ON public.ai_executions USING btree (merchant_id, delivery_state, delivery_deadline) |
| ai_executions_merchant_id_id_key | CREATE UNIQUE INDEX ai_executions_merchant_id_id_key ON public.ai_executions USING btree (merchant_id, id) |
| ai_executions_merchant_id_request_id_idx | CREATE INDEX ai_executions_merchant_id_request_id_idx ON public.ai_executions USING btree (merchant_id, request_id) |
| ai_executions_pkey | CREATE UNIQUE INDEX ai_executions_pkey ON public.ai_executions USING btree (id) |
| ai_executions_runtime_resource_epoch_idx | CREATE INDEX ai_executions_runtime_resource_epoch_idx ON public.ai_executions USING btree (runtime_id, resource_state, runtime_epoch) |
| ai_executions_session_authority_id_idx | CREATE INDEX ai_executions_session_authority_id_idx ON public.ai_executions USING btree (session_authority_id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant               Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade, onUpdate: NoAction)
channel                Channel? @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_channel_fkey")
customer               Customer? @relation(fields: [merchantId, customerId, channelId], references: [merchantId, id, channelId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_customer_fkey")
conversation           Conversation? @relation(fields: [merchantId, conversationId, customerId, channelId], references: [merchantId, id, customerId, channelId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_conversation_fkey")
inboundMessage         Message? @relation(fields: [merchantId, inboundMessageId, conversationId], references: [merchantId, id, conversationId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_inbound_fkey")
actor                  User? @relation(fields: [actorUserId], references: [id], onDelete: NoAction, onUpdate: NoAction)
membership             MerchantUser? @relation(fields: [merchantId, actorMembershipId, actorUserId], references: [merchantId, id, userId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_tenant_membership_fkey")
session                AuthSession? @relation(fields: [sessionAuthorityId, actorUserId], references: [id, userId], onDelete: NoAction, onUpdate: NoAction, map: "ai_executions_actor_session_fkey")
decision               AiActionLog?
pendingPlayground      AiPlaygroundSession? @relation("PendingPlaygroundExecution")
```

### CRUD references

| Operation | Source |
| --- | --- |
| create | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:89](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L89) |
| update | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:97](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L97) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:116](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L116) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:132](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L132) |
| update | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:139](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L139) |
| update | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:146](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L146) |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:161](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L161) |
| update | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:171](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L171) |
| updateMany | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:176](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L176) |
| create | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:419](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L419) |
| update | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:443](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L443) |
| updateMany | [apps/api/src/modules/ai-playground/ai-playground.service.ts:166](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L166) |
| findUnique | [apps/api/src/modules/ai-playground/ai-playground.service.ts:215](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L215) |
| count | [apps/api/src/modules/ai-playground/ai-playground.service.ts:226](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L226) |
| count | [apps/api/src/modules/ai-playground/ai-playground.service.ts:236](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L236) |
| findFirst | [apps/api/src/modules/ai-playground/ai-playground.service.ts:277](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L277) |
| update | [apps/api/src/modules/ai-playground/ai-playground.service.ts:295](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L295) |
| update | [apps/api/src/modules/ai-playground/ai-playground.service.ts:299](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L299) |
| updateMany | [apps/api/src/modules/conversations/conversation-management.service.ts:169](../../apps/api/src/modules/conversations/conversation-management.service.ts#L169) |
| updateMany | [apps/api/src/modules/conversations/conversation-management.service.ts:171](../../apps/api/src/modules/conversations/conversation-management.service.ts#L171) |

## StaffInvitation ? staff_invitations

???????: ?????? Staff ????? hash ?????????????. Source: [apps/api/prisma/schema.prisma:908](../../apps/api/prisma/schema.prisma#L908). Runtime count: **1**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | staff_invitations_accepted_by_id_fkey, staff_invitations_invited_by_id_fkey, staff_invitations_merchant_id_fkey, PK | NO | DB: none; Prisma: g @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | staff_invitations_merchant_id_fkey | NO | DB: none; Prisma: g @db.Uuid @map("merchant_id") | ????????????????????? | ?? CRUD references ???????? |
| email | email | String; DB varchar(255) |  | NO | DB: none; Prisma: g @db.VarChar(255) | ?????; ??????????????? | ?? CRUD references ???????? |
| tokenHash | token_hash | String; DB varchar(64) |  | NO | DB: none; Prisma: g @unique @db.VarChar(64) @map("token_hash") | ??? hash ??? token; ?????? token ???? | ?? CRUD references ???????? |
| status | status | String; DB varchar(20) |  | NO | 'PENDING'::character varying; Prisma: g @default("PENDING") @db.VarChar(20) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| invitedById | invited_by_id | String; DB uuid | staff_invitations_invited_by_id_fkey | NO | DB: none; Prisma: g @db.Uuid @map("invited_by_id") | ??????????? invitedBy; ?? FK ???????? | ?? CRUD references ???????? |
| acceptedById | accepted_by_id | String?; DB uuid | staff_invitations_accepted_by_id_fkey | YES | DB: none; Prisma: ? @db.Uuid @map("accepted_by_id") | ??????????? acceptedBy; ?? FK ???????? | ?? CRUD references ???????? |
| expiresAt | expires_at | DateTime; DB timestamp |  | NO | DB: none; Prisma: e @map("expires_at") | ??????????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: e @default(now()) @map("created_at") | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamp |  | NO | CURRENT_TIMESTAMP; Prisma: e @updatedAt @map("updated_at") | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| staff_invitations_accepted_by_id_fkey | f | FOREIGN KEY (accepted_by_id) REFERENCES users(id) | true |
| staff_invitations_invited_by_id_fkey | f | FOREIGN KEY (invited_by_id) REFERENCES users(id) | true |
| staff_invitations_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) | true |
| staff_invitations_pkey | p | PRIMARY KEY (id) | true |
| staff_invitations_status_check | c | CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying, 'REVOKED'::character varying, 'EXPIRED'::character varying])::text[]))) | true |
| staff_invitations_token_hash_key | u | UNIQUE (token_hash) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| staff_invitations_merchant_id_status_created_at_idx | CREATE INDEX staff_invitations_merchant_id_status_created_at_idx ON public.staff_invitations USING btree (merchant_id, status, created_at) |
| staff_invitations_pending_email | CREATE UNIQUE INDEX staff_invitations_pending_email ON public.staff_invitations USING btree (merchant_id, lower((email)::text)) WHERE ((status)::text = 'PENDING'::text) |
| staff_invitations_pkey | CREATE UNIQUE INDEX staff_invitations_pkey ON public.staff_invitations USING btree (id) |
| staff_invitations_token_hash_key | CREATE UNIQUE INDEX staff_invitations_token_hash_key ON public.staff_invitations USING btree (token_hash) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant Merchant @relation(fields:[merchantId], references:[id], onDelete:Cascade)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findMany | [apps/api/src/modules/store-information/staff-management.service.ts:93](../../apps/api/src/modules/store-information/staff-management.service.ts#L93) |
| updateMany | [apps/api/src/modules/store-information/staff-management.service.ts:144](../../apps/api/src/modules/store-information/staff-management.service.ts#L144) |
| count | [apps/api/src/modules/store-information/staff-management.service.ts:153](../../apps/api/src/modules/store-information/staff-management.service.ts#L153) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:182](../../apps/api/src/modules/store-information/staff-management.service.ts#L182) |
| create | [apps/api/src/modules/store-information/staff-management.service.ts:189](../../apps/api/src/modules/store-information/staff-management.service.ts#L189) |
| updateMany | [apps/api/src/modules/store-information/staff-management.service.ts:206](../../apps/api/src/modules/store-information/staff-management.service.ts#L206) |
| findFirst | [apps/api/src/modules/store-information/staff-management.service.ts:219](../../apps/api/src/modules/store-information/staff-management.service.ts#L219) |
| findUnique | [apps/api/src/modules/store-information/staff-management.service.ts:238](../../apps/api/src/modules/store-information/staff-management.service.ts#L238) |
| findUnique | [apps/api/src/modules/store-information/staff-management.service.ts:251](../../apps/api/src/modules/store-information/staff-management.service.ts#L251) |
| updateMany | [apps/api/src/modules/store-information/staff-management.service.ts:308](../../apps/api/src/modules/store-information/staff-management.service.ts#L308) |

## AiPlaygroundSession ? ai_playground_sessions

???????: transcript ????? ?????? Customer/Conversation/Message. Source: [apps/api/prisma/schema.prisma:925](../../apps/api/prisma/schema.prisma#L925). Runtime count: **4**; ????????: [31-Minimal-Record-Samples.md](31-Minimal-Record-Samples.md).

Tenant ownership: ?? merchant_id ??????; ???? composite FK ??? service filter ??????. ????? usage: PARTIALLY_VERIFIED ? ?? direct delegate calls.

| Field | DB Column | Data Type | PK/FK | Nullable | Default | Description | Used By |
| --- | --- | --- | --- | --- | --- | --- | --- |
| id | id | String; DB uuid | ai_playground_sessions_auth_session_id_user_id_fkey, ai_playground_sessions_merchant_id_fkey, ai_playground_sessions_merchant_id_membership_id_user_id_fkey, ai_playground_sessions_merchant_id_pending_execution_id_fkey, PK, ai_playground_sessions_user_id_fkey | NO | DB: none; Prisma: g @id @default(uuid()) @db.Uuid | ?????????? | ?? CRUD references ???????? |
| merchantId | merchant_id | String; DB uuid | ai_playground_sessions_merchant_id_fkey, ai_playground_sessions_merchant_id_membership_id_user_id_fkey, ai_playground_sessions_merchant_id_pending_execution_id_fkey | NO | DB: none; Prisma: g @map("merchant_id") @db.Uuid | ????????????????????? | ?? CRUD references ???????? |
| userId | user_id | String; DB uuid | ai_playground_sessions_auth_session_id_user_id_fkey, ai_playground_sessions_merchant_id_membership_id_user_id_fkey, ai_playground_sessions_user_id_fkey | NO | DB: none; Prisma: g @map("user_id") @db.Uuid | ??????????????? | ?? CRUD references ???????? |
| membershipId | membership_id | String; DB uuid | ai_playground_sessions_merchant_id_membership_id_user_id_fkey | NO | DB: none; Prisma: g @map("membership_id") @db.Uuid | ??????????? membership; ?? FK ???????? | ?? CRUD references ???????? |
| authSessionId | auth_session_id | String; DB uuid | ai_playground_sessions_auth_session_id_user_id_fkey | NO | DB: none; Prisma: g @map("auth_session_id") @db.Uuid | ??????????? authSession; ?? FK ???????? | ?? CRUD references ???????? |
| status | status | String; DB varchar(16) |  | NO | 'ACTIVE'::character varying; Prisma: g @default("ACTIVE") @db.VarChar(16) | ?????????????? contract ???????? | ?? CRUD references ???????? |
| history | history | Json; DB jsonb |  | NO | '[]'::jsonb; Prisma: n @default("[]") | ??? history ??? AiPlaygroundSession; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| pendingExecutionId | pending_execution_id | String?; DB uuid | ai_playground_sessions_merchant_id_pending_execution_id_fkey | YES | DB: none; Prisma: ? @unique @map("pending_execution_id") @db.Uuid | ??????????? pendingExecution; ?? FK ???????? | ?? CRUD references ???????? |
| pendingQuestion | pending_question | String?; DB varchar(2500) |  | YES | DB: none; Prisma: ? @map("pending_question") @db.VarChar(2500) | ??? pendingQuestion ??? AiPlaygroundSession; ?????????????????????? Used By ??????????? NOT_VERIFIED | ?? CRUD references ???????? |
| pendingRequestId | pending_request_id | String?; DB uuid |  | YES | DB: none; Prisma: ? @map("pending_request_id") @db.Uuid | ??????????? pendingRequest; ?? FK ???????? | ?? CRUD references ???????? |
| expiresAt | expires_at | DateTime; DB timestamptz |  | NO | DB: none; Prisma: e @map("expires_at") @db.Timestamptz(3) | ??????????? | ?? CRUD references ???????? |
| createdAt | created_at | DateTime; DB timestamptz |  | NO | CURRENT_TIMESTAMP; Prisma: e @default(now()) @map("created_at") @db.Timestamptz(3) | ??????????????? | ?? CRUD references ???????? |
| updatedAt | updated_at | DateTime; DB timestamptz |  | NO | CURRENT_TIMESTAMP; Prisma: e @updatedAt @map("updated_at") @db.Timestamptz(3) | ??????????????? | ?? CRUD references ???????? |

### Physical constraints (VERIFIED catalog)

| Name | Kind | Definition | Validated |
| --- | --- | --- | --- |
| ai_playground_sessions_auth_session_id_user_id_fkey | f | FOREIGN KEY (auth_session_id, user_id) REFERENCES auth_sessions(id, user_id) | true |
| ai_playground_sessions_check | c | CHECK ((((pending_execution_id IS NULL) AND (pending_question IS NULL) AND (pending_request_id IS NULL)) OR ((pending_execution_id IS NOT NULL) AND (pending_question IS NOT NULL) AND (pending_request_id IS NOT NULL)))) | true |
| ai_playground_sessions_history_check | c | CHECK (((jsonb_typeof(history) = 'array'::text) AND (jsonb_array_length(history) <= 40))) | true |
| ai_playground_sessions_merchant_id_fkey | f | FOREIGN KEY (merchant_id) REFERENCES merchants(id) | true |
| ai_playground_sessions_merchant_id_membership_id_user_id_fkey | f | FOREIGN KEY (merchant_id, membership_id, user_id) REFERENCES merchant_users(merchant_id, id, user_id) | true |
| ai_playground_sessions_merchant_id_pending_execution_id_fkey | f | FOREIGN KEY (merchant_id, pending_execution_id) REFERENCES ai_executions(merchant_id, id) | true |
| ai_playground_sessions_merchant_id_pending_execution_id_key | u | UNIQUE (merchant_id, pending_execution_id) | true |
| ai_playground_sessions_pending_execution_id_key | u | UNIQUE (pending_execution_id) | true |
| ai_playground_sessions_pkey | p | PRIMARY KEY (id) | true |
| ai_playground_sessions_status_check | c | CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'RESET'::character varying])::text[]))) | true |
| ai_playground_sessions_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES users(id) | true |

### Physical indexes

| Name | Definition |
| --- | --- |
| ai_playground_sessions_merchant_id_pending_execution_id_key | CREATE UNIQUE INDEX ai_playground_sessions_merchant_id_pending_execution_id_key ON public.ai_playground_sessions USING btree (merchant_id, pending_execution_id) |
| ai_playground_sessions_merchant_id_user_id_status_created_at_id | CREATE INDEX ai_playground_sessions_merchant_id_user_id_status_created_at_id ON public.ai_playground_sessions USING btree (merchant_id, user_id, status, created_at) |
| ai_playground_sessions_pending_execution_id_key | CREATE UNIQUE INDEX ai_playground_sessions_pending_execution_id_key ON public.ai_playground_sessions USING btree (pending_execution_id) |
| ai_playground_sessions_pkey | CREATE UNIQUE INDEX ai_playground_sessions_pkey ON public.ai_playground_sessions USING btree (id) |

### Prisma relation objects (?????? DB columns)

```prisma
merchant Merchant @relation(fields:[merchantId],references:[id],onDelete:NoAction,onUpdate:NoAction)
user User @relation(fields:[userId],references:[id],onDelete:NoAction,onUpdate:NoAction)
membership MerchantUser @relation(fields:[merchantId,membershipId,userId],references:[merchantId,id,userId],onDelete:NoAction,onUpdate:NoAction)
authSession AuthSession @relation(fields:[authSessionId,userId],references:[id,userId],onDelete:NoAction,onUpdate:NoAction)
pendingExecution AiExecution? @relation("PendingPlaygroundExecution",fields:[merchantId,pendingExecutionId],references:[merchantId,id],onDelete:NoAction,onUpdate:NoAction)
```

### CRUD references

| Operation | Source |
| --- | --- |
| findFirst | [apps/api/src/modules/ai-integration/local-ai-authority.service.ts:250](../../apps/api/src/modules/ai-integration/local-ai-authority.service.ts#L250) |
| findFirst | [apps/api/src/modules/ai-playground/ai-playground.service.ts:87](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L87) |
| count | [apps/api/src/modules/ai-playground/ai-playground.service.ts:117](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L117) |
| create | [apps/api/src/modules/ai-playground/ai-playground.service.ts:125](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L125) |
| update | [apps/api/src/modules/ai-playground/ai-playground.service.ts:152](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L152) |
| update | [apps/api/src/modules/ai-playground/ai-playground.service.ts:253](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L253) |
| update | [apps/api/src/modules/ai-playground/ai-playground.service.ts:320](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L320) |
| updateMany | [apps/api/src/modules/ai-playground/ai-playground.service.ts:339](../../apps/api/src/modules/ai-playground/ai-playground.service.ts#L339) |

## Enums (Prisma mapping)

### UserStatus

```prisma
ACTIVE    @map("active")
  INACTIVE  @map("inactive")
  SUSPENDED @map("suspended")
  DELETED   @map("deleted")
```

### MerchantStatus

```prisma
ACTIVE    @map("active")
  INACTIVE  @map("inactive")
  SUSPENDED @map("suspended")
  TRIAL     @map("trial")
```

### ChannelStatus

```prisma
CONFIGURED           @map("configured")
  CREDENTIALS_VERIFIED @map("credentials_verified")
  WEBHOOK_PENDING      @map("webhook_pending")
  ERROR                @map("error")
  CONNECTED     @map("connected")
  DISCONNECTED  @map("disconnected")
  INVALID_TOKEN @map("invalid_token")
  DISABLED      @map("disabled")
```

### ProductStatus

```prisma
DRAFT    @map("draft")
  ACTIVE   @map("active")
  INACTIVE @map("inactive")
  ARCHIVED @map("archived")
```

### DocumentStatus

```prisma
ACTIVE   @map("active")
  INACTIVE @map("inactive")
  ARCHIVED @map("archived")
  OUTDATED @map("outdated")
```

### ConversationStatus

```prisma
AI_ACTIVE          @map("ai_active")
  HANDOVER_REQUESTED @map("handover_requested")
  HUMAN_ACTIVE       @map("human_active")
  RESOLVED           @map("resolved")
  CLOSED             @map("closed")
```

### SenderType

```prisma
CUSTOMER    @map("customer")
  AI          @map("ai")
  HUMAN_AGENT @map("human_agent")
  SYSTEM      @map("system")
```

### MessageType

```prisma
TEXT          @map("text")
  IMAGE         @map("image")
  STICKER       @map("sticker")
  PRODUCT_CARD  @map("product_card")
  ORDER_SUMMARY @map("order_summary")
  PAYMENT_QR    @map("payment_qr")
  SYSTEM_EVENT  @map("system_event")
```

### TicketStatus

```prisma
OPEN        @map("open")
  ASSIGNED    @map("assigned")
  IN_PROGRESS @map("in_progress")
  RESOLVED    @map("resolved")
  CLOSED      @map("closed")
```

### TicketPriority

```prisma
LOW    @map("low")
  MEDIUM @map("medium")
  HIGH   @map("high")
  URGENT @map("urgent")
```

### AiActionStatus

```prisma
PROPOSED              @map("proposed")
  VALIDATED             @map("validated")
  REJECTED              @map("rejected")
  EXECUTED              @map("executed")
  HUMAN_REVIEW_REQUIRED @map("human_review_required")
  FAILED                @map("failed")
```

### GuardrailSeverity

```prisma
LOW      @map("low")
  MEDIUM   @map("medium")
  HIGH     @map("high")
  CRITICAL @map("critical")
```

### AiResponseLength

```prisma
SHORT    @map("short")
  MEDIUM   @map("medium")
  DETAILED @map("detailed")
```

### AiFallbackBehavior

```prisma
NOTIFY_AND_HANDOFF   @map("notify_and_handoff")
  HANDOFF_IMMEDIATELY  @map("handoff_immediately")
  GENERAL_KNOWLEDGE   @map("general_knowledge")
```
