import { BadRequestException, Controller, Get, Header, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";

import { AuthSessionService, SESSION_COOKIE } from "../../auth/auth-session.service";
import { readCookie } from "../../auth/auth-http";
import { ConversationsService } from "./conversations.service";
import { LatestMessageDto } from "./dto/latest-message.dto";

@ApiTags("conversations")
@Controller("conversations")
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly sessions: AuthSessionService,
  ) {}

  private async uuid(value: unknown, name: string): Promise<string> {
    if (typeof value !== "string") throw new BadRequestException(`${name} must be a UUID`);
    return new ParseUUIDPipe().transform(value, { type: "query", data: name });
  }
  private text(value: unknown, max: number, name: string): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== "string" || value.length > max) throw new BadRequestException(`Invalid ${name}`);
    return value;
  }
  private limit(value: unknown, fallback: number): number {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d{1,2}$/.test(value) || Number(value) < 1 || Number(value) > 50)
      throw new BadRequestException("limit must be between 1 and 50");
    return Number(value);
  }

  @Get()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "List canonical LINE inbox rooms for an authenticated merchant member" })
  async list(@Req() request: Request, @Query() query: Record<string, unknown>) {
    const { user } = await this.sessions.profile(readCookie(request, SESSION_COOKIE));
    const merchantId = await this.uuid(query.merchantId, "merchantId");
    const channelId = query.channelId === undefined ? undefined : await this.uuid(query.channelId, "channelId");
    if (query.filter !== undefined && !["all", "unread"].includes(query.filter as string)) throw new BadRequestException("Invalid conversation filter");
    return this.conversationsService.list(user.id, merchantId, { channelId, unread: query.filter === "unread",
      search: this.text(query.search, 200, "search")?.trim() ?? "",
      cursor: this.text(query.cursor, 1024, "cursor"), limit: this.limit(query.limit, 20) });
  }

  @Get(":conversationId/messages")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Read stored history across a canonical room and its historical threads" })
  async history(@Req() request: Request, @Param("conversationId") conversationId: unknown,
    @Query() query: Record<string, unknown>) {
    const { user } = await this.sessions.profile(readCookie(request, SESSION_COOKIE));
    return this.conversationsService.history(user.id, await this.uuid(query.merchantId, "merchantId"),
      await this.uuid(conversationId, "conversationId"), {
        cursor: this.text(query.cursor, 1024, "cursor"), limit: this.limit(query.limit, 50),
      });
  }

  @Get("messages/latest")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "List latest customer messages for an authenticated merchant member" })
  @ApiQuery({ name: "merchantId", required: true, schema: { type: "string", format: "uuid" } })
  @ApiOkResponse({
    description: "Latest customer LINE messages ordered by createdAt descending",
    type: LatestMessageDto,
    isArray: true,
  })
  async findLatestMessages(@Req() request: Request, @Query("merchantId") merchantId: unknown) {
    // Authenticate first, including requests with missing or malformed query parameters.
    const { user } = await this.sessions.profile(readCookie(request, SESSION_COOKIE));
    if (typeof merchantId !== "string") {
      throw new BadRequestException("merchantId must be a UUID");
    }
    const selectedMerchantId = await new ParseUUIDPipe().transform(merchantId, {
      type: "query", data: "merchantId",
    });
    return this.conversationsService.findLatestMessages(user.id, selectedMerchantId);
  }
}
