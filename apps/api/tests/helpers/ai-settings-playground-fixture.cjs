// Disposable PostgreSQL, real authority/controllers/knowledge. Live mode uses the existing local QA app.
const { randomUUID } = require("node:crypto"),
  { PrismaClient } = require("@prisma/client"),
  { NestFactory } = require("@nestjs/core"),
  {
    Module,
    ValidationPipe,
    ServiceUnavailableException,
  } = require("@nestjs/common");
const { AuthSessionService } = require("../../dist/auth/auth-session.service"),
  { readCookie } = require("../../dist/auth/auth-http");
const {
  MerchantsService,
  MerchantsController,
} = require("../../dist/modules/merchants.module");
const {
  StoreInformationService,
} = require("../../dist/modules/store-information/store-information.service");
const {
  MerchantAiSettingsService,
} = require("../../dist/modules/merchant-ai-settings/merchant-ai-settings.service");
const {
  MerchantAiSettingsController,
} = require("../../dist/modules/merchant-ai-settings/merchant-ai-settings.controller");
const {
  MerchantAiSettingsGuard,
} = require("../../dist/modules/merchant-ai-settings/merchant-ai-settings.guard");
const {
  LocalAiAuthorityService,
} = require("../../dist/modules/ai-integration/local-ai-authority.service");
const {
  AiIntegrationService,
} = require("../../dist/modules/ai-integration/ai-integration.service");
const {
  AiPlaygroundService,
} = require("../../dist/modules/ai-playground/ai-playground.service");
const {
  AiPlaygroundController,
} = require("../../dist/modules/ai-playground/ai-playground.controller");
const {
  InternalAiController,
} = require("../../dist/modules/internal-ai/internal-ai.controller");
const {
  LocalKnowledgeService,
} = require("../../dist/modules/internal-ai/local-knowledge.service");
const {
  ReadonlyQueryService,
} = require("../../dist/modules/internal-ai/readonly-query.service");
const { QaEngine } = require("../../../ai-service/dist/modules/qa/engine"),
  {
    HttpKnowledgeBackend,
  } = require("../../../ai-service/dist/modules/qa/backend"),
  { RequestBudget } = require("../../../ai-service/dist/request-budget");
exports.createFixture = async function ({ port = 0, live = false } = {}) {
  const url = new URL(process.env.CHATTO_PLAYGROUND_DB_URL || "http://invalid");
  if (
    process.env.CHATTO_PLAYGROUND_DB_CONFIRMED !== "1" ||
    url.hostname !== "127.0.0.1" ||
    url.pathname !== "/chatto_playground_test"
  )
    throw Error("Disposable Playground database required");
  const admin = new PrismaClient({ datasources: { db: { url: url.href } } }),
    restricted = new URL(url);
  restricted.username = "chatto_api_runtime";
  restricted.password = "synthetic-playground-test";
  const db = new PrismaClient({
    datasources: { db: { url: restricted.href } },
  });
  Object.assign(process.env, {
    WEB_URL: "http://localhost:3007",
    AI_RUNTIME_ENABLED: "true",
    AI_LLM_PROVIDER: "ollama",
    AI_EMBEDDING_PROVIDER: "ollama",
    AI_SERVICE_TOKEN: "a".repeat(64),
    INTERNAL_SERVICE_TOKEN: "b".repeat(64),
  });
  const sessions = new AuthSessionService(db),
    merchants = new MerchantsService(db),
    information = new StoreInformationService(db, merchants),
    settings = new MerchantAiSettingsService(db, information),
    authority = new LocalAiAuthorityService(db, settings);
  const ownerRole = await admin.role.create({
      data: { name: "Owner", status: "active" },
    }),
    staffRole = await admin.role.create({
      data: { name: "Staff", status: "active" },
    });
  const user = async (name) => {
    const row = await admin.user.create({
      data: {
        name,
        email: randomUUID() + "@example.test",
        globalRole: "merchant_user",
      },
    });
    return { ...row, token: await sessions.create(row.id) };
  };
  const owner = await user("AI Settings Owner"),
    peer = await user("AI Settings Peer"),
    outsider = await user("Unrelated Owner"),
    staff = await user("AI Settings Staff"),
    stores = [];
  for (let i = 0; i < 2; i++) {
    const store = await admin.merchant.create({
      data: {
        shopName: "ร้าน AI " + (i ? "B" : "A"),
        slug: randomUUID(),
        businessCategory: "other",
        operatingHours: "ข้อมูลเวลาที่บันทึก",
      },
    });
    await admin.merchantUser.create({
      data: { merchantId: store.id, userId: owner.id, roleId: ownerRole.id },
    });
    await admin.aiSetting.create({
      data: {
        merchantId: store.id,
        botName: i ? "Persona B" : "Persona A",
        language: "th",
      },
    });
    await admin.knowledgeBaseDocument.create({
      data: {
        merchantId: store.id,
        type: "faq",
        title: "เปลี่ยนหรือคืนสินค้าได้ไหม",
        content: i
          ? "ร้าน B รับเปลี่ยนสินค้าได้ภายใน 14 วัน"
          : "ร้าน A รับเปลี่ยนสินค้าได้ภายใน 7 วัน",
        status: "ACTIVE",
      },
    });
    stores.push(store);
  }
  await admin.merchantUser.create({
    data: { merchantId: stores[0].id, userId: peer.id, roleId: ownerRole.id },
  });
  await admin.merchantUser.create({
    data: { merchantId: stores[0].id, userId: staff.id, roleId: staffRole.id },
  });
  const state = {
    requests: [],
    prompts: [],
    available: true,
    fail: false,
    wait: false,
    entered: null,
    release: null,
  };
  const engine = new QaEngine({
    generateJson: async (_instruction, input) => {
      if (!input.evidence) {
        state.prompts.push(input);
        return { route: "rag", sql: null, search_query: input.question };
      }
      if (input.merchant_rules?.some((x) => x.includes("ไม่ตอบการคืน")))
        return { answerable: false, ambiguous: false, claims: [] };
      return {
        answerable: true,
        ambiguous: false,
        claims: [
          {
            source_id: input.evidence[0].source_id,
            quote: input.evidence[0].text,
          },
        ],
      };
    },
    embed: async () => {
      throw Error("Synthetic lexical retrieval, no external embeddings");
    },
  });
  const ai = live
    ? new AiIntegrationService(authority)
    : {
        playground: async (request, headers, signal) => {
          state.requests.push({ request, headers });
          if (state.fail) {
            state.fail = false;
            throw new ServiceUnavailableException({ code: "AI_BUSY" });
          }
          if (state.wait)
            await new Promise((resolve, reject) => {
              state.release = resolve;
              state.entered?.();
              signal.addEventListener(
                "abort",
                () => reject(Error("Cancelled synthetic request")),
                { once: true },
              );
            });
          const budget = new RequestBudget(request.execution.deadline_at_ms);
          const abort = () => budget.cancel();
          signal.addEventListener("abort", abort, { once: true });
          try {
            const backend = new HttpKnowledgeBackend(request, headers);
            await backend.authorize(budget.signal);
            return await engine.answer(request, backend, budget);
          } finally {
            signal.removeEventListener("abort", abort);
            budget.dispose();
          }
        },
      };
  const availability = live
    ? new (require("../../dist/modules/conversations/ai-availability.service").AiAvailabilityService)()
    : {
        assertReady: async () => {
          if (!state.available) throw new ServiceUnavailableException();
        },
      };
  const playground = new AiPlaygroundService(db, authority, ai, availability);
  class TestModule {}
  Module({
    controllers: [
      MerchantsController,
      MerchantAiSettingsController,
      AiPlaygroundController,
      InternalAiController,
    ],
    providers: [
      { provide: AuthSessionService, useValue: sessions },
      { provide: MerchantsService, useValue: merchants },
      { provide: StoreInformationService, useValue: information },
      { provide: MerchantAiSettingsService, useValue: settings },
      MerchantAiSettingsGuard,
      { provide: AiPlaygroundService, useValue: playground },
      { provide: LocalAiAuthorityService, useValue: authority },
      {
        provide: LocalKnowledgeService,
        useValue: new LocalKnowledgeService(db),
      },
      { provide: ReadonlyQueryService, useValue: new ReadonlyQueryService(db) },
    ],
  })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.use(async (req, res, next) => {
    try {
      if (req.url === "/auth/profile")
        return res.json(
          await sessions.profile(readCookie(req, "chatto_session")),
        );
      const m =
        /^\/merchants\/([^/]+)\/(activation\/readiness|line-channel\/profile)$/.exec(
          req.url,
        );
      if (m) {
        const { user } = await sessions.profile(
          readCookie(req, "chatto_session"),
        );
        const { merchant } = await merchants.findForMember(user.id, m[1]);
        return res.json(
          m[2] === "line-channel/profile"
            ? {
                merchantId: merchant.id,
                channelId: null,
                displayName: merchant.shopName,
                pictureUrl: null,
                basicId: null,
                updatedAt: null,
              }
            : {
                merchantId: merchant.id,
                ready: false,
                aiEnabled: false,
                channel: { connected: false },
                checks: { knowledge: { productsCount: 0, faqCount: 1 } },
              },
        );
      }
      if (req.url === "/__fixture/unavailable") {
        state.available = false;
        return res.json({ ok: true });
      }
      if (req.url === "/__fixture/available") {
        state.available = true;
        return res.json({ ok: true });
      }
      if(req.url==="/__fixture/mode"){return res.json({mode:live?"actual-local-model":"scripted-model"});}
      if(req.url==="/__fixture/fail"){state.fail=true;return res.json({ok:true});}
      if(req.url==="/__fixture/wait"){state.wait=true;return res.json({ok:true});}
      if(req.url==="/__fixture/release"){state.wait=false;state.release?.();return res.json({ok:true});}
      if(req.url==="/__fixture/stats"){return res.json({requests:state.requests.length,pending:await db.aiExecution.count({where:{purpose:"ai_playground",authorizationState:"live",workDeadline:{gt:new Date()}}}),customers:await admin.customer.count(),conversations:await admin.conversation.count(),messages:await admin.message.count(),issues:await admin.handoverTicket.count(),memory:await admin.customerMemory.count()});}
      next();
    } catch {
      return res.status(401).json({});
    }
  });
  await app.listen(port, "127.0.0.1");
  const base = await app.getUrl();
  process.env.INTERNAL_API_BASE_URL = base;
  let aiServer;
  if (live) {
    process.env.AI_SERVICE_BASE_URL = "http://127.0.0.1:5007";
    aiServer = require("../../../ai-service/dist/app")
      .createApp()
      .listen(5007, "127.0.0.1");
  }
  const call = (
    path,
    token = owner.token,
    body,
    method = body === undefined ? "GET" : "POST",
    signal,
  ) =>
    fetch(base + path, {
      method,
      signal,
      headers: {
        Cookie: `chatto_session=${token}`,
        Origin: "http://localhost:3007",
        "Content-Type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return {
    app,
    base,
    admin,
    db,
    sessions,
    merchants,
    information,
    settings,
    authority,
    playground,
    state,
    owner,
    peer,
    outsider,
    staff,
    stores,
    user,
    call,
    close: async () => {
      await app.close();
      if (aiServer) await new Promise((r) => aiServer.close(r));
      await db.$disconnect();
      await admin.$disconnect();
    },
  };
};
if (require.main === module)
  (async () => {
    const f = await exports.createFixture({
      port: 4027,
      live: process.env.CHATTO_PLAYGROUND_LIVE === "1",
    });
    const fs = require("node:fs");
    fs.mkdirSync("/workspace/build/ai-settings-playground", {
      recursive: true,
    });
    fs.writeFileSync(
      "/workspace/build/ai-settings-playground/fixture.json",
      JSON.stringify({
        stores: f.stores.map(({ id, shopName }) => ({ id, shopName })),
        ownerToken: f.owner.token,
        staffToken: f.staff.token,
      }),
    );
    console.log(
      "Isolated AI Settings fixture ready; mode " +
        (process.env.CHATTO_PLAYGROUND_LIVE === "1"
          ? "actual local Qwen"
          : "scripted model for UI fixtures"),
    );
  })().catch((e) => {
    console.error("Fixture startup failed: " + e.message);
    process.exitCode = 1;
  });
