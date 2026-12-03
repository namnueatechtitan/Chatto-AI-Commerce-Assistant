import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { PrismaModule } from "../prisma/prisma.module";
import { ConversationsController } from "./conversations/conversations.controller";
import { ConversationsService } from "./conversations/conversations.service";
import { MerchantsModule } from "./merchants.module";
import { LineProfilesModule } from "./line-profiles/line-profiles.module";
import { CredentialEncryptionModule } from "../security/credential-encryption.module";
import { LineChannelRuntimeService } from "./line-webhooks/line-channel-runtime.service";
import { LineProviderAdapter } from "./merchant-line/line-provider.adapter";
import { ConversationManagementService } from "./conversations/conversation-management.service";
import { ConversationManagementController } from "./conversations/conversation-management.controller";
import { AiAvailabilityService } from "./conversations/ai-availability.service";

@Module({
  imports: [PrismaModule, AuthModule, MerchantsModule, LineProfilesModule, CredentialEncryptionModule],
  controllers: [ConversationsController, ConversationManagementController],
  providers: [ConversationsService, ConversationManagementService, LineChannelRuntimeService, AiAvailabilityService,
    { provide: LineProviderAdapter, useFactory: () => new LineProviderAdapter() }],
})
export class ConversationsModule {}
