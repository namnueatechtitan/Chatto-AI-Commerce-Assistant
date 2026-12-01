import { Module } from "@nestjs/common";
import { AiSettingsModule } from "../ai-settings.module";
import { LocalAiAuthorityService } from "./local-ai-authority.service";

@Module({
  imports: [AiSettingsModule],
  providers: [LocalAiAuthorityService],
  exports: [LocalAiAuthorityService],
})
export class LocalAiAuthorityModule {}
