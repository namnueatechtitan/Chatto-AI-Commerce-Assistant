import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Header, Headers,
  HttpCode, Post, ServiceUnavailableException,
} from "@nestjs/common";
import type { IncomingHttpHeaders } from "node:http";
import {
  LocalQaAuthorizationSchema, LocalQaAuthorizeSchema, LocalQaQueryRequestSchema, LocalQaQuerySchema,
  LocalQaSnapshotRequestSchema, LocalQaSnapshotSchema, LocalQaVersionRequestSchema, LocalQaVersionSchema,
} from "@chatto/shared/ai-contract";
import { LocalAiAuthorityService } from "../ai-integration/local-ai-authority.service";
import { LocalKnowledgeService } from "./local-knowledge.service";
import { ReadonlyQueryService } from "./readonly-query.service";
import { withAiTrace } from "@chatto/shared/ai-trace";

@Controller("internal/ai/local")
export class InternalAiController {
  constructor(
    private readonly authority: LocalAiAuthorityService,
    private readonly knowledge: LocalKnowledgeService,
    private readonly queries: ReadonlyQueryService,
  ) {}

  @Post("authorize")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  async authorize(@Headers() headers: IncomingHttpHeaders, @Body() body: unknown) {
    const execution = await this.authority.require(headers, "execution.checkpoint");
    const request = LocalQaAuthorizeSchema.safeParse(body);
    if (!request.success) throw new BadRequestException("INVALID_REQUEST");
    if (request.data.request_digest !== execution.requestDigest) throw new ForbiddenException("SCOPE_FORBIDDEN");
    return LocalQaAuthorizationSchema.parse({ authorized: true });
  }

  @Post("version")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  async version(@Headers() headers: IncomingHttpHeaders, @Body() body: unknown) {
    const execution = await this.authority.require(headers, "knowledge.version");
    if (!LocalQaVersionRequestSchema.safeParse(body ?? {}).success) throw new BadRequestException("INVALID_REQUEST");
    const result = LocalQaVersionSchema.safeParse(await this.knowledge.version(execution));
    await this.authority.require(headers, "knowledge.version");
    if (!result.success) throw new ServiceUnavailableException("DEPENDENCY_UNAVAILABLE");
    return result.data;
  }

  @Post("snapshot")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  async snapshot(@Headers() headers: IncomingHttpHeaders, @Body() body: unknown) {
    const execution = await this.authority.require(headers, "knowledge.snapshot");
    const request = LocalQaSnapshotRequestSchema.safeParse(body);
    if (!request.success) throw new BadRequestException("INVALID_REQUEST");
    const result = LocalQaSnapshotSchema.safeParse(await this.knowledge.snapshot(execution, request.data.version));
    if (!result.success) throw new ServiceUnavailableException("DEPENDENCY_UNAVAILABLE");
    if ((await this.knowledge.version(execution)).version !== result.data.version) throw new ConflictException("STALE_KNOWLEDGE");
    await this.authority.require(headers, "knowledge.snapshot");
    return result.data;
  }

  @Post("query")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  async query(@Headers() headers: IncomingHttpHeaders, @Body() body: unknown) {
    const execution = await this.authority.require(headers, "knowledge.query");
    return withAiTrace({ traceId: String(headers["x-request-id"]), merchantId: execution.merchantId,
      executionId: String(headers["x-ai-execution-id"]) }, "api", async () => {
    const request = LocalQaQueryRequestSchema.safeParse(body);
    if (!request.success) throw new BadRequestException("INVALID_REQUEST");
    const result = LocalQaQuerySchema.safeParse(await this.queries.query(execution, request.data.version, request.data.sql));
    if (!result.success) throw new ServiceUnavailableException("DEPENDENCY_UNAVAILABLE");
    if ((await this.knowledge.version(execution)).version !== result.data.version) throw new ConflictException("STALE_KNOWLEDGE");
    await this.authority.require(headers, "knowledge.query");
    return result.data;
    }, false);
  }
}
