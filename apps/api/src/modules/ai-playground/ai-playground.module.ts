import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { AiIntegrationModule } from "../ai-integration/ai-integration.module";
import { AiAvailabilityService } from "../conversations/ai-availability.service";
import { AiPlaygroundController } from "./ai-playground.controller";
import { AiPlaygroundService } from "./ai-playground.service";
@Module({
  imports: [AuthModule, AiIntegrationModule],
  controllers: [AiPlaygroundController],
  providers: [AiPlaygroundService, AiAvailabilityService],
})
export class AiPlaygroundModule {}
