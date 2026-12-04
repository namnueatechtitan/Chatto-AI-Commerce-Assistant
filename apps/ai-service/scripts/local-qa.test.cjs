const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { test } = require("node:test");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { withAiTrace, readAiTrace } = require("@chatto/shared/ai-trace");
const { LocalQaResponseSchema, requestDigest } = require("@chatto/shared/ai-contract");
const { id, merchantRequest } = require("../../../packages/shared/scripts/ai-contract.test.cjs");
const { createApp } = require("../dist/app");
const { QaAdmission, QaCapacityExceeded } = require("../dist/modules/qa/admission");

const sql = "SELECT product_id, variant_id, name, price, currency FROM catalog WHERE name ILIKE '%Nova%' LIMIT 20";
const vector = [1, ...Array(1023).fill(0)];
const currentCapability = randomBytes(32).toString("base64url");
const invalidCapability = randomBytes(32).toString("base64url");

function requestFor(merchantId, message) {
  const request = merchantRequest();
  const now = Date.now();
  request.merchant_id = merchantId;
  request.ai_context.merchant_settings.merchant_id = merchantId;
  request.request_id = randomUUID();
  request.execution.id = randomUUID();
  request.execution.owner.execution_id = request.execution.id;
  request.message.text = message;
  request.execution.deadline_at_ms = now + 12_000;
  request.execution.decision_deadline_at_ms = now + 13_000;
  request.execution.delivery_deadline_at_ms = now + 15_000;
  request.execution.request_digest = requestDigest(request);
  return request;
}

test("admission queues four requests and frees a cancelled waiting slot", async () => {
  const admission = new QaAdmission();
  const active = await admission.acquire(new AbortController().signal);
  const waiting = Array.from({ length: 4 }, () => new AbortController());
  const admitted = waiting.map(controller => admission.acquire(controller.signal));
  await assert.rejects(admission.acquire(new AbortController().signal), QaCapacityExceeded);
  waiting[0].abort();
  await assert.rejects(admitted[0], { name: "AbortError" });
  const later = admission.acquire(new AbortController().signal);
  active();
  for (const next of admitted.slice(1)) (await next)();
  (await later)();
});

test("strict local QA endpoint runs SQL, RAG, and hybrid with tenant-bound knowledge and evidence", async t => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;
  const traceDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "chatto-qa-wire-trace-"));
  t.after(() => fs.rmSync(traceDirectory, { recursive: true, force: true }));
  process.env = {
    ...Object.fromEntries(Object.entries(originalEnv).filter(([key]) => /^(PATH|SystemRoot|TEMP|TMP)$/i.test(key))),
    AI_RUNTIME_ENABLED: "true",
    AI_LLM_PROVIDER: "ollama",
    AI_EMBEDDING_PROVIDER: "ollama",
    AI_SERVICE_TOKEN: "local-qa-api-service",
    INTERNAL_SERVICE_TOKEN: "local-qa-internal-service",
    AI_TRACE_ENABLED: "true", AI_TRACE_LEVEL: "full", AI_TRACE_ENVIRONMENT: "test",
    AI_TRACE_FILE_ENABLED: "true", AI_TRACE_TERMINAL_ENABLED: "false", AI_TRACE_SYNTHETIC_DATA: "true",
    AI_TRACE_DIRECTORY: traceDirectory,
  };
  const tenants = new Map([
    [id(1), { price: 100, faq: "ค่าจัดส่งฟรีสำหรับทุกคำสั่งซื้อ", version: "1", document: id(101) }],
    [id(2), { price: 285, faq: "ค่าจัดส่ง 40 บาททั่วประเทศ", version: "1", document: id(102) }],
  ]);
  const snapshots = new Map();
  let modelCalls = 0;
  const modelPayloads = [];
  let wrongEvidence = false;
  let changeDuringSelection;
  let modelsAvailable = true;
  let pausePlanner;
  global.fetch = async (url, options) => {
    assert.equal(options.redirect, "error");
    assert.ok(options.signal instanceof AbortSignal);
    const parsed = new URL(url);
    if (parsed.pathname === "/api/tags") {
      assert.equal(parsed.port, "11434");
      return Response.json({ models: [{ name: "qwen3.5:9b" }, ...(modelsAvailable ? [{ model: "bge-m3:latest" }] : [])] });
    }
    const body = JSON.parse(options.body);
    if (parsed.port === "4000") {
      assert.equal(options.headers.authorization, "Bearer local-qa-internal-service");
      if (options.headers["x-ai-execution-capability"] !== currentCapability) return Response.json({}, { status: 403 });
      const merchant = options.headers["x-merchant-id"];
      const state = tenants.get(merchant);
      assert.ok(state);
      switch (parsed.pathname) {
        case "/internal/ai/local/authorize":
          assert.match(body.request_digest, /^[0-9a-f]{64}$/);
          return Response.json({ authorized: true });
        case "/internal/ai/local/version":
          return Response.json({ merchant_id: merchant, version: state.version });
        case "/internal/ai/local/snapshot":
          assert.equal(body.version, state.version);
          snapshots.set(merchant, (snapshots.get(merchant) ?? 0) + 1);
          return Response.json({
            merchant_id: merchant, version: state.version,
            products: { merchant_id: merchant, products: [] },
            knowledge_base: { merchant_id: merchant, knowledge_base: [{
              id: state.document, merchant_id: merchant, type: "faq", title: "ค่าจัดส่ง",
              content: state.faq, status: "active", updated_at: "2026-11-28T00:00:00.000Z",
            }] },
          });
        case "/internal/ai/local/query": {
          assert.deepEqual(body, { version: state.version, sql });
          const row = { product_id: id(81), variant_id: id(82), name: "Nova", price: state.price, currency: "THB" };
          return Response.json({ merchant_id: merchant, version: state.version, columns: Object.keys(row), rows: [row], truncated: false });
        }
      }
    }
    assert.equal(parsed.port, "11434");
    if (parsed.pathname === "/api/embed") {
      assert.equal(body.model, "bge-m3");
      return Response.json({ model: "bge-m3", embeddings: body.input.map(() => vector) });
    }
    assert.equal(parsed.pathname, "/api/chat");
    assert.equal(body.model, "qwen3.5:9b");
    modelPayloads.push(structuredClone(body));
    modelCalls++;
    const input = JSON.parse(body.messages[1].content);
    if (!input.evidence && pausePlanner) {
      const pause = pausePlanner;
      pausePlanner = undefined;
      await pause();
    }
    const result = !input.evidence ? {
      route: input.question.includes("และ") ? "hybrid" : input.question.includes("ราคา") ? "sql" : "rag",
      sql: input.question.includes("ราคา") ? sql : null,
      search_query: input.question.includes("ค่าจัดส่ง") ? "ค่าจัดส่ง" : null,
    } : {
      answerable: true, ambiguous: false,
      claims: input.evidence.map(source => ({ source_id: source.source_id, quote: wrongEvidence ? "unsupported answer" : source.text })),
    };
    if (input.evidence && changeDuringSelection) changeDuringSelection.version = "3";
    return Response.json({ model: "qwen3.5:9b", done: true, done_reason: "stop", message: { content: JSON.stringify(result) } });
  };

  const server = createApp().listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    async function chat(merchant, message, capability = currentCapability) {
      const r = requestFor(merchant, message);
      return withAiTrace({ traceId: r.request_id, merchantId: merchant }, "api", async () => {
      const response = await originalFetch(`http://127.0.0.1:${server.address().port}/local/chat`, {
        method: "POST", body: JSON.stringify(r),
        headers: {
          "content-type": "application/json",
          authorization: "Bearer local-qa-api-service",
          "x-request-id": r.request_id,
          "x-merchant-id": merchant,
          "x-ai-execution-id": r.execution.id,
          "x-ai-execution-capability": capability,
          "x-ai-owner-fence": r.execution.owner.owner_fence,
          "x-ai-worker-id": r.execution.owner.worker_id,
        },
      });
      const body = await response.json();
      return response.ok ? LocalQaResponseSchema.parse(body) : { status: response.status, ...body };
      });
    }

    await t.test("authenticated readiness requires both local model tags", async () => {
      const baseUrl = `http://127.0.0.1:${server.address().port}`;
      const probe = () => originalFetch(`${baseUrl}/readiness`, { headers: { authorization: "Bearer local-qa-api-service" } });
      assert.equal((await originalFetch(`${baseUrl}/readiness`)).status, 401);
      assert.equal((await (await probe()).json()).ready, true);
      assert.equal((await (await originalFetch(`${baseUrl}/health`)).json()).ready, true);
      modelsAvailable = false;
      assert.equal((await probe()).status, 503);
      assert.equal((await (await originalFetch(`${baseUrl}/health`)).json()).ready, false);
    });

    await t.test("rejected capability makes no model call", async () => {
      const denied = await chat(id(1), "ราคา Nova", invalidCapability);
      assert.equal(denied.status, 503);
      assert.equal(modelCalls, 0);
    });

    await t.test("catalog price comes from scoped SQL with its currency", async () => {
      const start = modelPayloads.length;
      const result = await chat(id(1), "ราคา Nova");
      assert.equal(result.decision, "answer");
      assert.equal(result.route, "sql");
      assert.equal(result.knowledge_version, "1");
      assert.match(result.reply.text, /100 THB/);
      assert.equal(snapshots.size, 0);
      const recorded = readAiTrace(traceDirectory, id(1), result.request_id).events.filter(event => event.stage === "llm_request");
      assert.equal(recorded.length, 2, "both planner and selector must be traced");
      assert.deepEqual(recorded.map(event => event.data.payload), modelPayloads.slice(start), "trace payload must equal actual fetch body");
      assert.deepEqual(recorded.map(event => event.data.kind), ["query_planner", "evidence_selector"]);
      assert.notEqual(recorded[0].data.call_id, recorded[1].data.call_id);
    });

    await t.test("exact Thai prose and live SQL stay isolated when tenants share a version", async () => {
      const first = await chat(id(1), "ค่าจัดส่ง");
      const second = await chat(id(2), "ราคา Nova และค่าจัดส่ง");
      assert.equal(first.decision, "answer");
      assert.equal(first.route, "rag");
      const retrieval = readAiTrace(traceDirectory, id(1), first.request_id).events.find(event => event.stage === "retrieval" && event.data.method === "hybrid");
      assert.ok(retrieval.data.results.some(chunk => chunk.chunk_text === tenants.get(id(1)).faq));
      assert.equal(retrieval.data.applied_filters.merchant_id, id(1));
      assert.equal(first.reply.text.split("\n").slice(1).join("\n"), tenants.get(id(1)).faq);
      assert.equal(first.evidence[0].quote, tenants.get(id(1)).faq);
      assert.equal(second.route, "hybrid");
      assert.equal(second.decision, "answer");
      assert.match(second.reply.text, /285 THB/);
      assert.match(second.reply.text, /40 บาท/);
      assert.doesNotMatch(second.reply.text, /100 THB|ฟรี/);
      assert.ok(second.evidence.some(item => item.source_id === id(102)));
    });

    await t.test("overlapping requests from different merchants both receive scoped answers", async () => {
      const started = Promise.withResolvers();
      const admitted = Promise.withResolvers();
      pausePlanner = async () => { started.resolve(); await admitted.promise; };
      const first = chat(id(1), "ราคา Nova");
      await started.promise;
      const received = once(server, "request");
      const second = chat(id(2), "ราคา Nova");
      await received;
      await new Promise(resolve => setTimeout(resolve, 25));
      admitted.resolve();
      const [firstReply, secondReply] = await Promise.all([first, second]);
      assert.equal(firstReply.decision, "answer");
      assert.equal(secondReply.decision, "answer");
      assert.match(firstReply.reply.text, /100 THB/);
      assert.match(secondReply.reply.text, /285 THB/);
    });

    await t.test("version changes invalidate cached knowledge and stale selected facts", async () => {
      const state = tenants.get(id(1));
      state.version = "2";
      state.faq = "ค่าจัดส่งฟรีเฉพาะวันจันทร์";
      const latest=await chat(id(1), "ค่าจัดส่ง");
      assert.equal(latest.reply.text.split("\n").slice(1).join("\n"), state.faq);
      assert.equal(latest.evidence[0].quote,state.faq);
      assert.equal(snapshots.get(id(1)), 2);
      changeDuringSelection = state;
      const changed = await chat(id(1), "ค่าจัดส่ง");
      assert.equal(changed.decision, "handover");
      assert.equal(changed.reason_code, "STALE_KNOWLEDGE");
      assert.equal(changed.knowledge_version, null);
      changeDuringSelection = undefined;
    });

    await t.test("unknown quotes and out-of-scope inventory abstain", async () => {
      wrongEvidence = true;
      const mismatch = await chat(id(1), "ค่าจัดส่ง");
      assert.deepEqual(mismatch.evidence, []);
      assert.equal(mismatch.decision, "handover");
      const before = modelCalls;
      const stock = await chat(id(1), "มีสต็อก Nova ไหม");
      assert.equal(stock.reason_code, "MERCHANT_POLICY_DENIED");
      assert.equal(modelCalls, before);
    });
  } finally {
    server.close();
    process.env = originalEnv;
    global.fetch = originalFetch;
  }
});
