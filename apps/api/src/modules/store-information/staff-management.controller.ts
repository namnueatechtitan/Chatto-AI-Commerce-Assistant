import {
  Body,
  Controller,
  Get,
  Header,
  HttpException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Request } from "express";
import {
  AuthSessionService,
  SESSION_COOKIE,
} from "../../auth/auth-session.service";
import { readCookie, requireWebOrigin } from "../../auth/auth-http";
import { StaffManagementService } from "./staff-management.service";
@Controller("merchants/:merchantId/staff")
export class StaffManagementController {
  constructor(
    private readonly sessions: AuthSessionService,
    private readonly staff: StaffManagementService,
  ) {}
  private async run(
    req: Request,
    id: string,
    action: (userId: string) => Promise<unknown>,
  ) {
    try {
      const { user } = await this.sessions.profile(
        readCookie(req, SESSION_COOKIE),
      );
      if (req.method !== "GET") requireWebOrigin(req);
      return await action(user.id);
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException("Staff operation unavailable");
    }
  }
  @Get()
  @Header("Cache-Control", "private, no-store")
  list(@Req() req: Request, @Param("merchantId", ParseUUIDPipe) id: string) {
    return this.run(req, id, (u) => this.staff.list(u, id));
  }
  @Post("invite")
  @Header("Cache-Control", "private, no-store")
  invite(
    @Req() req: Request,
    @Param("merchantId", ParseUUIDPipe) id: string,
    @Body() body: { email?: unknown },
  ) {
    return this.run(req, id, (u) => this.staff.invite(u, id, body?.email));
  }
  @Post("permissions")
  @Header("Cache-Control", "private, no-store")
  permissions(
    @Req() req: Request,
    @Param("merchantId", ParseUUIDPipe) id: string,
    @Body() body: { revision: number; permissions: unknown },
  ) {
    return this.run(req, id, (u) =>
      this.staff.permissions(u, id, body?.revision, body?.permissions),
    );
  }
  @Post(":memberId/remove")
  @Header("Cache-Control", "private, no-store")
  remove(
    @Req() req: Request,
    @Param("merchantId", ParseUUIDPipe) id: string,
    @Param("memberId", ParseUUIDPipe) memberId: string,
  ) {
    return this.run(req, id, (u) => this.staff.remove(u, id, memberId));
  }
  @Post(":inviteId/revoke")
  @Header("Cache-Control", "private, no-store")
  revoke(
    @Req() req: Request,
    @Param("merchantId", ParseUUIDPipe) id: string,
    @Param("inviteId", ParseUUIDPipe) inviteId: string,
  ) {
    return this.run(req, id, (u) => this.staff.revoke(u, id, inviteId));
  }
}
@Controller("merchants/staff-invitations")
export class StaffInvitationController {
  constructor(
    private readonly sessions: AuthSessionService,
    private readonly staff: StaffManagementService,
  ) {}
  private async safe(action: () => Promise<unknown>) {
    try {
      return await action();
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException("Invitation unavailable");
    }
  }
  @Post("inspect")
  @Header("Cache-Control", "private, no-store")
  inspect(@Req() req: Request, @Body() body: { token: unknown }) {
    requireWebOrigin(req);
    return this.safe(() => this.staff.inspect(body?.token));
  }
  @Post("accept")
  @Header("Cache-Control", "private, no-store")
  async accept(@Req() req: Request, @Body() body: { token: unknown }) {
    requireWebOrigin(req);
    return this.safe(async () => {
      const { user } = await this.sessions.profile(
        readCookie(req, SESSION_COOKIE),
      );
      return this.staff.accept(user.id, body?.token);
    });
  }
}
