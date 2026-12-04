require('reflect-metadata');
const assert = require('node:assert/strict');
const { createHmac, randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const test = require('node:test');
const { PrismaClient } = require('@prisma/client');
const { readAiTrace } = require('@chatto/shared/ai-trace');

const adminUrl = process.env.CHATTO_LOCAL_QA_ADMIN_DATABASE_URL;
const runtimeUrl = process.env.CHATTO_LOCAL_QA_DATABASE_URL;

function disposableDatabase(url) {
  const parsed = new URL(url);
  assert.equal(parsed.protocol, 'postgresql:');
  assert.ok(['127.0.0.1', 'localhost'].includes(parsed.hostname));
  assert.match(parsed.pathname, /^\/chatto_[a-z0-9_]*test(?:_[a-z0-9_]+)?$/);
  return parsed;
}

test('signed LINE webhooks answer with real Ollama and isolate two merchants', { skip: !adminUrl || !runtimeUrl }, async t => {
  const traceDirectory = process.env.CHATTO_AI_TRACE_TEST_DIRECTORY;
  const realFetch = global.fetch, wirePayloads = [];
  if (traceDirectory) {
    Object.assign(process.env, { AI_TRACE_ENABLED: 'true', AI_TRACE_LEVEL: 'full', AI_TRACE_ENVIRONMENT: 'test',
      AI_TRACE_FILE_ENABLED: 'true', AI_TRACE_TERMINAL_ENABLED: 'false', AI_TRACE_SYNTHETIC_DATA: 'true', AI_TRACE_DIRECTORY: traceDirectory });
    global.fetch = async (url, options) => {
      if (new URL(url).pathname === '/api/chat') wirePayloads.push(JSON.parse(options.body));
      return realFetch(url, options);
    };
    t.after(() => { global.fetch = realFetch; });
  }
  const admin = disposableDatabase(adminUrl);
  const runtime = disposableDatabase(runtimeUrl);
  assert.equal(admin.host + admin.pathname, runtime.host + runtime.pathname);
  assert.equal(runtime.username, 'chatto_api_runtime');
  assert.notEqual(admin.username, runtime.username);
  const db = new PrismaClient({ datasourceUrl: adminUrl });
  t.after(() => db.$disconnect());
  const [identity] = await db.$queryRaw`SELECT current_database() AS name`;
  assert.equal('/' + identity.name, admin.pathname);
  Object.assign(process.env, {
    NODE_ENV: 'test', DATABASE_URL: runtimeUrl,
    AI_SERVICE_TOKEN: randomBytes(32).toString('base64url'),
    INTERNAL_SERVICE_TOKEN: randomBytes(32).toString('base64url'),
    AI_RUNTIME_ENABLED: 'true', AI_LLM_PROVIDER: 'ollama', AI_EMBEDDING_PROVIDER: 'ollama',
    LINE_REPLY_ENABLED: 'true',
    OLLAMA_BASE_URL: 'http://127.0.0.1:11434',
    LINE_CREDENTIAL_ACTIVE_KEY_ID: 'test', LINE_CREDENTIAL_KEYRING: JSON.stringify({ test: randomBytes(32).toString('base64') }),
  });
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('../dist/app.module');
  const { LineWebhooksModule } = require('../dist/modules/line-webhooks/line-webhooks.module');
  const { LineProviderAdapter } = require('../dist/modules/merchant-line/line-provider.adapter');
  const { CredentialCipherService } = require('../dist/security/credential-cipher.service');
  const { scopedLineEventId } = require('../dist/modules/line-webhooks/line-webhooks.service');
  const { createApp } = require('../../ai-service/dist/app');
  const api = await NestFactory.create(AppModule, { logger: false, rawBody: true });
  t.after(() => { api.getHttpServer().closeAllConnections(); return api.close(); });
  const outbound = [];
  api.select(LineWebhooksModule).get(LineProviderAdapter, { strict: true }).reply = async (token, replyToken, text) => {
    outbound.push({ token, replyToken, text });
    return { outcome: 'delivered', statusCode: 200 };
  };
  await api.listen(0, '127.0.0.1');
  process.env.INTERNAL_API_BASE_URL = `http://127.0.0.1:${api.getHttpServer().address().port}`;
  const ai = createApp().listen(0, '127.0.0.1');
  t.after(() => { ai.closeAllConnections(); return new Promise(resolve => ai.close(resolve)); });
  await once(ai, 'listening');
  process.env.AI_SERVICE_BASE_URL = `http://127.0.0.1:${ai.address().port}`;
  const readiness = await fetch(`${process.env.AI_SERVICE_BASE_URL}/readiness`, {
    headers: { Authorization: `Bearer ${process.env.AI_SERVICE_TOKEN}` }, signal: AbortSignal.timeout(5000),
  });
  assert.equal(readiness.status, 200, 'Qwen and BGE-M3 must be installed in local Ollama');

  const prefix = randomBytes(5).toString('hex');
  const cipher = new CredentialCipherService();
  const platform = await db.platform.upsert({ where: { code: 'line' },
    create: { code: 'line', name: 'LINE', status: 'active' }, update: {} });
  async function shop(name, price, days) {
    const merchant = await db.merchant.create({ data: { shopName: `${name} Store`, slug: `${prefix}-${name}`, status: 'ACTIVE' } });
    const merchantId = merchant.id, channelId = randomUUID(), now = new Date();
    const secret = `secret-${prefix}-${name}`, token = `token-${prefix}-${name}`;
    const botUserId = `U${randomBytes(16).toString('hex')}`;
    await db.channel.create({ data: { id: channelId, merchantId, platformId: platform.id,
      channelName: `${name} LINE`, externalChannelId: `${BigInt(`0x${randomBytes(7).toString('hex')}`)}`,
      channelSecretEncrypted: cipher.encrypt(secret, { merchantId, channelId, field: 'channelSecret' }),
      accessTokenEncrypted: cipher.encrypt(token, { merchantId, channelId, field: 'channelAccessToken' }),
      isConnected: true, status: 'CONNECTED', credentialRevision: 1, credentialsVerifiedAt: now,
      webhookVerifiedAt: now, lineClaimedAt: now, lineBotUserId: botUserId,
    } });
    await db.aiSetting.create({ data: { merchantId, botName: name, language: 'en', aiEnabled: true, aiActivatedAt: now } });
    const product = await db.product.create({ data: { merchantId, name: 'Orbit Mug', status: 'ACTIVE' } });
    const variant = await db.productVariant.create({ data: { merchantId, productId: product.id,
      variantName: 'Standard', sku: 'ORBIT-1', price, currency: 'THB', status: 'ACTIVE' } });
    const faq = await db.knowledgeBaseDocument.create({ data: { merchantId, type: 'faq', title: 'Return window',
      content: `You can return the Orbit Mug within ${days} days of purchase.`, status: 'ACTIVE' } });
    return { merchantId, channelId, botUserId, token, secret, faqId: faq.id, variantId: variant.id };
  }
  const first = await shop('Amber', 171, 14);
  const second = await shop('Blue', 283, 28);

  async function send(store, key, text, signatureSecret = store.secret) {
    const replyToken = `${prefix}-${store.channelId}-${key}`;
    const payload = JSON.stringify({ destination: store.botUserId, events: [{ type: 'message', mode: 'active', timestamp: Date.now(),
      webhookEventId: `${prefix}-${key}`, replyToken, source: { type: 'user', userId: `same-customer-${prefix}` },
      message: { type: 'text', id: `${prefix}-${key}`, text } }] });
    const response = await fetch(`${process.env.INTERNAL_API_BASE_URL}/webhooks/line/${store.channelId}`, {
      method: 'POST', body: payload, signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'application/json', 'x-line-signature': createHmac('sha256', signatureSecret).update(payload).digest('base64') },
    });
    const traceId = scopedLineEventId(store.channelId, JSON.parse(payload).events[0]);
    return { traceId, replyToken, status: response.status, body: await response.json(), replies: outbound.filter(reply => reply.replyToken === replyToken) };
  }

  async function verify(store, result, route, facts, otherFacts = []) {
    assert.equal(result.status, 200, JSON.stringify(result.body));
    const latestDecision = await db.aiActionLog.findFirst({ where: { merchantId: store.merchantId }, orderBy: { createdAt: 'desc' } });
    const recent = await db.lineWebhookEvent.findFirst({ where: { merchantId: store.merchantId }, orderBy: { createdAt: 'desc' } });
    assert.equal(result.replies.length, 1, JSON.stringify({ event: recent?.rawPayload, result: latestDecision?.outputJson }));
    assert.equal(result.replies[0].token, store.token);
    assert.equal(latestDecision.outputJson.decision, 'answer', JSON.stringify(latestDecision.outputJson));
    for (const value of facts) assert.match(result.replies[0].text, value);
    for (const value of otherFacts) assert.doesNotMatch(result.replies[0].text, value);
    assert.equal(latestDecision.outputJson.route, route);
    const execution = await db.aiExecution.findUnique({ where: { id: latestDecision.executionId } });
    assert.equal(execution.merchantId, store.merchantId);
    assert.equal(execution.channelId, store.channelId);
    assert.equal(execution.deliveryState, 'delivered');
    verifyTrace(store, result, route);
  }
  function verifyTrace(store, result, route) {
    if (traceDirectory) {
      const trace = readAiTrace(traceDirectory, store.merchantId, result.traceId);
      assert.ok(trace.events.every(event => event.merchant_id === store.merchantId && event.trace_id === result.traceId));
      for (const stage of ['incoming_line_webhook', 'tenant_resolution', 'backend_context', 'ai_service_context', 'context_assembly',
        'query_routing', 'llm_request', 'llm_response', 'evidence_binding', 'response_validation', 'line_reply', 'trace_complete']) {
        assert.ok(trace.events.some(event => event.stage === stage), 'missing ' + stage);
      }
      const calls = trace.events.filter(event => event.stage === 'llm_request');
      assert.ok(calls.length >= 2);
      for (const call of calls) assert.ok(wirePayloads.some(body => JSON.stringify(body) === JSON.stringify(call.data.payload)), 'actual wire body mismatch');
      if (route === 'rag' || route === 'hybrid') assert.ok(trace.events.some(event => event.stage === 'retrieval' && event.data.method === 'hybrid'));
      const json = JSON.stringify(trace);
      for (const secret of [store.token, store.secret, result.replyToken, process.env.AI_SERVICE_TOKEN, process.env.INTERNAL_SERVICE_TOKEN]) assert.ok(!json.includes(secret), 'secret appeared in trace');
      const otherStore = store.merchantId === first.merchantId ? second : first;
      assert.ok(!json.includes(otherStore.merchantId), 'other merchant identity appeared in trace');
      console.info('AI_TRACE_E2E ' + JSON.stringify({ merchant_id: store.merchantId, trace_id: result.traceId, route,
        events: trace.events.length, model_calls: calls.length, model: calls[0].data.payload.model,
        artifact: `requests/${store.merchantId}/${result.traceId}.json`, line_transport: 'test_provider', inference: 'real_ollama' }));
    }
  }

  if (process.env.CHATTO_AI_TRACE_TEST_ONLY === 'true') {
    await t.test('real signed webhook exposes actual Qwen payload, retrieval, validation and test LINE delivery', async () => {
      assert.ok(traceDirectory, 'trace output directory required');
      const result = await send(first, 'trace-observability', 'What is the return window for the Orbit Mug?');
      assert.equal(result.status, 200);
      assert.equal(result.replies.length, 1);
      const decision = await db.aiActionLog.findFirst({ where: { merchantId: first.merchantId }, orderBy: { createdAt: 'desc' } });
      verifyTrace(first, result, decision.outputJson.route);
      const observed = readAiTrace(traceDirectory, first.merchantId, result.traceId);
      const delivered = observed.events.find(event => event.stage === 'line_reply');
      assert.equal(delivered.data.final_response, result.replies[0].text);
      console.info('AI_TRACE_OUTCOME ' + JSON.stringify({ decision: decision.outputJson.decision,
        reason: decision.outputJson.reason, reply: result.replies[0].text }));
    });
    return;
  }

  await t.test('rejects another merchant’s webhook signature', async () => {
    assert.equal((await send(second, 'wrong-secret', 'What is the return window?', first.secret)).status, 401);
    assert.equal(outbound.length, 0);
  });
  await t.test('same product and provider event IDs produce tenant-specific SQL answers', async () => {
    const [a, b] = await Promise.all([first, second].map(store => send(store, 'price', 'What is the price of the Orbit Mug?')));
    await verify(first, a, 'sql', [/\b171\b/], [/\b283\b/]);
    await verify(second, b, 'sql', [/\b283\b/], [/\b171\b/]);
    const duplicate = await send(first, 'price', 'What is the price of the Orbit Mug?');
    assert.equal(duplicate.body.duplicateEvents, 1);
    assert.equal(duplicate.replies.length, 1);
  });
  await t.test('hybrid retrieval answers with each merchant’s own FAQ', async () => {
    const question = 'What is the return window for the Orbit Mug?';
    await verify(first, await send(first, 'return', question), 'rag', [/\b14 days\b/], [/\b28 days\b/]);
    await verify(second, await send(second, 'return', question), 'rag', [/\b28 days\b/], [/\b14 days\b/]);
    await db.knowledgeBaseDocument.update({ where: { id: first.faqId },
      data: { content: 'You can return the Orbit Mug within 19 days of purchase.' } });
    await verify(first, await send(first, 'return-update', question), 'rag', [/\b19 days\b/], [/\b14 days\b/, /\b28 days\b/]);
  });
  await t.test('a compound question uses SQL price and retrieved policy together', async () => {
    const result = await send(second, 'compound', 'What is the price of the Orbit Mug, and what is its return window?');
    await verify(second, result, 'hybrid', [/\b283\b/, /\b28 days\b/], [/\b171\b/, /\b19 days\b/]);
  });
  await t.test('price updates take effect without fetching another merchant’s data', async () => {
    await db.productVariant.update({ where: { id: first.variantId }, data: { price: 204 } });
    await verify(first, await send(first, 'changed-price', 'What is the price of the Orbit Mug?'), 'sql', [/\b204\b/], [/\b171\b/, /\b283\b/]);
  });
  await t.test('a merchant can hand off unsupported questions without sending a notice', async () => {
    await db.aiSetting.update({ where: { merchantId: first.merchantId }, data: { fallbackBehavior: 'HANDOFF_IMMEDIATELY' } });
    const result = await send(first, 'handover', 'How much inventory is available?');
    assert.equal(result.status, 200);
    assert.equal(result.replies.length, 0);
    const ticket = await db.handoverTicket.findFirst({ where: { merchantId: first.merchantId } });
    assert.equal(ticket.reason, 'MERCHANT_POLICY_DENIED');
    assert.equal(await db.handoverTicket.count({ where: { merchantId: second.merchantId } }), 0);
    const last = await db.aiExecution.findFirst({ where: { merchantId: first.merchantId }, orderBy: { createdAt: 'desc' } });
    assert.equal(last.deliveryState, 'suppressed');
  });
});
