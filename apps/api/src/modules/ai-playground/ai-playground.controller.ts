import {
  BadRequestException,
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Header,
  HttpException,
  Injectable,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from "class-validator";
import { Transform } from "class-transformer";
import type { Request, Response } from "express";
import {
  AuthSessionService,
  SESSION_COOKIE,
} from "../../auth/auth-session.service";
import { readCookie, requireWebOrigin } from "../../auth/auth-http";
import {
  AiPlaygroundService,
  type PlaygroundActor,
} from "./ai-playground.service";
export class PlaygroundMessageDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.toLowerCase() : value,
  )
  @IsUUID()
  requestId!: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(2500)
  @Matches(/^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f]*$/u)
  text!: string;
}
@Injectable()
export class AiPlaygroundInputGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    if (Object.keys(req.query).length)
      throw new BadRequestException("Query parameters unsupported");
    if (req.method === "POST") {
      const allowed = req.path.endsWith("/messages")
        ? ["requestId", "text"]
        : [];
      if (
        req.body !== undefined &&
        (!req.body ||
          typeof req.body !== "object" ||
          Array.isArray(req.body) ||
          Object.keys(req.body).some((key) => !allowed.includes(key)))
      )
        throw new BadRequestException("Unsupported Playground field");
    }
    return true;
  }
}
@Controller("merchants/:merchantId/ai-playground")
@UseGuards(AiPlaygroundInputGuard)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    validationError: { target: false, value: false },
  }),
)
export class AiPlaygroundController {
  constructor(
    private readonly sessions: AuthSessionService,
    private readonly playground: AiPlaygroundService,
  ) {}
  private async run(
    req: Request,
    action: (actor: PlaygroundActor) => Promise<unknown>,
  ) {
    try {
      if (req.method !== "GET") requireWebOrigin(req);
      const token = readCookie(req, SESSION_COOKIE),
        { user } = await this.sessions.profile(token);
      return await action(await this.playground.actor(user.id, token!));
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException({
        code: "TEST_UNAVAILABLE",
        message: "AI Playground unavailable",
      });
    }
  }
  @Get("readiness")
  @Header("Cache-Control", "private, no-store")
  readiness(
    @Req() req: Request,
    @Param("merchantId", ParseUUIDPipe) id: string,
  ) {
    return this.run(req, (a) => this.playground.readiness(a, id));
  }
  @Post("sessions")
  @Header("Cache-Control", "private, no-store")
  create(@Req() req: Request, @Param("merchantId", ParseUUIDPipe) id: string) {
    return this.run(req, (a) => this.playground.create(a, id));
  }
  @Get("sessions/:sessionId")
  @Header("Cache-Control", "private, no-store")
  read(
    @Req() req: Request,
    @Param("merchantId", ParseUUIDPipe) id: string,
    @Param("sessionId", ParseUUIDPipe) sessionId: string,
  ) {
    return this.run(req, (a) => this.playground.read(a, id, sessionId));
  }
  @Post("sessions/:sessionId/reset")
  @Header("Cache-Control", "private, no-store")
  reset(
    @Req() req: Request,
    @Param("merchantId", ParseUUIDPipe) id: string,
    @Param("sessionId", ParseUUIDPipe) sessionId: string,
  ) {
    return this.run(req, (a) => this.playground.reset(a, id, sessionId));
  }
  @Post("sessions/:sessionId/messages")
  @Header("Cache-Control", "private, no-store")
  async send(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param("merchantId", ParseUUIDPipe) id: string,
    @Param("sessionId", ParseUUIDPipe) sessionId: string,
    @Body() body: PlaygroundMessageDto,
  ) {
    const controller = new AbortController(),
      disconnected = () => {
        if (!res.writableEnded) controller.abort();
      };
    res.once("close", disconnected);
    try {
      return await this.run(req, (a) =>
        this.playground.send(
          a,
          id,
          sessionId,
          body.requestId,
          body.text,
          controller.signal,
        ),
      );
    } finally {
      res.removeListener("close", disconnected);
    }
  }
}
