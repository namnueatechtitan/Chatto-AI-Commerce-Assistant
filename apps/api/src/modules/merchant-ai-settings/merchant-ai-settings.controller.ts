import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Req, UseGuards, UsePipes, ValidationPipe } from "@nestjs/common";
import { AiSettingsRequest, MerchantAiSettingsGuard } from "./merchant-ai-settings.guard";
import { UpdateAiFaqDto, UpdateMerchantAiSettingsDto } from "./merchant-ai-settings.dto";
import { MerchantAiSettingsService } from "./merchant-ai-settings.service";

@Controller("merchants/:merchantId/ai-settings")
@UseGuards(MerchantAiSettingsGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true,
  validationError: { target: false, value: false } }))
export class MerchantAiSettingsController {
  constructor(private readonly settings: MerchantAiSettingsService) {}
  @Get() @Header("Cache-Control", "private, no-store")
  async read(@Req() request: AiSettingsRequest, @Param("merchantId", ParseUUIDPipe) merchantId: string) {
    return this.settings.read(request.aiSettingsUserId, merchantId.toLowerCase());
  }
  @Get("faqs") @Header("Cache-Control","private, no-store")
  faqs(@Req()request:AiSettingsRequest,@Param("merchantId",ParseUUIDPipe)id:string){return this.settings.faqs(request.aiSettingsUserId,id.toLowerCase());}
  @Patch("faqs") @Header("Cache-Control","private, no-store")
  updateFaqs(@Req()request:AiSettingsRequest,@Param("merchantId",ParseUUIDPipe)id:string,@Body()input:UpdateAiFaqDto){return this.settings.updateFaqs(request.aiSettingsUserId,id.toLowerCase(),input);}
  @Get("support") @Header("Cache-Control","private, no-store")
  support(@Req()request:AiSettingsRequest,@Param("merchantId",ParseUUIDPipe)id:string){return this.settings.support(request.aiSettingsUserId,id.toLowerCase());}
  @Patch() @Header("Cache-Control", "private, no-store")
  async update(@Req() request: AiSettingsRequest, @Param("merchantId", ParseUUIDPipe) merchantId: string, @Body() input: UpdateMerchantAiSettingsDto) {
    return this.settings.update(request.aiSettingsUserId, merchantId.toLowerCase(), input);
  }
}
