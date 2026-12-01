import { Module } from "@nestjs/common";
import { AiIntegrationService } from "./ai-integration.service";
import { LocalAiAuthorityModule } from "./local-ai-authority.module";

@Module({
  imports: [LocalAiAuthorityModule],
  providers: [AiIntegrationService],
  exports: [AiIntegrationService, LocalAiAuthorityModule],
})
export class AiIntegrationModule {}
