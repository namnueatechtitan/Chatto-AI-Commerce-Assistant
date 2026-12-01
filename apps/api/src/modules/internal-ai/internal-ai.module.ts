import { Module } from "@nestjs/common";
import { AiSettingsModule } from "../ai-settings.module";
import { PrismaModule } from "../../prisma/prisma.module";
import { LocalAiAuthorityModule } from "../ai-integration/local-ai-authority.module";
import { InternalAiController } from "./internal-ai.controller";
import { InternalAiService } from "./internal-ai.service";
import { LocalKnowledgeService } from "./local-knowledge.service";
import { ReadonlyQueryService } from "./readonly-query.service";

@Module({
  imports: [PrismaModule, AiSettingsModule, LocalAiAuthorityModule],
  controllers: [InternalAiController],
  providers: [InternalAiService, LocalKnowledgeService, ReadonlyQueryService],
  exports: [InternalAiService],
})
export class InternalAiModule {}
