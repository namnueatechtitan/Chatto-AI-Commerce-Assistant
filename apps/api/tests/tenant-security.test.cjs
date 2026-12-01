const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHmac } = require('node:crypto');
const { NestFactory } = require('@nestjs/core');
const { ForbiddenException, Module, ValidationPipe } = require('@nestjs/common');
const { InternalAiController } = require('../dist/modules/internal-ai/internal-ai.controller');
const { InternalAiService } = require('../dist/modules/internal-ai/internal-ai.service');
const { LocalAiAuthorityService } = require('../dist/modules/ai-integration/local-ai-authority.service');
const { LocalKnowledgeService } = require('../dist/modules/internal-ai/local-knowledge.service');
const { ReadonlyQueryService } = require('../dist/modules/internal-ai/readonly-query.service');
const { assertServiceToken } = require('../dist/auth/service-token');
const { AiIntegrationService } = require('../dist/modules/ai-integration/ai-integration.service');
const { LineWebhooksController } = require('../dist/modules/line-webhooks/line-webhooks.controller');
const { LineWebhooksService } = require('../dist/modules/line-webhooks/line-webhooks.service');
const { LineSignatureService } = require('../dist/modules/line-webhooks/line-signature.service');
const { LineChannelRuntimeService } = require('../dist/modules/line-webhooks/line-channel-runtime.service');

test('local AI callbacks require verified execution scope before reading merchant data', async (t) => {
  const original = process.env.INTERNAL_SERVICE_TOKEN;
  const token = randomBytes(32).toString('hex'), merchantId = randomUUID();
  process.env.INTERNAL_SERVICE_TOKEN = token;
  t.after(() => { original === undefined ? delete process.env.INTERNAL_SERVICE_TOKEN : process.env.INTERNAL_SERVICE_TOKEN = original; });
  const reads = [], requestDigest = 'a'.repeat(64);
  const scope = { merchantId, requestDigest };
  let versionNow = '9';
  let scopeRevoked = false;
  const authority = { require: async (headers, operation) => {
    assertServiceToken(headers.authorization);
    if (headers['x-merchant-id'] !== merchantId || scopeRevoked) throw new ForbiddenException();
    assert.ok(operation);
    return scope;
  } };
  const knowledge = {
    version: async (verified) => {
      assert.equal(verified, scope);
      reads.push(verified.merchantId);
      return { merchant_id: verified.merchantId, version: versionNow };
    },
    snapshot: async (verified, version) => {
      assert.equal(verified, scope);
      versionNow = '10';
      return { merchant_id: merchantId, version,
        products: { merchant_id: merchantId, products: [] },
        knowledge_base: { merchant_id: merchantId, knowledge_base: [] },
      };
    },
  };
  const queries = { query: async (verified, version, sql) => {
    assert.equal(verified, scope);
    assert.equal(sql, 'SELECT name FROM catalog');
    scopeRevoked = true;
    return { merchant_id: merchantId, version, columns: ['name'], rows: [{ name: 'Off-limits label' }], truncated: false };
  } };
  class TestModule {}
  Module({ controllers: [InternalAiController], providers: [
    { provide: LocalAiAuthorityService, useValue: authority },
    { provide: LocalKnowledgeService, useValue: knowledge },
    { provide: ReadonlyQueryService, useValue: queries },
  ] })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(0, '127.0.0.1'); t.after(() => app.close());
  const base = await app.getUrl(), headers = { Authorization: `Bearer ${token}`, 'x-merchant-id': merchantId };
  const send = (route, headers, body) => fetch(`${base}/internal/ai/local/${route}`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  for (const route of ['authorize', 'version', 'snapshot', 'query']) {
    for (const authorization of [undefined, 'Bearer wrong', 'Basic wrong']) {
      assert.equal((await send(route, authorization ? { Authorization: authorization } : {}, {})).status, 401);
    }
  }
  const otherMerchant = randomUUID();
  assert.equal((await send('version', { ...headers, 'x-merchant-id': otherMerchant }, {})).status, 403);
  assert.equal((await send('version', headers, { merchant_id: otherMerchant })).status, 400);
  assert.equal((await send('query', headers, { merchant_id: otherMerchant, sql: 'SELECT name FROM catalog', version: '9' })).status, 400);
  assert.equal((await send('authorize', headers, { request_digest: 'f'.repeat(64) })).status, 403);
  assert.equal((await send('authorize', headers, { request_digest: requestDigest })).status, 200);
  assert.deepEqual(reads, []);
  const version = await send('version', headers, {});
  assert.equal(version.status, 200);
  assert.deepEqual(await version.json(), { merchant_id: merchantId, version: '9' });
  const staleSnapshot = await send('snapshot', headers, { version: '9' });
  assert.equal(staleSnapshot.status, 409);
  const revoked = await send('query', headers, { version: '10', sql: 'SELECT name FROM catalog' });
  assert.equal(revoked.status, 403);
  assert.doesNotMatch(await revoked.text(), /Off-limits label/);
  for (const route of ['products/export', 'knowledge-base/export', 'vector-documents/export', `merchant-settings/${merchantId}`]) {
    assert.equal((await fetch(`${base}/internal/ai/${route}?merchant_id=${merchantId}`, { headers })).status, 404);
  }
  assert.equal((await fetch(`${base}/internal/ai/vector-documents/sync`, { method: 'POST', headers })).status, 404);
  const readsBeforeMisconfiguration = reads.length;
  delete process.env.INTERNAL_SERVICE_TOKEN;
  assert.equal((await send('version', headers, {})).status, 503);
  assert.equal(reads.length, readsBeforeMisconfiguration);
  assert.deepEqual([...new Set(reads)], [merchantId]);
});

test('direct internal callers cannot omit tenant filters; nested exports carry tenant scope', async () => {
  const merchantId = randomUUID(), conversationId = randomUUID();
  let queries = [];
  const prisma = Object.fromEntries(['product', 'knowledgeBaseDocument', 'vectorDocument', 'message'].map((name) => [name, { findMany: async (query) => { queries.push(query); return []; } }]));
  const internal = new InternalAiService(prisma);
  for (const invalid of [undefined, '', 'invalid']) {
    for (const method of ['exportProducts', 'exportKnowledgeBase', 'exportVectorDocuments', 'exportMerchantSettings']) {
      await assert.rejects(internal[method](invalid), (error) => error.getStatus() === 400);
    }
  }
  assert.equal(queries.length, 0);
  await internal.exportProducts(merchantId);
  const productQuery = queries.pop();
  assert.equal(productQuery.where.merchantId, merchantId);
  assert.equal(productQuery.include.variants.where.merchantId, merchantId);
  assert.equal(productQuery.include.images.where.merchantId, merchantId);
  await internal.exportConversationHistory(merchantId, conversationId);
  const historyQuery = queries.pop();
  for (const scoped of [historyQuery.where, historyQuery.where.conversation, historyQuery.where.conversation.customer, historyQuery.where.conversation.channel]) assert.equal(scoped.merchantId, merchantId);
  await assert.rejects(internal.syncVectorDocuments(merchantId, [{ merchant_id: randomUUID() }]), (error) => error.getStatus() === 400);
});

test('channel webhook requires exact raw-body HMAC before event processing; global fallback fails closed', async (t) => {
  const secret = randomBytes(32).toString('hex'), raw = Buffer.from('{"events":[]}');
  const signature = createHmac('sha256', secret).update(raw).digest('base64');
  let lookups = 0;
  // ConfigService v3 prioritizes process.env; Nest's global ConfigModule may load
  // root .env asynchronously. This fixture must never consume live configuration.
  const fixture = { LINE_CHANNEL_SECRET: secret, LINE_CHANNEL_ID: 'fixture-line-channel' };
  const config = { get: (key) => fixture[key] };
  const channelId = randomUUID(), merchantId = randomUUID(), platformId = randomUUID();
  const runtime = new LineChannelRuntimeService({
    $queryRawUnsafe: async () => [{ id: platformId }],
    channel: { findFirst: async () => ({ id: channelId, merchantId, externalChannelId: '1234567890', credentialRevision: 1,
      status: 'WEBHOOK_PENDING', accessTokenEncrypted: 'fixture', channelSecretEncrypted: 'fixture',
      credentialsVerifiedAt: new Date(), lineClaimedAt: new Date(), lineBotUserId: 'U' + 'a'.repeat(32) }),
      findMany: async () => [{ id: channelId }] },
  }, { decrypt: () => secret });
  runtime.accept = async context => { lookups++; return context; };
  const service = new LineWebhooksService({}, runtime, {}, {});
  class TestModule {}
  Module({ controllers: [LineWebhooksController], providers: [{ provide: LineWebhooksService, useValue: service }] })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false, rawBody: true });
  await app.listen(0, '127.0.0.1'); t.after(() => app.close());
  const base = await app.getUrl();
  const send = (body, signed) => fetch(base + '/webhooks/line/' + channelId, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(signed ? { 'x-line-signature': signed } : {}) }, body });
  assert.equal((await send(raw)).status, 401);
  assert.equal((await send(raw, 'wrong')).status, 401);
  assert.equal((await send('{"events":[],"modified":true}', signature)).status, 401);
  assert.equal(lookups, 0);
  assert.equal((await send(raw, signature)).status, 200);
  assert.equal(lookups, 1);
  assert.equal((await fetch(base + '/webhooks/line', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 503);
});

test('AI integration fails closed before execution and rejects mismatched response identities without leaking provider errors', async (t) => {
  const original = {
    AI_SERVICE_TOKEN: process.env.AI_SERVICE_TOKEN,
    AI_RUNTIME_ENABLED: process.env.AI_RUNTIME_ENABLED,
  };
  const originalFetch = global.fetch;
  t.after(() => {
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  let issued = 0;
  const executionId = randomUUID();
  const job = { eventId: randomUUID(), merchantId: randomUUID(), conversationId: randomUUID(), messageId: randomUUID() };
  const service = new AiIntegrationService({
    issue: async input => {
      assert.equal(input, job);
      issued++;
      return { request: { execution: { id: executionId } }, headers: {} };
    },
  });
  process.env.AI_SERVICE_TOKEN = randomBytes(32).toString('hex');
  process.env.AI_RUNTIME_ENABLED = 'false';
  await assert.rejects(service.chat(job), (error) => error.getStatus() === 503);
  process.env.AI_RUNTIME_ENABLED = 'true';
  delete process.env.AI_SERVICE_TOKEN;
  await assert.rejects(service.chat(job), (error) => error.getStatus() === 503);
  assert.equal(issued, 0);
  process.env.AI_SERVICE_TOKEN = randomBytes(32).toString('hex');
  const result = {
    schema_version: 'chatto.local.qa.v1',
    execution_id: executionId,
    request_id: job.eventId,
    merchant_id: job.merchantId,
    conversation_id: job.conversationId,
    message_id: job.messageId,
    knowledge_version: null,
    decision: 'clarify',
    route: 'clarify',
    reply: { text: 'Fixture reply', confidence: 0 },
    reason_code: 'fixture',
    generation: { provider: 'ollama', model: 'qwen3.5:9b', latency_ms: 1, fallback_used: false },
    evidence: [],
  };
  for (const property of ['execution_id', 'merchant_id', 'conversation_id', 'request_id', 'message_id']) {
    global.fetch = async () => new Response(JSON.stringify({ ...result, [property]: randomUUID() }));
    await assert.rejects(service.chat(job), (error) => error.getStatus() === 502);
  }
  global.fetch = async () => new Response('private-provider-error', { status: 500 });
  await assert.rejects(service.chat(job), (error) => error.getStatus() === 502 && !error.message.includes('private-provider-error'));
  global.fetch = async (url, request) => {
    assert.equal(url.pathname, '/local/chat');
    assert.equal(request.redirect, 'error');
    return new Response(JSON.stringify(result));
  };
  assert.equal((await service.chat(job)).reply.text, 'Fixture reply');
});
