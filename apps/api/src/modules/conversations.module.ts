import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { PrismaModule } from "../prisma/prisma.module";
import { ConversationsController } from "./conversations/conversations.controller";
import { ConversationsService } from "./conversations/conversations.service";
import { MerchantsModule } from "./merchants.module";
import { LineProfilesModule } from "./line-profiles/line-profiles.module";

@Module({
  imports: [PrismaModule, AuthModule, MerchantsModule, LineProfilesModule],
  controllers: [ConversationsController],
  providers: [ConversationsService],
})
export class ConversationsModule {}
