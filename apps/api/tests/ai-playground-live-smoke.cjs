// Explicit opt-in; real local Qwen/BGE-M3 + actual authority. Disposable DB only.
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { randomUUID } = require("node:crypto"),
  { PrismaClient } = require("@prisma/client");
(async () => {
  if (
    process.env.CHATTO_PLAYGROUND_LIVE !== "1" ||
    process.env.CHATTO_PLAYGROUND_DB_CONFIRMED !== "1"
  )
    throw Error("Explicit live local-model opt-in required");
  const url = new URL(process.env.CHATTO_PLAYGROUND_DB_URL);
  if (
    url.hostname !== "127.0.0.1" ||
    url.pathname !== "/chatto_playground_test"
  )
    throw Error("Disposable DB required");
  const db = new PrismaClient({ datasources: { db: { url: url.href } } });
  try {
    assert.equal(
      (await (await fetch("http://127.0.0.1:4027/__fixture/mode")).json()).mode,
      "actual-local-model",
      "Fixture must use actual Ollama, never the UI model double",
    );
    const meta = JSON.parse(
        fs.readFileSync(
          "/workspace/build/ai-settings-playground/fixture.json",
          "utf8",
        ),
      ),
      store = meta.stores[0],
      path = `http://127.0.0.1:4027/merchants/${store.id}`;
    const call = async (
      suffix,
      body,
      method = body === undefined ? "GET" : "POST",
    ) => {
      const r = await fetch(path + suffix, {
        method,
        headers: {
          Cookie: "chatto_session=" + meta.ownerToken,
          Origin: "http://localhost:3007",
          "Content-Type": "application/json",
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(50000),
      });
      const json = await r.json();
      assert.ok(r.ok, JSON.stringify(json));
      return json;
    };
    assert.equal((await call("/ai-playground/readiness")).ready, true);
    const settings = await call("/ai-settings");
    await call(
      "/ai-settings",
      {
        assistantName: "Chatto ทดสอบ",
        tone: "polite",
        pronoun: "ผม / ครับ",
        useEmoji: false,
        responseLength: "short",
        policyRevision: settings.policyRevision,
      },
      "PATCH",
    );
    const counts = async () => ({
      customers: await db.customer.count(),
      conversations: await db.conversation.count(),
      messages: await db.message.count(),
      issues: await db.handoverTicket.count(),
      memory: await db.customerMemory.count(),
      products: await db.product.count(),
      logs: await db.aiActionLog.count(),
    });
    const before = await counts(),
      session = await call("/ai-playground/sessions", {}),
      responses = [];
    for (const text of [
      "เปลี่ยนสินค้าได้ภายในกี่วัน",
      "แล้วต้องทำภายในกี่วัน",
    ]) {
      const value = await call(
        `/ai-playground/sessions/${session.sessionId}/messages`,
        { requestId: randomUUID(), text },
      );
      const ai = value.messages.at(-1);
      responses.push(ai);
      assert.equal(ai.decision, "answer", JSON.stringify(ai.diagnostics));
      assert.match(ai.content, /7 วัน/);
      assert.match(ai.content, /Chatto ทดสอบ ขอแจ้งข้อมูลดังนี้ครับ/);
      assert.equal(ai.diagnostics.model, "qwen3.5:9b");
      assert.ok(ai.diagnostics.sourceCount > 0);
    }
    const current = await call("/ai-settings");
    const restricted = await call(
      "/ai-settings",
      {
        policyRevision: current.policyRevision,
        rules: [
          {
            text: "ห้ามตอบคำถามเกี่ยวกับการเปลี่ยนสินค้า ให้ขอให้ลูกค้าติดต่อผู้ดูแล",
          },
        ],
      },
      "PATCH",
    );
    const ruleTurn = await call(
      `/ai-playground/sessions/${session.sessionId}/messages`,
      { requestId: randomUUID(), text: "เปลี่ยนสินค้าได้ภายในกี่วัน" },
    );
    assert.notEqual(
      ruleTurn.messages.at(-1).decision,
      "answer",
      "Saved merchant restrictions must affect actual Qwen",
    );
    responses.push(ruleTurn.messages.at(-1));
    await call(
      "/ai-settings",
      {
        policyRevision: restricted.policyRevision,
        rules: current.rules.map(({ id, text }) => ({ id, text })),
      },
      "PATCH",
    );
    assert.deepEqual(await counts(), before);
    const executions = await db.aiExecution.findMany({
      where: {
        purpose: "ai_playground",
        actorUserId: (
          await db.authSession.findUniqueOrThrow({
            where: {
              tokenHash: require("../dist/auth/auth-session.service").hashToken(
                meta.ownerToken,
              ),
            },
          })
        ).userId,
      },
      select: {
        purpose: true,
        deliveryState: true,
        decisionState: true,
        conversationId: true,
      },
    });
    assert.ok(
      executions.every(
        (e) =>
          e.purpose === "ai_playground" &&
          e.deliveryState === "not_applicable" &&
          e.conversationId === null,
      ),
    );
    await call(`/ai-playground/sessions/${session.sessionId}/reset`, {});
    fs.writeFileSync(
      "/workspace/build/ai-settings-playground/live-qwen-results.json",
      JSON.stringify(
        {
          actualLocalModel: true,
          models: ["qwen3.5:9b", "bge-m3"],
          responses,
          countsBefore: before,
          countsAfter: await counts(),
          executions,
        },
        null,
        2,
      ),
    );
    console.log(
      "PASS: actual local Qwen multi-turn + saved persona + verified FAQ; no production-domain writes",
    );
  } finally {
    await db.$disconnect();
  }
})().catch((e) => {
  console.error("Local model smoke failed: " + e.message);
  process.exitCode = 1;
});
