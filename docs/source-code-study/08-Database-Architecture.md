# Database Architecture และ Lifecycle

มี **25 models ที่เกี่ยวข้อง** จาก Prisma schema ทั้งหมด **36 models**: แกน flow23 models สำหรับ authentication, merchant/onboarding/readiness/LINE verification และ initial Dashboard รวม MerchantKnowledgeRevision ที่เปลี่ยนผ่าน trigger เพิ่ม **AiExecution กับ AiPlaygroundSession อีก2 models** เพราะ AuthSessionService.create ใช้ relation filters อ่านว่ามี audit references หรือไม่ก่อนลบ expired session (`auth-session.service.ts:23–24`) ไม่ได้สร้าง inference/playground จาก Login การนับนี้ไม่รวมทุก model ที่มี relation array และไม่รวม HandoverAssignment/vector/catalog/LINE Login ที่ไม่ได้ query ใน initial flow

## Model responsibility, tenant และ sensitive fields

| Model / mapped table | หน้าที่และ ownership | Field ที่ต้องเข้าใจ / sensitive |
|---|---|---|
| User / users | identity กลางหนึ่งคนหลายร้าน | googleId unique, email optional unique, googleVerifiedEmail/googlePictureUrl; passwordHash sensitive (Google flow ไม่สร้าง password), globalRole/status |
| AuthSession / auth_sessions | many sessions ต่อ User; global authentication | tokenHash unique SHA256, expiresAt; ห้ามใช้ raw cookie เป็น DB tokenHash |
| AiExecution / ai_executions | tenant execution/audit; ใน flow นี้เกี่ยวเฉพาะ predicate รักษา session audit FK | capabilityHash/policyIdentity/evidenceLedger sensitive; sessionAuthorityId+actorUserId NoAction; ไม่สร้างงาน inference ขณะ Login |
| AiPlaygroundSession / ai_playground_sessions | tenant+user+membership+authSession context; ใน flow นี้ตรวจ reference ตอน cleanup | history/pendingQuestion sensitive; FK NoAction; ไม่สร้าง playground ตอน Dashboard init |
| GoogleOAuthAttempt / google_oauth_attempts | flow ชั่วคราวยังไม่ผูก User/tenant | stateHash PK/browserHash; verifier+nonce เป็น sensitive temporary proof; expiresAt |
| Merchant / merchants | tenant root | UUID PK, slug unique, status TRIAL default; business/timeZone/publicContacts; informationRevision; onboardingRequestId unique; aiPolicyRevision |
| Role / roles | role catalog กลาง | name/status ไม่ unique ตาม Prisma; service stable Owner ID ช่วย concurrent creation |
| Permission / permissions | permission key catalog | key unique; ไม่ถือ globalRole แทน feature permission |
| RolePermission / role_permissions | role-permission N:M | unique roleId+permissionId, both cascade |
| MerchantUser / merchant_users | User–Merchant N:M membership | unique merchantId+userId; role restrict delete; status/customPermissions; customPermissions มีใน schema แต่ helper ใช้ merchant staffPermissions/role fallback |
| Platform / platforms | provider catalog กลาง | code unique; SQL canonical lower(trim(line)) uniqueness เพิ่ม |
| Channel / channels | many channels ต่อ Merchant, one active LINE ตาม partial index | encrypted access token/secret sensitive; numeric external ID; internal UUID; proof/revision/profile/claim timestamps |
| LineWebhookEvent / line_webhook_events | tenant/channel event dedup | webhookEventId unique (service hashes scoped channel+provider event); rawPayload เป็น JSON แต่ ingestion เก็บ metadata ที่คัดแล้ว |
| Product / products | tenant products; readiness count เท่านั้นใน flow นี้ | name/category/status; default DRAFT; ไม่สร้างสินค้า/order ตอน activate |
| KnowledgeBaseDocument / knowledge_base_documents | tenant FAQ/store_profile | title/content sensitive store policy; status ACTIVE default; optional FAQ archive ไม่ใช่ hard delete |
| Customer / customers | customer identity ต่อ channel | unique channelId+externalUserId; PII email/phone/displayName/picture; profile refresh lease/failures |
| Conversation / conversations | tenant/customer/channel room; historical threads | controlRevision/assignedStaffId/mainConversationId/ownerType/status; assignedStaffId scalar ไม่มี relation FK ใน model นี้ |
| ConversationPreference / conversation_preferences | per tenant/room/member | composite PK merchantId+conversationId+merchantUserId; favorite/lastReadAt |
| ConversationNote / conversation_notes | internal notes tenant room/member | content<=4000; author restrict; UI ไม่ส่ง note ไป LINE |
| Message / messages | tenant room messages | content/metadata sensitive; receivedAt clock_timestamp for unread; senderId scalarไม่ใช่ enforced generic sender FK |
| AiSetting / ai_settings | 0..1 ต่อ Merchant ด้วย unique merchantId | botName/language/tone/rules/capability/fallback; aiEnabled false; activation actor SetNull |
| MerchantAiRule / merchant_ai_rules | many rules ต่อ AiSetting; tenant ผ่าน parent | text/order/enabled; delete settings cascades rules |
| AiActionLog / ai_action_logs | tenant audit | actor ใน inputJson ของ settings/activation logs; conversation/customer/prompt optional SetNull; execution relationมีอยู่แต่ไม่สร้าง inference ใน onboarding |
| HandoverTicket / handover_tickets | tenant issue ที่ Dashboard อ่าน | reason/summary/status/assignee; optional assigned member/admin SetNull; room/customer relationsเป็น single UUID จึง service ต้องตรวจ tenant joins |
| MerchantKnowledgeRevision / merchant_knowledge_revisions | 0..1 revision ต่อ Merchant | merchantId PK/FK cascade, BigInt nonnegative, trigger-driven revision |

## Type, defaults, cardinality, constraints และ cascade

อ่าน **field dictionary ที่คัดจาก schema จริงทุก field** ด้านท้าย: `String @db.Uuid` = PostgreSQL uuid, `String @db.VarChar(N)` = bounded text, `String @db.Text` = text, `Json` = JSON, `DateTime` = timestamp, `Decimal(p,s)` = fixed precision, `BigInt` = bigint, `?` = nullable, `[]` = relation collection `@map`/@@map เป็นชื่อ column/table จริง ไม่ใช่ชื่อ JSON response

UUID ส่วนใหญ่ Prisma @default(uuid()), createdAt now(), updatedAt @updatedAt; ข้อยกเว้น GoogleOAuthAttempt ใช้ stateHash PK, Preference composite PK, KnowledgeRevision ใช้ merchantId PK Session ไม่มี createdAt ใน model จึงห้ามสมมติว่ามี field นี้

Merchant→membership/channel/customer/conversation/message/settings/doc/product/log/ticket เป็น1:N (AiSetting constrained0..1); User→sessions/memberships เป็น1:N; MerchantUser เป็น associative table จึง User–Merchant เป็นN:M; Role→memberships และ Platform→channels เป็น1:N Cascade/Restrict/SetNull/NoAction ราย field อยู่ใน appendix ไม่ใช้คำว่า cascade ทุก relation เหมือนกัน

## SQL ที่ Prisma schema แสดงไม่ครบ

- `apps/api/prisma/migrations/20261003030000_tenant_composite_relations/migration.sql:6–31`: composite unique+FK merchant/channel/customer/conversation/product, NOT VALID ก่อนแล้ว VALIDATE ภายใน migration เดียวกัน ก่อน drop FK เก่า
- `20261003040000_line_active_constraints/migration.sql:23–44`: one active LINE/merchant, one claimed numeric OA, one claimed bot, numeric identity/proof checks และ canonical line platform unique
- proof check ใช้ **NOT VALID** (`31–40`) เพื่อคง legacy seeded row; row ใหม่/ที่ update ต้องถูกต้อง แต่ไม่ได้รับรอง legacy ทุก row จึง safeMetadata/runtime ยัง fail-closed กับ CONNECTED ที่ไม่มี proof
- `20261003040000_line_active_constraints/migration.sql:46–68`: trigger ห้ามย้าย merchant/platform/external identity ของ LINE channel และห้ามเปลี่ยน canonical platform code
- `20261128000100_local_knowledge_revision/migration.sql:21–86`: product/variant static fields หรือ documents เปลี่ยน→upsert/increment MerchantKnowledgeRevision; ไม่ bump จาก updatedAt-only และ price/stock-only
- `20261128000200_local_ai_execution_policy/migration.sql:133–180`: policy revision monotonic guard และ AiSetting/MerchantAiRule triggers increment Merchant.aiPolicyRevision รวม activation changes ไม่ใช่บรรทัด update revision ใน TypeScript อย่างเดียว
- directory prefix ของ migration bullets ที่ย่อคือ `apps/api/prisma/migrations/` การอ่าน migration เป็นหลักฐาน intended schema ไม่ใช่ยืนยัน deploy/live validation state รอบนี้

## Database lifecycle

| ช่วง | Create | Read | Update | Delete / archive |
|---|---|---|---|---|
| OAuth start | GoogleOAuthAttempt | config | — | expired attempts |
| OAuth callback | User ถ้าใหม่; AuthSession | attempt/User/email conflict; AiExecution/AiPlaygroundSession relation filters ก่อน cleanup | User verified profile; previous session expiry | consume attempt; expired sessions เฉพาะไม่มีสอง relation references |
| session/profile/logout | — | AuthSession/User | logout expiresAt | ไม่ hard-delete active audit-linked session |
| list/select merchant | — | MerchantUser/Role/Merchant/permissions | — | — |
| extra merchant create | Merchant/MerchantUser; Owner Role ถ้าไม่มี | Role | — | — |
| first store save | Merchant/MerchantUser; optional FAQ | memberships/requestId | initial informationRevision1 | — |
| store PATCH | store_profile document/log; optional FAQ | Owner/merchant/current revision | merchant fields/revision; doc; knowledge trigger | omitted active FAQ archives ถ้าส่ง faqs; undefined preserve |
| LINE configure | Channel ถ้าใหม่ | membership/platform/existing/revision/claim | encrypted fields; CONFIGURED/proof reset/revision | ไม่ delete channel |
| credential verify | — | encrypted channel + provider identity | WEBHOOK_PENDING or ERROR/proofs/claim/profile/revision | ไม่เก็บ ephemeral issued token |
| signed empty webhook | — | platform/channel/claim | CONNECTED/webhookVerifiedAt/revision | ไม่มี message/customer/event creation สำหรับ zero events |
| real customer event (extension) | dedup event/customer/room/message ตามที่ยังไม่มี | dedup/channel/control | last message/customer/control as applicable | ไม่ใช่การสร้าง fixture ในงานนี้ |
| context save | AiSetting/rules if new | ownership/settings/scoped rule IDs | settings/rules/order; policy trigger | removed rules hard delete when rules provided |
| readiness/status | — | store/channel/settings/product count/FAQ count/Owner | ไม่มี domain writes | — |
| activate/pause | AiActionLog ถ้าเปลี่ยนจริง | readiness/ownership/locks | AiSetting flag/epoch/actor + policy trigger | — |
| initial Dashboard | — | room/message/customer/tickets/preferences/notes/members | conditional Channel/Customer profile lease/cache จาก GET | ไม่ auto mark-read ใน Mini Chat initial path |
| disconnect | — | ownership/revision | clear secrets/proof/claim/profile, status, revision | เก็บ Channel row/history |

## ER Diagram จาก schema จริง

ภาพนี้เลือก relationships ที่เกี่ยว flow ไม่ใช่ทุก relation ใน schema โดยเฉพาะ HandoverTicket มี direct UUID FKs ส่วน service เพิ่ม tenant checks

```mermaid
erDiagram
  User ||--o{ AuthSession : sessions
  AuthSession o|--o{ AiExecution : audit_authority
  AuthSession ||--o{ AiPlaygroundSession : retained_session
  User ||--o{ MerchantUser : memberships
  Merchant ||--o{ MerchantUser : members
  Role ||--o{ MerchantUser : role
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : permission
  Merchant ||--o{ Channel : channels
  Platform ||--o{ Channel : provider
  Channel ||--o{ LineWebhookEvent : dedup
  Channel ||--o{ Customer : customers
  Merchant ||--o{ Product : products
  Merchant ||--o{ KnowledgeBaseDocument : knowledge
  Merchant ||--o| MerchantKnowledgeRevision : version
  Merchant ||--o| AiSetting : settings
  AiSetting ||--o{ MerchantAiRule : rules
  User o|--o{ AiSetting : activation_actor
  Customer ||--o{ Conversation : rooms
  Channel ||--o{ Conversation : tenant_channel
  Conversation o|--o{ Conversation : historical_threads
  Conversation ||--o{ Message : messages
  Conversation ||--o{ ConversationNote : notes
  MerchantUser ||--o{ ConversationNote : author
  Conversation ||--o{ ConversationPreference : preferences
  MerchantUser ||--o{ ConversationPreference : member
  Conversation ||--o{ HandoverTicket : issues
  Customer ||--o{ HandoverTicket : customer
  Merchant ||--o{ AiActionLog : audit
  User {
    uuid id PK
    string googleId UK
    string email UK
  }
  Merchant {
    uuid id PK
    string slug UK
    bigint aiPolicyRevision
  }
  Channel {
    uuid id PK
    uuid merchantId FK
    string externalChannelId
    string channelSecretEncrypted
    int credentialRevision
  }
  GoogleOAuthAttempt {
    string stateHash PK
    string browserHash
    string verifier
    string nonce
    datetime expiresAt
  }
```

GoogleOAuthAttempt ไม่มี User FK เพราะเกิดก่อนยืนยัน identity นี่เป็นเหตุผลที่แสดง entity แยกในภาพ

## Source traceability ของ schema/trigger

File: `apps/api/prisma/schema.prisma`  
Function: declarative Prisma models (ไม่มี runtime function ชื่อนี้)  
Lines: ranges ของแต่ละ model ใน appendix  
Responsibility: type/column/relation/index/default mapping  
Called by: Prisma generate/migrate และ PrismaClient query  
Calls: PostgreSQL constraints/defaults  
Input: persisted domain rows  
Output: typed client/schema contract  
Database impact: declaration; runtime CRUD มาจาก services ใน lifecycle table  
Next execution: transaction/SQL constraints/triggers

File: `apps/api/prisma/migrations/20261128000200_local_ai_execution_policy/migration.sql`  
Function: `chatto_bump_ai_policy_revision`  
Lines: 146–180  
Responsibility: bump policy revision ตาม settings/rules mutation  
Called by: AFTER triggers ของ ai_settings/merchant_ai_rules  
Calls: UPDATE merchants  
Input: OLD/NEW row และ TG_OP  
Output: trigger row; merchant revision increment  
Database impact: U Merchant ภายใน transaction เดียวกับ settings/activation  
Next execution: service อ่าน revision ใหม่แล้วตอบ client

## Field dictionary — exact Prisma declarations

คัดครบ 25 model definitions จาก source เป็นเอกสาร ไม่ใช่ DB dump ไม่มีข้อมูลผู้ใช้หรือ credentials จริง Relation arrays ที่อ้าง model นอกขอบเขตแสดงเพื่อรักษา schema ต้นฉบับ ไม่ได้เพิ่มใน count ส่วน AiExecution/AiPlaygroundSession ใช้เฉพาะ reference filters ก่อน cleanup session ใน flow นี้

### User (schema.prisma:106-130)

```prisma
model User {
  aiExecutions                  AiExecution[]
  id                            String               @id @default(uuid()) @db.Uuid
  name                          String               @db.VarChar(255)
  email                         String?              @unique @db.VarChar(255)
  passwordHash                  String?              @map("password_hash") @db.VarChar(255)
  googleVerifiedEmail           String?              @map("google_verified_email") @db.VarChar(255)
  googlePictureUrl              String?              @map("google_picture_url") @db.Text
  googleId                      String?              @unique @map("google_id") @db.VarChar(255)
  lineId                        String?              @unique @map("line_id") @db.VarChar(255)
  sessions                      AuthSession[]
  playgroundSessions            AiPlaygroundSession[]
  activatedAiSettings           AiSetting[]          @relation("AiActivationActor")
  globalRole                    String               @map("global_role") @db.VarChar(50)
  status                        UserStatus           @default(ACTIVE)
  merchantUsers                 MerchantUser[]
  handoverMessagesSent          HandoverMessage[]    @relation("HandoverMessageSenderUser")
  assignedChattoAdminTickets    HandoverTicket[]     @relation("HandoverTicketAssignedChattoAdmin")
  assignedAgentHandoverHistory  HandoverAssignment[] @relation("HandoverAssignmentAssignedAgent")
  assignedByHandoverHistory     HandoverAssignment[] @relation("HandoverAssignmentAssignedBy")
  createdAt                     DateTime             @default(now()) @map("created_at")
  updatedAt                     DateTime             @updatedAt @map("updated_at")

  @@map("users")
}
```

### AuthSession (schema.prisma:132-145)

```prisma
model AuthSession {
  aiExecutions AiExecution[]
  playgroundSessions AiPlaygroundSession[]
  id        String   @id @default(uuid()) @db.Uuid
  tokenHash String   @unique @map("token_hash") @db.VarChar(64)
  userId    String   @map("user_id") @db.Uuid
  expiresAt DateTime @map("expires_at")
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
  @@map("auth_sessions")
  @@unique([id, userId])
}
```

### GoogleOAuthAttempt (schema.prisma:147-156)

```prisma
model GoogleOAuthAttempt {
  stateHash   String   @id @map("state_hash") @db.VarChar(64)
  browserHash String   @map("browser_hash") @db.VarChar(64)
  verifier    String   @db.VarChar(128)
  nonce       String   @db.VarChar(128)
  expiresAt   DateTime @map("expires_at")

  @@index([expiresAt])
  @@map("google_oauth_attempts")
}
```

### Merchant (schema.prisma:169-215)

```prisma
model Merchant {
  aiPolicyRevision       BigInt                  @default(0) @map("ai_policy_revision")
  knowledgeRevision      MerchantKnowledgeRevision?
  aiExecutions           AiExecution[]
  id                     String                  @id @default(uuid()) @db.Uuid
  shopName               String                  @map("shop_name") @db.VarChar(255)
  slug                   String                  @unique @db.VarChar(255)
  businessCategory       String?                 @map("business_category") @db.VarChar(255)
  businessSchedule       Json?                   @map("business_schedule")
  timeZone               String                  @default("Asia/Bangkok") @map("time_zone") @db.VarChar(80)
  publicContacts         Json?                   @map("public_contacts")
  staffPermissions       Json?                   @map("staff_permissions")
  staffPermissionRevision Int                    @default(0) @map("staff_permission_revision")
  staffInvitations       StaffInvitation[]
  operatingHours         String?                 @map("operating_hours") @db.VarChar(255)
  description            String?                 @db.Text
  phone                  String?                 @db.VarChar(50)
  email                  String?                 @db.VarChar(255)
  address                String?                 @db.Text
  informationRevision    Int                     @default(0) @map("information_revision")
  onboardingRequestId    String?                 @unique @map("onboarding_request_id") @db.Uuid
  status                 MerchantStatus          @default(TRIAL)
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
  createdAt              DateTime                @default(now()) @map("created_at")
  updatedAt              DateTime                @updatedAt @map("updated_at")

  @@map("merchants")
}
```

### Role (schema.prisma:246-257)

```prisma
model Role {
  id              String           @id @default(uuid()) @db.Uuid
  name            String           @db.VarChar(100)
  description     String?          @db.Text
  status          String           @db.VarChar(50)
  merchantUsers   MerchantUser[]
  rolePermissions RolePermission[]
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")

  @@map("roles")
}
```

### Permission (schema.prisma:259-268)

```prisma
model Permission {
  id              String           @id @default(uuid()) @db.Uuid
  key             String           @unique @db.VarChar(150)
  description     String?          @db.Text
  rolePermissions RolePermission[]
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")

  @@map("permissions")
}
```

### RolePermission (schema.prisma:270-281)

```prisma
model RolePermission {
  id           String     @id @default(uuid()) @db.Uuid
  roleId       String     @db.Uuid @map("role_id")
  permissionId String     @db.Uuid @map("permission_id")
  role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@unique([roleId, permissionId])
  @@index([roleId])
  @@index([permissionId])
  @@map("role_permissions")
}
```

### MerchantUser (schema.prisma:283-308)

```prisma
model MerchantUser {
  aiExecutions    AiExecution[]
  playgroundSessions AiPlaygroundSession[]
  id              String          @id @default(uuid()) @db.Uuid
  merchantId      String          @db.Uuid @map("merchant_id")
  userId          String          @db.Uuid @map("user_id")
  roleId          String          @db.Uuid @map("role_id")
  customPermissions Json?         @map("custom_permissions")
  status          UserStatus      @default(ACTIVE)
  merchant        Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  role            Role            @relation(fields: [roleId], references: [id], onDelete: Restrict)
  assignedTickets HandoverTicket[] @relation("HandoverTicketAssignedMerchantUser")
  conversationPreferences ConversationPreference[]
  conversationNotes ConversationNote[]
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  @@unique([merchantId, userId])
  @@index([merchantId])
  @@index([userId])
  @@index([roleId])
  @@map("merchant_users")
  @@unique([merchantId, id, userId])
  @@unique([merchantId, id])
}
```

### Platform (schema.prisma:310-320)

```prisma
model Platform {
  id        String    @id @default(uuid()) @db.Uuid
  code      String    @unique @db.VarChar(50)
  name      String    @db.VarChar(100)
  status    String    @db.VarChar(50)
  channels  Channel[]
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")

  @@map("platforms")
}
```

### Channel (schema.prisma:322-358)

```prisma
model Channel {
  aiExecutions          AiExecution[]
  id                    String        @id @default(uuid()) @db.Uuid
  merchantId            String        @db.Uuid @map("merchant_id")
  platformId            String        @db.Uuid @map("platform_id")
  channelName           String        @map("channel_name") @db.VarChar(255)
  externalChannelId     String?       @map("external_channel_id") @db.VarChar(255)
  accessTokenEncrypted  String?       @map("access_token_encrypted") @db.Text
  refreshTokenEncrypted String?       @map("refresh_token_encrypted") @db.Text
  channelSecretEncrypted String?      @map("channel_secret_encrypted") @db.Text
  webhookUrl            String?       @map("webhook_url") @db.Text
  isConnected           Boolean       @default(false) @map("is_connected")
  credentialRevision    Int           @default(0) @map("credential_revision")
  credentialsVerifiedAt DateTime?     @map("credentials_verified_at")
  webhookVerifiedAt     DateTime?     @map("webhook_verified_at")
  lineBotUserId         String?       @map("line_bot_user_id") @db.VarChar(33)
  lineClaimedAt         DateTime?     @map("line_claimed_at")
  lineBasicId           String?       @map("line_basic_id") @db.VarChar(255)
  lineProfilePictureUrl String?       @map("line_profile_picture_url") @db.Text
  lineProfileUpdatedAt  DateTime?     @map("line_profile_updated_at")
  lineProfileRefreshAfter DateTime?   @map("line_profile_refresh_after")
  status                ChannelStatus @default(DISCONNECTED)
  merchant              Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  platform              Platform      @relation(fields: [platformId], references: [id], onDelete: Restrict)
  lineWebhookEvents     LineWebhookEvent[]
  customers             Customer[]
  conversations         Conversation[]
  createdAt             DateTime      @default(now()) @map("created_at")
  updatedAt             DateTime      @updatedAt @map("updated_at")

  @@unique([merchantId, platformId, externalChannelId])
  @@unique([merchantId, id])
  @@index([merchantId])
  @@index([platformId])
  @@index([externalChannelId])
  @@map("channels")
}
```

### LineWebhookEvent (schema.prisma:360-376)

```prisma
model LineWebhookEvent {
  id             String    @id @default(uuid()) @db.Uuid
  merchantId     String    @db.Uuid @map("merchant_id")
  channelId      String    @db.Uuid @map("channel_id")
  webhookEventId String    @unique @map("webhook_event_id") @db.VarChar(255)
  eventType      String    @map("event_type") @db.VarChar(100)
  rawPayload     Json      @map("raw_payload")
  isDuplicate    Boolean   @default(false) @map("is_duplicate")
  processedAt    DateTime? @map("processed_at")
  merchant       Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  channel        Channel   @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "line_webhook_events_tenant_channel_fkey")
  createdAt      DateTime  @default(now()) @map("created_at")

  @@index([merchantId])
  @@index([channelId])
  @@map("line_webhook_events")
}
```

### Product (schema.prisma:378-395)

```prisma
model Product {
  id          String        @id @default(uuid()) @db.Uuid
  merchantId  String        @db.Uuid @map("merchant_id")
  name        String        @db.VarChar(255)
  description String?       @db.Text
  category    String?       @db.VarChar(255)
  brand       String?       @db.VarChar(255)
  status      ProductStatus @default(DRAFT)
  merchant    Merchant      @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  variants    ProductVariant[]
  images      ProductImage[]
  createdAt   DateTime      @default(now()) @map("created_at")
  updatedAt   DateTime      @updatedAt @map("updated_at")

  @@index([merchantId])
  @@unique([merchantId, id])
  @@map("products")
}
```

### KnowledgeBaseDocument (schema.prisma:437-450)

```prisma
model KnowledgeBaseDocument {
  id         String         @id @default(uuid()) @db.Uuid
  merchantId String         @db.Uuid @map("merchant_id")
  type       String         @db.VarChar(100)
  title      String         @db.VarChar(255)
  content    String         @db.Text
  status     DocumentStatus @default(ACTIVE)
  merchant   Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  createdAt  DateTime       @default(now()) @map("created_at")
  updatedAt  DateTime       @updatedAt @map("updated_at")

  @@index([merchantId])
  @@map("knowledge_base_documents")
}
```

### Customer (schema.prisma:472-506)

```prisma
model Customer {
  aiExecutions       AiExecution[]
  id                 String            @id @default(uuid()) @db.Uuid
  merchantId         String            @db.Uuid @map("merchant_id")
  channelId          String            @db.Uuid @map("channel_id")
  externalUserId     String            @map("external_user_id") @db.VarChar(255)
  displayName        String?           @map("display_name") @db.VarChar(255)
  phone              String?           @db.VarChar(50)
  email              String?           @db.VarChar(255)
  profilePictureUrl  String?           @map("profile_picture_url") @db.Text
  profileUpdatedAt   DateTime?         @map("profile_updated_at")
  profileRefreshAfter DateTime?        @map("profile_refresh_after")
  profileRefreshFailures Int           @default(0) @map("profile_refresh_failures")
  isBlocked          Boolean           @default(false) @map("is_blocked")
  blockedReason      String?           @map("blocked_reason") @db.Text
  merchant           Merchant          @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  channel            Channel           @relation(fields: [merchantId, channelId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "customers_tenant_channel_fkey")
  conversations      Conversation[]
  aiActionLogs       AiActionLog[]
  guardrailEvents    GuardrailEvent[]
  customerMemories   CustomerMemory[]
  handoverTickets    HandoverTicket[]
  handoverMessagesSent HandoverMessage[] @relation("HandoverMessageSenderCustomer")
  createdAt          DateTime          @default(now()) @map("created_at")
  updatedAt          DateTime          @updatedAt @map("updated_at")

  @@unique([channelId, externalUserId])
  @@unique([merchantId, id])
  @@index([merchantId])
  @@index([channelId])
  @@index([externalUserId])
  @@index([email])
  @@map("customers")
  @@unique([merchantId, id, channelId])
}
```

### Conversation (schema.prisma:508-545)

```prisma
model Conversation {
  aiExecutions    AiExecution[]
  id              String             @id @default(uuid()) @db.Uuid
  merchantId      String             @db.Uuid @map("merchant_id")
  customerId      String             @db.Uuid @map("customer_id")
  channelId       String             @db.Uuid @map("channel_id")
  status          ConversationStatus @default(AI_ACTIVE)
  ownerType       String?            @map("owner_type") @db.VarChar(50)
  controlRevision Int               @default(0) @map("control_revision")
  assignedStaffId String?            @db.Uuid @map("assigned_staff_id")
  lastMessageAt   DateTime?          @map("last_message_at")
  // Historical threads retain their message/execution identities and join this inbox room.
  mainConversationId String?        @db.Uuid @map("main_conversation_id")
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
  createdAt       DateTime           @default(now()) @map("created_at")
  updatedAt       DateTime           @updatedAt @map("updated_at")

  @@index([merchantId])
  @@index([customerId])
  @@index([channelId])
  @@index([assignedStaffId])
  @@index([merchantId, mainConversationId])
  @@index([merchantId, lastMessageAt, id])
  @@map("conversations")
  @@unique([merchantId, id, customerId, channelId])
  @@unique([merchantId, id])
}
```

### ConversationPreference (schema.prisma:547-557)

```prisma
model ConversationPreference {
  merchantId String @map("merchant_id") @db.Uuid
  conversationId String @map("conversation_id") @db.Uuid
  merchantUserId String @map("merchant_user_id") @db.Uuid
  favorite Boolean @default(false)
  lastReadAt DateTime? @map("last_read_at")
  conversation Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade)
  member MerchantUser @relation(fields: [merchantId, merchantUserId], references: [merchantId, id], onDelete: Cascade)
  @@id([merchantId, conversationId, merchantUserId])
  @@map("conversation_preferences")
}
```

### ConversationNote (schema.prisma:559-570)

```prisma
model ConversationNote {
  id String @id @default(uuid()) @db.Uuid
  merchantId String @map("merchant_id") @db.Uuid
  conversationId String @map("conversation_id") @db.Uuid
  merchantUserId String @map("merchant_user_id") @db.Uuid
  content String @db.VarChar(4000)
  createdAt DateTime @default(now()) @map("created_at")
  conversation Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade)
  author MerchantUser @relation(fields: [merchantId, merchantUserId], references: [merchantId, id], onDelete: Restrict)
  @@index([merchantId, conversationId, createdAt])
  @@map("conversation_notes")
}
```

### Message (schema.prisma:572-595)

```prisma
model Message {
  aiExecutions      AiExecution[]
  id                String       @id @default(uuid()) @db.Uuid
  merchantId        String       @db.Uuid @map("merchant_id")
  conversationId    String       @db.Uuid @map("conversation_id")
  senderType        SenderType   @map("sender_type")
  senderId          String?      @db.Uuid @map("sender_id")
  messageType       MessageType  @map("message_type")
  content           String       @db.Text
  receivedAt        DateTime     @default(dbgenerated("clock_timestamp()")) @map("received_at")
  metadata          Json?
  externalMessageId String?      @map("external_message_id") @db.VarChar(255)
  merchant          Merchant     @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  conversation      Conversation @relation(fields: [merchantId, conversationId], references: [merchantId, id], onDelete: Cascade, onUpdate: Cascade, map: "messages_tenant_conversation_fkey")
  createdAt         DateTime     @default(now()) @map("created_at")

  @@index([merchantId])
  @@index([conversationId])
  @@index([externalMessageId])
  @@index([senderId])
  @@index([merchantId, conversationId, createdAt, id])
  @@map("messages")
  @@unique([merchantId, id, conversationId])
}
```

### AiSetting (schema.prisma:609-646)

```prisma
model AiSetting {
  id                     String    @id @default(uuid()) @db.Uuid
  merchantId             String    @db.Uuid @map("merchant_id")
  botName                String    @map("bot_name") @db.VarChar(100)
  language               String    @db.VarChar(20)
  tone                   String?   @db.VarChar(100)
  formality              String?   @db.VarChar(100)
  handoverThreshold      Decimal?  @map("handover_threshold") @db.Decimal(5, 4)
  maxRecommendedProducts Int?      @map("max_recommended_products")
  memoryEnabled          Boolean?  @map("memory_enabled")
  allowedTopics          Json?     @map("allowed_topics")
  forbiddenActions       Json?     @map("forbidden_actions")
  storeRules             Json?     @map("store_rules")
  pronoun                String?   @db.VarChar(80)
  useEmoji               Boolean   @default(true) @map("use_emoji")
  responseLength         AiResponseLength @default(MEDIUM) @map("response_length")
  recommendProducts      Boolean   @default(true) @map("recommend_products")
  checkStock             Boolean   @default(true) @map("check_stock")
  compareProducts        Boolean   @default(true) @map("compare_products")
  answerFaq              Boolean   @default(true) @map("answer_faq")
  showPrices             Boolean   @default(true) @map("show_prices")
  showPromotions         Boolean   @default(true) @map("show_promotions")
  recommendRelatedProducts Boolean @default(true) @map("recommend_related_products")
  fallbackBehavior       AiFallbackBehavior @default(NOTIFY_AND_HANDOFF) @map("fallback_behavior")
  rulesConfigured        Boolean   @default(false) @map("rules_configured")
  aiEnabled              Boolean   @default(false) @map("ai_enabled")
  aiActivatedAt          DateTime? @map("ai_activated_at")
  aiActivatedByUserId    String?   @db.Uuid @map("ai_activated_by_user_id")
  activationActor        User?     @relation("AiActivationActor", fields: [aiActivatedByUserId], references: [id], onDelete: SetNull, map: "ai_settings_activation_actor_fkey")
  rules                  MerchantAiRule[]
  merchant               Merchant  @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  createdAt              DateTime  @default(now()) @map("created_at")
  updatedAt              DateTime  @updatedAt @map("updated_at")

  @@unique([merchantId])
  @@index([merchantId])
  @@map("ai_settings")
}
```

### MerchantAiRule (schema.prisma:648-660)

```prisma
model MerchantAiRule {
  id           String    @id @default(uuid()) @db.Uuid
  aiSettingsId String    @map("ai_settings_id") @db.Uuid
  text         String    @db.VarChar(500)
  sortOrder    Int       @map("sort_order")
  isEnabled    Boolean   @default(true) @map("is_enabled")
  aiSettings   AiSetting @relation(fields: [aiSettingsId], references: [id], onDelete: Cascade)
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  @@index([aiSettingsId, sortOrder])
  @@map("merchant_ai_rules")
}
```

### AiActionLog (schema.prisma:676-704)

```prisma
model AiActionLog {
  logicalDecisionKey String?       @unique @map("logical_decision_key") @db.VarChar(255)
  executionId      String?         @unique @map("execution_id") @db.Uuid
  execution        AiExecution?   @relation(fields: [merchantId, executionId], references: [merchantId, id], onDelete: NoAction, onUpdate: NoAction, map: "ai_action_logs_tenant_execution_fkey")
  id               String         @id @default(uuid()) @db.Uuid
  merchantId       String         @db.Uuid @map("merchant_id")
  conversationId   String?        @db.Uuid @map("conversation_id")
  customerId       String?        @db.Uuid @map("customer_id")
  actionType       String         @map("action_type") @db.VarChar(100)
  status           AiActionStatus @default(PROPOSED)
  confidence       Decimal?       @db.Decimal(5, 4)
  inputJson        Json?          @map("input_json")
  outputJson       Json?          @map("output_json")
  validationResult Json?          @map("validation_result")
  reason           String?        @db.Text
  promptVersionId  String?        @db.Uuid @map("prompt_version_id")
  merchant         Merchant       @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  conversation     Conversation?  @relation(fields: [conversationId], references: [id], onDelete: SetNull)
  customer         Customer?      @relation(fields: [customerId], references: [id], onDelete: SetNull)
  promptVersion    PromptVersion? @relation(fields: [promptVersionId], references: [id], onDelete: SetNull)
  createdAt        DateTime       @default(now()) @map("created_at")

  @@index([merchantId])
  @@index([conversationId])
  @@index([customerId])
  @@index([promptVersionId])
  @@map("ai_action_logs")
  @@unique([merchantId, executionId])
}
```

### HandoverTicket (schema.prisma:751-778)

```prisma
model HandoverTicket {
  id                    String          @id @default(uuid()) @db.Uuid
  merchantId            String          @db.Uuid @map("merchant_id")
  conversationId        String          @db.Uuid @map("conversation_id")
  customerId            String          @db.Uuid @map("customer_id")
  reason                String          @db.VarChar(100)
  priority              TicketPriority  @default(MEDIUM)
  status                TicketStatus    @default(OPEN)
  aiSummary             String?         @map("ai_summary") @db.Text
  assignedMerchantUserId String?        @db.Uuid @map("assigned_merchant_user_id")
  assignedChattoAdminId String?         @db.Uuid @map("assigned_chatto_admin_id")
  merchant              Merchant        @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  conversation          Conversation    @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  customer              Customer        @relation(fields: [customerId], references: [id], onDelete: Cascade)
  assignedMerchantUser  MerchantUser?   @relation("HandoverTicketAssignedMerchantUser", fields: [assignedMerchantUserId], references: [id], onDelete: SetNull)
  assignedChattoAdmin   User?           @relation("HandoverTicketAssignedChattoAdmin", fields: [assignedChattoAdminId], references: [id], onDelete: SetNull)
  messages              HandoverMessage[]
  assignments           HandoverAssignment[]
  createdAt             DateTime        @default(now()) @map("created_at")
  updatedAt             DateTime        @updatedAt @map("updated_at")

  @@index([merchantId])
  @@index([conversationId])
  @@index([customerId])
  @@index([assignedMerchantUserId])
  @@index([assignedChattoAdminId])
  @@map("handover_tickets")
}
```

### MerchantKnowledgeRevision (schema.prisma:821-828)

```prisma
model MerchantKnowledgeRevision {
  merchantId String   @id @map("merchant_id") @db.Uuid
  revision   BigInt   @default(0)
  updatedAt  DateTime @default(now()) @map("updated_at")
  merchant   Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade, onUpdate: Cascade)

  @@map("merchant_knowledge_revisions")
}
```

### AiExecution (schema.prisma:831-906)

```prisma
model AiExecution {
  id                     String   @id @default(uuid()) @db.Uuid
  merchantId             String   @map("merchant_id") @db.Uuid
  requestId              String   @map("request_id") @db.VarChar(128)
  purpose                String   @db.VarChar(20)
  scopedOperation        String?  @map("scoped_operation") @db.VarChar(64)
  requestDigest          String   @map("request_digest") @db.VarChar(64)
  capabilityHash         String   @unique @map("capability_hash") @db.VarChar(64)
  channelId              String?  @map("channel_id") @db.Uuid
  customerId             String?  @map("customer_id") @db.Uuid
  conversationId         String?  @map("conversation_id") @db.Uuid
  inboundMessageId       String?  @map("inbound_message_id") @db.Uuid
  actorUserId            String?  @map("actor_user_id") @db.Uuid
  actorMembershipId      String?  @map("actor_membership_id") @db.Uuid
  sessionAuthorityId     String?  @map("session_authority_id") @db.Uuid
  policyIdentity         String   @map("policy_identity") @db.VarChar(64)
  policyRevision         BigInt   @map("policy_revision")
  allowedOperations      Json     @map("allowed_operations")
  responseClass          String   @map("response_class") @db.VarChar(30)
  activationEpoch        DateTime? @map("activation_epoch")
  credentialRevision     Int?     @map("credential_revision")
  workDeadline           DateTime @db.Timestamptz(3) @map("work_deadline")
  decisionDeadline       DateTime @db.Timestamptz(3) @map("decision_deadline")
  deliveryDeadline       DateTime @db.Timestamptz(3) @map("delivery_deadline")
  authorizationState     String   @default("issued") @map("authorization_state") @db.VarChar(20)
  decisionState          String   @map("decision_state") @db.VarChar(20)
  resourceState          String   @default("not_required") @map("resource_state") @db.VarChar(20)
  deliveryState          String   @map("delivery_state") @db.VarChar(20)
  rowVersion             BigInt   @default(0) @map("row_version")
  runtimeId              String   @map("runtime_id") @db.VarChar(64)
  runtimeEpoch           String   @map("runtime_epoch") @db.Uuid
  workerId               String?  @map("worker_id") @db.VarChar(64)
  ownerFence             String?  @map("owner_fence") @db.Uuid
  ownerLeaseUntil        DateTime? @db.Timestamptz(3) @map("owner_lease_until")
  leaseObservedAt        DateTime? @db.Timestamptz(3) @map("lease_observed_at")
  evidenceLedger         Json     @default("[]") @map("evidence_ledger")
  ledgerSequence         BigInt   @default(0) @map("ledger_sequence")
  registeredOperations   Json     @default("[]") @map("registered_operations")
  terminalObservations   Json     @default("[]") @map("terminal_observations")
  terminalProofs         Json     @default("[]") @map("terminal_proofs")
  compactedLedger        Json     @default("{\"through_sequence\":0,\"terminal_count\":0,\"digest\":null}") @map("compacted_ledger")
  sharedBuildOwnership   Json     @default("[]") @map("shared_build_ownership")
  terminalProofSummary   Json     @default("[]") @map("terminal_proof_summary")
  generationOutstanding  Int      @default(0) @map("generation_outstanding")
  embeddingOutstanding   Int      @default(0) @map("embedding_outstanding")
  sqlOutstanding         Int      @default(0) @map("sql_outstanding")
  callbackOutstanding    Int      @default(0) @map("callback_outstanding")
  cpuOutstanding         Int      @default(0) @map("cpu_outstanding")
  buildOutstanding       Int      @default(0) @map("build_outstanding")
  createdAt              DateTime @db.Timestamptz(3) @default(now()) @map("created_at")
  updatedAt              DateTime @db.Timestamptz(3) @updatedAt @map("updated_at")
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

  @@unique([merchantId, id])
  @@index([merchantId, requestId])
  @@index([merchantId, authorizationState, workDeadline], map: "ai_executions_merchant_authorization_deadline_idx")
  @@index([merchantId, decisionState, decisionDeadline], map: "ai_executions_merchant_decision_deadline_idx")
  @@index([merchantId, deliveryState, deliveryDeadline], map: "ai_executions_merchant_delivery_deadline_idx")
  @@index([runtimeId, resourceState, runtimeEpoch], map: "ai_executions_runtime_resource_epoch_idx")
  @@index([channelId])
  @@index([customerId])
  @@index([conversationId])
  @@index([inboundMessageId])
  @@index([actorMembershipId])
  @@index([sessionAuthorityId])
  @@map("ai_executions")
}
```

### AiPlaygroundSession (schema.prisma:925-947)

```prisma
model AiPlaygroundSession {
  id String @id @default(uuid()) @db.Uuid
  merchantId String @map("merchant_id") @db.Uuid
  userId String @map("user_id") @db.Uuid
  membershipId String @map("membership_id") @db.Uuid
  authSessionId String @map("auth_session_id") @db.Uuid
  status String @default("ACTIVE") @db.VarChar(16)
  history Json @default("[]")
  pendingExecutionId String? @unique @map("pending_execution_id") @db.Uuid
  pendingQuestion String? @map("pending_question") @db.VarChar(2500)
  pendingRequestId String? @map("pending_request_id") @db.Uuid
  expiresAt DateTime @map("expires_at") @db.Timestamptz(3)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)
  merchant Merchant @relation(fields:[merchantId],references:[id],onDelete:NoAction,onUpdate:NoAction)
  user User @relation(fields:[userId],references:[id],onDelete:NoAction,onUpdate:NoAction)
  membership MerchantUser @relation(fields:[merchantId,membershipId,userId],references:[merchantId,id,userId],onDelete:NoAction,onUpdate:NoAction)
  authSession AuthSession @relation(fields:[authSessionId,userId],references:[id,userId],onDelete:NoAction,onUpdate:NoAction)
  pendingExecution AiExecution? @relation("PendingPlaygroundExecution",fields:[merchantId,pendingExecutionId],references:[merchantId,id],onDelete:NoAction,onUpdate:NoAction)
  @@unique([merchantId,pendingExecutionId])
  @@index([merchantId,userId,status,createdAt])
  @@map("ai_playground_sessions")
}
```

## Enum values และ DB mappings ที่เกี่ยวข้อง

คัด enum declarations จาก schema เพื่ออธิบายค่า Prisma กับค่าที่ @map ลง PostgreSQL

### UserStatus (schema.prisma:11)

```prisma
enum UserStatus {
  ACTIVE    @map("active")
  INACTIVE  @map("inactive")
  SUSPENDED @map("suspended")
  DELETED   @map("deleted")
}
```

### MerchantStatus (schema.prisma:18)

```prisma
enum MerchantStatus {
  ACTIVE    @map("active")
  INACTIVE  @map("inactive")
  SUSPENDED @map("suspended")
  TRIAL     @map("trial")
}
```

### ChannelStatus (schema.prisma:25)

```prisma
enum ChannelStatus {
  CONFIGURED           @map("configured")
  CREDENTIALS_VERIFIED @map("credentials_verified")
  WEBHOOK_PENDING      @map("webhook_pending")
  ERROR                @map("error")
  CONNECTED     @map("connected")
  DISCONNECTED  @map("disconnected")
  INVALID_TOKEN @map("invalid_token")
  DISABLED      @map("disabled")
}
```

### ProductStatus (schema.prisma:36)

```prisma
enum ProductStatus {
  DRAFT    @map("draft")
  ACTIVE   @map("active")
  INACTIVE @map("inactive")
  ARCHIVED @map("archived")
}
```

### DocumentStatus (schema.prisma:43)

```prisma
enum DocumentStatus {
  ACTIVE   @map("active")
  INACTIVE @map("inactive")
  ARCHIVED @map("archived")
  OUTDATED @map("outdated")
}
```

### ConversationStatus (schema.prisma:50)

```prisma
enum ConversationStatus {
  AI_ACTIVE          @map("ai_active")
  HANDOVER_REQUESTED @map("handover_requested")
  HUMAN_ACTIVE       @map("human_active")
  RESOLVED           @map("resolved")
  CLOSED             @map("closed")
}
```

### SenderType (schema.prisma:58)

```prisma
enum SenderType {
  CUSTOMER    @map("customer")
  AI          @map("ai")
  HUMAN_AGENT @map("human_agent")
  SYSTEM      @map("system")
}
```

### MessageType (schema.prisma:65)

```prisma
enum MessageType {
  TEXT          @map("text")
  IMAGE         @map("image")
  STICKER       @map("sticker")
  PRODUCT_CARD  @map("product_card")
  ORDER_SUMMARY @map("order_summary")
  PAYMENT_QR    @map("payment_qr")
  SYSTEM_EVENT  @map("system_event")
}
```

### TicketStatus (schema.prisma:75)

```prisma
enum TicketStatus {
  OPEN        @map("open")
  ASSIGNED    @map("assigned")
  IN_PROGRESS @map("in_progress")
  RESOLVED    @map("resolved")
  CLOSED      @map("closed")
}
```

### TicketPriority (schema.prisma:83)

```prisma
enum TicketPriority {
  LOW    @map("low")
  MEDIUM @map("medium")
  HIGH   @map("high")
  URGENT @map("urgent")
}
```

### AiActionStatus (schema.prisma:90)

```prisma
enum AiActionStatus {
  PROPOSED              @map("proposed")
  VALIDATED             @map("validated")
  REJECTED              @map("rejected")
  EXECUTED              @map("executed")
  HUMAN_REVIEW_REQUIRED @map("human_review_required")
  FAILED                @map("failed")
}
```

### AiResponseLength (schema.prisma:597)

```prisma
enum AiResponseLength {
  SHORT    @map("short")
  MEDIUM   @map("medium")
  DETAILED @map("detailed")
}
```

### AiFallbackBehavior (schema.prisma:603)

```prisma
enum AiFallbackBehavior {
  NOTIFY_AND_HANDOFF   @map("notify_and_handoff")
  HANDOFF_IMMEDIATELY  @map("handoff_immediately")
  GENERAL_KNOWLEDGE   @map("general_knowledge")
}
```
