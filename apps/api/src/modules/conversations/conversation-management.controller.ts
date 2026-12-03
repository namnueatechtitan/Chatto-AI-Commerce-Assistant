import { BadRequestException, Body, Controller, Get, Header, HttpException, Param, ParseUUIDPipe, Post, Query, Req, ServiceUnavailableException } from "@nestjs/common";
import type { Request } from "express";
import { isUUID } from "class-validator";
import { AuthSessionService, SESSION_COOKIE } from "../../auth/auth-session.service";
import { readCookie, requireWebOrigin } from "../../auth/auth-http";
import { ConversationManagementService } from "./conversation-management.service";

@Controller("conversations/management")
export class ConversationManagementController {
  constructor(private readonly service: ConversationManagementService, private readonly sessions: AuthSessionService) {}
  private async call(request: Request, merchantId: string, write: boolean, action: (userId: string) => Promise<unknown>) {
    try {
      const { user } = await this.sessions.profile(readCookie(request, SESSION_COOKIE));
      if (!isUUID(merchantId)) throw new BadRequestException("Invalid merchant identity");
      if (write) requireWebOrigin(request);
      return await action(user.id);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      // ORM/provider errors can contain customer content and encrypted values.
      throw new ServiceUnavailableException("Conversation operation is temporarily unavailable");
    }
  }
  private text(value: unknown, max: number): string {
    if (typeof value !== "string" || !value.trim() || value.length > max || /\x00/.test(value)) throw new BadRequestException("Invalid text");
    return value.trim();
  }
  private uuid(value: unknown): string {
    if (typeof value !== "string" || !isUUID(value)) throw new BadRequestException("Invalid request identity");
    return value.toLowerCase();
  }
  private revision(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new BadRequestException("Invalid control revision");
    return value;
  }
  @Get("stats") @Header("Cache-Control", "private, no-store")
  stats(@Req() req: Request, @Query("merchantId") merchantId: string) {
    return this.call(req, merchantId, false, user => this.service.stats(user, merchantId));
  }
  @Get("issues") @Header("Cache-Control", "private, no-store")
  issues(@Req() req: Request, @Query() q: Record<string, string>) {
    return this.call(req, q.merchantId, false, user => {
      const status = q.status ?? "all", page = q.page ?? "1", size = q.pageSize ?? "15";
      if (!["all", "waiting", "handling", "resolved"].includes(status) || !/^[1-9]\d{0,5}$/.test(page) || !["15", "30", "50"].includes(size)) throw new BadRequestException("Invalid issue pagination");
      return this.service.issues(user, q.merchantId, status, Number(page), Number(size));
    });
  }
  @Get(":conversationId") @Header("Cache-Control", "private, no-store")
  detail(@Req() req: Request, @Query("merchantId") merchantId: string, @Param("conversationId", ParseUUIDPipe) id: string, @Query("issueId") issueId?: string) {
    return this.call(req, merchantId, false, user => this.service.detail(user, merchantId, id, issueId === undefined ? undefined : this.uuid(issueId)));
  }
  @Post(":conversationId/:action") @Header("Cache-Control", "private, no-store")
  change(@Req() req: Request, @Query("merchantId") merchantId: string, @Param("conversationId", ParseUUIDPipe) id: string,
    @Param("action") action: string, @Body() value: unknown) {
    return this.call(req, merchantId, true, user => {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequestException("Invalid request body");
      const body = value as Record<string, unknown>;
      switch (action) {
        case "takeover": return this.service.takeover(user, merchantId, id, this.revision(body.expectedRevision), body.issueId === undefined ? undefined : this.uuid(body.issueId));
        case "return-to-ai": return this.service.returnToAi(user, merchantId, id, this.revision(body.expectedRevision));
        case "assign": return this.service.assign(user, merchantId, id, this.uuid(body.memberId));
        case "resolve": return this.service.resolve(user, merchantId, id, this.uuid(body.issueId));
        case "note": return this.service.note(user, merchantId, id, this.text(body.content, 4000), this.uuid(body.requestId));
        case "send": return this.service.send(user, merchantId, id, this.text(body.content, 5000), this.uuid(body.requestId));
        case "read": return this.service.markRead(user, merchantId, id, this.uuid(body.messageId));
        case "favorite": {
          if (typeof body.favorite !== "boolean") throw new BadRequestException("Invalid favorite value");
          return this.service.favorite(user, merchantId, id, body.favorite);
        }
        default: throw new BadRequestException("Unsupported conversation action");
      }
    });
  }
}
