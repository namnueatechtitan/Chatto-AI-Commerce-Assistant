const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHmac } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { Module, ServiceUnavailableException } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { PrismaService } = require('../dist/prisma/prisma.service');
const { AuthSessionService } = require('../dist/auth/auth-session.service');
const { MerchantsService } = require('../dist/modules/merchants.module');
const { CredentialCipherService } = require('../dist/security/credential-cipher.service');
const { ConversationManagementService } = require('../dist/modules/conversations/conversation-management.service');
const { ConversationManagementController } = require('../dist/modules/conversations/conversation-management.controller');
const { ConversationsService } = require('../dist/modules/conversations/conversations.service');
const { ConversationsController } = require('../dist/modules/conversations/conversations.controller');
const { LineChannelRuntimeService } = require('../dist/modules/line-webhooks/line-channel-runtime.service');
const { LineWebhooksService } = require('../dist/modules/line-webhooks/line-webhooks.service');
const { LocalAiAuthorityService } = require('../dist/modules/ai-integration/local-ai-authority.service');
const { MerchantAiSettingsService } = require('../dist/modules/merchant-ai-settings/merchant-ai-settings.service');

test('Conversation management against disposable PostgreSQL and restricted API role', async t => {
  assert.equal(process.env.CHATTO_MANAGEMENT_DB_CONFIRMED, '1');
  const url = new URL(process.env.CHATTO_MANAGEMENT_DB_URL);
  assert.equal(url.hostname, '127.0.0.1'); assert.equal(url.pathname, '/chatto_conversations_test');
  const admin = new PrismaClient({ datasources: { db: { url: url.href } } });
  const runtimeUrl = new URL(url); runtimeUrl.username = 'chatto_api_runtime'; runtimeUrl.password = process.env.CHATTO_MANAGEMENT_RUNTIME_PASSWORD || 'synthetic-conversation-test';
  const db = new PrismaClient({ datasources: { db: { url: runtimeUrl.href } } });
  let app;
  t.after(async () => { await app?.close(); await db.$disconnect(); await admin.$disconnect(); });
  process.env.LINE_REPLY_ENABLED = 'true'; process.env.AI_RUNTIME_ENABLED = 'false';
  process.env.LINE_CREDENTIAL_ACTIVE_KEY_ID = 'management-test';
  process.env.LINE_CREDENTIAL_KEYRING = JSON.stringify({ 'management-test': randomBytes(32).toString('base64') });
  const ownerRole = await admin.role.create({ data: { name: 'Owner', status: 'active' } });
  const staffRole = await admin.role.create({ data: { name: 'Staff', status: 'active' } });
  const platform = await admin.platform.findUniqueOrThrow({ where: { code: 'line' } });
  const sessions = new AuthSessionService(db), cipher = new CredentialCipherService();
  async function actor(merchantId, role, name) {
    const user = await admin.user.create({ data: { name, globalRole: 'merchant_user' } });
    const member = await admin.merchantUser.create({ data: { merchantId, userId: user.id, roleId: role.id } });
    return { user, member, token: await sessions.create(user.id) };
  }
  async function fixture(label, escalation = true) {
    const merchant = await admin.merchant.create({ data: { shopName: label, slug: randomUUID(), businessCategory:'other', operatingHours:'09:00-18:00' } });
    const owner = await actor(merchant.id, ownerRole, label + ' Owner');
    const staff = await actor(merchant.id, staffRole, label + ' Staff');
    const channelId = randomUUID(), secret = randomBytes(16).toString('hex'), token = 'synthetic-' + randomUUID();
    const channel = await admin.channel.create({ data: { id: channelId, merchantId: merchant.id, platformId: platform.id,
      externalChannelId: String(Date.now()) + (label === 'A' ? '1' : '2'), channelName: label + ' OA', status: 'CONNECTED', isConnected: true,
      lineBotUserId: 'U' + randomBytes(16).toString('hex'), lineClaimedAt: new Date(), credentialRevision: 1,
      credentialsVerifiedAt: new Date(), webhookVerifiedAt: new Date(),
      accessTokenEncrypted: cipher.encrypt(token, { merchantId: merchant.id, channelId, field: 'channelAccessToken' }),
      channelSecretEncrypted: cipher.encrypt(secret, { merchantId: merchant.id, channelId, field: 'channelSecret' }) } });
    const customer = await admin.customer.create({ data: { merchantId: merchant.id, channelId, externalUserId: 'U' + randomBytes(16).toString('hex'), displayName: label + ' Customer' } });
    const room = await admin.conversation.create({ data: { merchantId: merchant.id, customerId: customer.id, channelId, status: escalation ? 'HANDOVER_REQUESTED' : 'AI_ACTIVE' } });
    const ticket = escalation ? await admin.handoverTicket.create({ data: { merchantId: merchant.id, customerId: customer.id, conversationId: room.id, reason: 'TEST_ESCALATION', aiSummary: 'Stored synthetic summary' } }) : null;
    const message = await admin.message.create({ data: { merchantId: merchant.id, conversationId: room.id, senderType: 'CUSTOMER', messageType: 'TEXT', content: label + ' inbound' } });
    return { merchant, owner, staff, channel, customer, room, ticket, message, secret, token };
  }
  const a = await fixture('A'), b = await fixture('B');
  const calls = []; let behavior = async () => ({ outcome: 'delivered', statusCode: 200 });
  const provider = { push: async (...args) => { calls.push(args); return behavior(...args); }, reply: async () => { throw Error('AI must not deliver in human mode'); } };
  const runtime = new LineChannelRuntimeService(db, cipher);
  let available = true;
  const availability = { assertReady:async()=>{if(!available || process.env.AI_RUNTIME_ENABLED !== 'true')throw new ServiceUnavailableException({code:'AI_UNAVAILABLE'});} };
  const management = new ConversationManagementService(db, runtime, provider, availability);
  const merchants = new MerchantsService(db);
  const inbox = new ConversationsService(db, merchants, { schedule() {} });
  class TestModule {}
  Module({ controllers: [ConversationManagementController, ConversationsController], providers: [
    { provide: PrismaService, useValue: db }, { provide: AuthSessionService, useValue: sessions },
    { provide: ConversationManagementService, useValue: management }, { provide: ConversationsService, useValue: inbox },
  ] })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false }); await app.listen(0, '127.0.0.1');
  const base = await app.getUrl(); process.env.WEB_URL = base;
  const path = (store, suffix) => `/conversations/management/${suffix}${suffix.includes('?') ? '&' : '?'}merchantId=${store.merchant.id}`;
  const request = (who, store, suffix, body, origin = base) => fetch(base + path(store, suffix), {
    method: body ? 'POST' : 'GET', headers: { ...(who ? { Cookie: 'chatto_session=' + who.token } : {}), Origin: origin, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const change = async (who, store, action, body = {}) => request(who, store, `${store.room.id}/${action}`, {...(action === 'takeover' ? {expectedRevision:(await admin.conversation.findUniqueOrThrow({where:{id:store.room.id}})).controlRevision} : {}),...body});

  await t.test('membership, CSRF origin and role isolation protect every operation', async () => {
    for (const suffix of ['stats', 'issues', a.room.id]) assert.equal((await request(null, a, suffix)).status, 401);
    for (const suffix of ['stats', 'issues', b.room.id]) assert.equal((await request(a.owner, b, suffix)).status, 404);
    for (const [action, body] of [['takeover', {}], ['return-to-ai', { expectedRevision: 0 }], ['favorite', { favorite: true }], ['note', { content: 'x', requestId: randomUUID() }], ['send', { content: 'x', requestId: randomUUID() }], ['assign', { memberId: b.staff.member.id }]])
      assert.equal((await change(a.owner, b, action, body)).status, 404);
    assert.equal((await request(a.owner, a, `${a.room.id}/takeover`, {}, 'https://untrusted.invalid')).status, 403);
    assert.equal((await change(a.owner, a, 'send', { content: 'before takeover', requestId: randomUUID() })).status, 403);
    assert.equal((await change(a.staff, a, 'assign', { memberId: a.owner.member.id })).status, 403);
    assert.equal((await change(a.owner, a, 'assign', { memberId: b.staff.member.id })).status, 404);
    assert.equal(calls.length, 0);
  });
  await t.test('notes are private/idempotent and favorites are personal and persistent', async () => {
    const before = await admin.message.count({ where: { merchantId: a.merchant.id } });
    const noteId = randomUUID(), body = { content: 'Internal only <script>untrusted text</script>', requestId: noteId };
    assert.equal((await change(a.owner, a, 'note', body)).status, 201);
    assert.equal((await change(a.owner, a, 'note', body)).status, 201);
    assert.equal((await change(a.owner, a, 'note', { ...body, content: 'changed replay' })).status, 409);
    assert.equal((await change(a.owner, a, 'favorite', { favorite: true })).status, 201);
    const detail = await (await request(a.owner, a, a.room.id)).json();
    assert.equal(detail.notes.length, 1); assert.equal(detail.notes[0].content, body.content); assert.equal(detail.favorite, true);
    assert.equal((await (await request(a.staff, a, a.room.id)).json()).favorite, false);
    assert.equal(await admin.message.count({ where: { merchantId: a.merchant.id } }), before);
    assert.equal(calls.length, 0); assert.doesNotMatch(JSON.stringify(detail), /accessToken|channelSecret|synthetic-/);
    await assert.rejects(db.conversationNote.create({ data: { id: randomUUID(), merchantId: a.merchant.id, conversationId: a.room.id, merchantUserId: b.owner.member.id, content: 'cross tenant' } }));
  });
  await t.test('unread receipt watermark detects a delayed message without changing its historical time', async () => {
    assert.equal((await management.stats(a.owner.user.id, a.merchant.id)).unread, 1);
    await management.markRead(a.owner.user.id, a.merchant.id, a.room.id, a.message.id);
    assert.equal((await management.stats(a.owner.user.id, a.merchant.id)).unread, 0);
    const late = await admin.message.create({ data: { merchantId: a.merchant.id, conversationId: a.room.id, senderType: 'CUSTOMER', messageType: 'TEXT', content: 'Delayed inbound', createdAt: new Date('2020-01-01T00:00:00Z') } });
    assert.equal((await management.stats(a.owner.user.id, a.merchant.id)).unread, 1);
    const page = await inbox.list(a.owner.user.id, a.merchant.id, { search: '', limit: 20, unread: true });
    assert.equal(page.items.length, 1); assert.equal(page.items[0].conversationId, a.room.id);
    await management.markRead(a.owner.user.id, a.merchant.id, a.room.id, late.id);
    assert.equal((await management.stats(a.owner.user.id, a.merchant.id)).unread, 0);
    await assert.rejects(management.markRead(a.owner.user.id, a.merchant.id, a.room.id, b.message.id), error => error.getStatus() === 404);
  });
  let winner;
  await t.test('concurrent takeover has one assignee, an audited state transition and an idempotent winner', async () => {
    const outcomes = await Promise.all([a.owner, a.staff].map(async actor => ({ actor, response: await change(actor, a, 'takeover', { issueId: a.ticket.id }) })));
    assert.deepEqual(outcomes.map(item => item.response.status).sort(), [201, 409]);
    winner = outcomes.find(item => item.response.status === 201).actor;
    const room = await admin.conversation.findUniqueOrThrow({ where: { id: a.room.id } });
    assert.equal(room.status, 'HUMAN_ACTIVE'); assert.equal(room.assignedStaffId, winner.member.id);
    assert.equal((await admin.handoverTicket.findUniqueOrThrow({ where: { id: a.ticket.id } })).status, 'IN_PROGRESS');
    assert.equal(await admin.handoverAssignment.count({ where: { ticketId: a.ticket.id, status: 'takeover' } }), 1);
    assert.equal((await change(winner, a, 'takeover', { issueId: a.ticket.id })).status, 201);
    assert.equal((await change(winner, a, 'takeover', { issueId: b.ticket.id })).status, 409);
    const loser = winner === a.owner ? a.staff : a.owner;
    assert.equal((await change(loser, a, 'send', { content: 'not assigned', requestId: randomUUID() })).status, 403);
    assert.equal((await management.detail(winner.user.id, a.merchant.id, a.room.id)).permissions.canSend, true);
  });
  await t.test('human send is persisted, scoped to the channel and exactly once under client retries', async () => {
    const requestId = randomUUID(), body = { content: 'Human reply\nsecond line', requestId };
    const results = await Promise.all([change(winner, a, 'send', body), change(winner, a, 'send', body)]);
    assert.ok(results.every(result => result.status === 201));
    assert.equal(calls.length, 1); assert.equal(calls[0][0], a.token); assert.equal(calls[0][1], a.customer.externalUserId); assert.equal(calls[0][3], requestId);
    assert.equal((await (await change(winner, a, 'send', body)).json()).deliveryStatus, 'delivered');
    assert.equal(calls.length, 1);
    assert.equal((await change(winner, a, 'send', { ...body, content: 'another request' })).status, 409);
    const history = await inbox.history(winner.user.id, a.merchant.id, a.room.id, { limit: 50 });
    const message = history.items.find(item => item.id === requestId);
    assert.equal(message.senderType, 'MERCHANT'); assert.equal(message.senderName, winner.user.name); assert.equal(message.deliveryStatus, 'delivered');
    assert.equal(history.items.filter(item => item.id === requestId).length, 1);
    assert.equal((await change(winner, a, 'send', { content: '  ', requestId: randomUUID() })).status, 400);
  });
  await t.test('rejected and uncertain deliveries never become successful or trigger automatic resend', async () => {
    for (const outcome of ['rejected', 'unknown']) {
      behavior = async () => ({ outcome, ...(outcome === 'rejected' ? { statusCode: 400 } : {}) });
      const id = randomUUID(), body = { content: outcome + ' synthetic', requestId: id }, before = calls.length;
      assert.equal((await (await change(winner, a, 'send', body)).json()).deliveryStatus, outcome);
      assert.equal((await (await change(winner, a, 'send', body)).json()).deliveryStatus, outcome);
      assert.equal(calls.length, before + 1);
    }
    behavior = async () => ({ outcome: 'delivered', statusCode: 200 });
  });
  await t.test('webhook retries and concurrent inbound messages retain one canonical room without AI in human mode', async () => {
    const webhooks = new LineWebhooksService(db, runtime, { chat() { throw Error('AI must not execute in human mode'); } }, provider, {});
    const event = { type: 'message', mode: 'active', timestamp: Date.now(), source: { type: 'user', userId: a.customer.externalUserId }, replyToken: 'synthetic-reply-token', webhookEventId: randomUUID(), message: { type: 'text', id: randomUUID(), text: 'New inbound' } };
    const send = input => { const raw = Buffer.from(JSON.stringify({ destination: a.channel.lineBotUserId, events: [input] })); return webhooks.receive(a.channel.id, createHmac('sha256', a.secret).update(raw).digest('base64'), raw); };
    await Promise.all([send(event), send(event)]);
    await Promise.all([send({ ...event, webhookEventId: randomUUID(), message: { ...event.message, id: randomUUID() } }), send({ ...event, webhookEventId: randomUUID(), message: { ...event.message, id: randomUUID() } })]);
    assert.equal(await admin.conversation.count({ where: { merchantId: a.merchant.id, customerId: a.customer.id, channelId: a.channel.id, mainConversationId: null } }), 1);
    assert.equal(await admin.message.count({ where: { merchantId: a.merchant.id, externalMessageId: event.message.id } }), 1);
    assert.equal((await inbox.list(winner.user.id, a.merchant.id, { search: '', limit: 20 })).items.length, 1);
  });
  await t.test('issue totals, filters, page sizes and immutable creation times use actual tickets', async () => {
    for (let i = 0; i < 17; i++) await admin.handoverTicket.create({ data: { merchantId: a.merchant.id, customerId: a.customer.id, conversationId: a.room.id, reason: 'CASE_' + i, status: i % 2 ? 'OPEN' : 'RESOLVED', createdAt: new Date(2026, 0, i + 1) } });
    const first = await management.issues(a.owner.user.id, a.merchant.id, 'all', 1, 15), second = await management.issues(a.owner.user.id, a.merchant.id, 'all', 2, 15);
    assert.equal(first.total, 18); assert.equal(first.items.length, 15); assert.equal(second.items.length, 3);
    assert.equal(new Set([...first.items, ...second.items].map(item => item.id)).size, 18);
    assert.equal(first.counts.waiting, 8); assert.equal(first.counts.handling, 1); assert.equal(first.counts.resolved, 9);
    const waiting = await management.issues(a.staff.user.id, a.merchant.id, 'waiting', 1, 15);
    assert.equal(waiting.total, 8); assert.ok(waiting.items.every(item => item.status === 'OPEN'));
    assert.ok(waiting.items.every(item => item.canTakeover === (winner === a.staff)), 'only the current human assignee can claim another case in the room');
    assert.equal((await request(a.owner, a, 'issues?pageSize=500')).status, 400);
    const resolved = first.items.find(item => item.status === 'RESOLVED') || second.items.find(item => item.status === 'RESOLVED');
    assert.equal((await change(winner, a, 'takeover', { issueId: resolved.id })).status, 409);
    await assert.rejects(management.detail(a.owner.user.id, a.merchant.id, a.room.id, b.ticket.id), error => error.getStatus() === 404);
    await management.takeover(winner.user.id, a.merchant.id, a.room.id, (await admin.conversation.findUniqueOrThrow({where:{id:a.room.id}})).controlRevision, waiting.items[0].id);
    await management.resolve(winner.user.id, a.merchant.id, a.room.id, waiting.items[0].id);
    assert.equal((await admin.conversation.findUniqueOrThrow({ where: { id: a.room.id } })).status, 'HUMAN_ACTIVE', 'other independent cases keep the room in human mode');
  });
  await t.test('resolving the final active issue leaves conversation handling unchanged', async () => {
    await management.takeover(b.owner.user.id, b.merchant.id, b.room.id, (await admin.conversation.findUniqueOrThrow({where:{id:b.room.id}})).controlRevision, b.ticket.id);
    await assert.rejects(management.resolve(b.staff.user.id, b.merchant.id, b.room.id, b.ticket.id), error => error.getStatus() === 403);
    await management.resolve(b.owner.user.id, b.merchant.id, b.room.id, b.ticket.id);
    assert.equal((await admin.handoverTicket.findUniqueOrThrow({ where: { id: b.ticket.id } })).status, 'RESOLVED');
    const room = await admin.conversation.findUniqueOrThrow({ where: { id: b.room.id } });
    assert.equal(room.status, 'HUMAN_ACTIVE'); assert.equal(room.controlRevision, 1);
    assert.equal((await management.detail(b.owner.user.id, b.merchant.id, b.room.id)).permissions.canSend, true);
    assert.deepEqual(await management.resolve(b.owner.user.id, b.merchant.id, b.room.id, b.ticket.id), { resolved: true });
    await assert.rejects(management.takeover(b.owner.user.id, b.merchant.id, b.room.id, (await admin.conversation.findUniqueOrThrow({where:{id:b.room.id}})).controlRevision, b.ticket.id), error => error.getStatus() === 409);
  });
  await t.test('an in-flight AI response cannot reserve or deliver after human takeover commits', async () => {
    const c = await fixture('C', false);
    await admin.conversation.update({ where: { id: c.room.id }, data: { status: 'AI_ACTIVE' } });
    await admin.aiSetting.create({ data: { merchantId: c.merchant.id, botName: 'Synthetic AI', language: 'th',
      aiEnabled: true, aiActivatedAt: new Date(), aiActivatedByUserId: c.owner.user.id } });
    process.env.AI_RUNTIME_ENABLED = 'true';
    let release, began; const started = new Promise(resolve => { began = resolve; });
    let reservations = 0, deliveries = 0, issuedJob, response;
    const actualAuthority = new LocalAiAuthorityService(db, new MerchantAiSettingsService(db, {}));
    const ai = { chat: async job => { const issued = await actualAuthority.issue(job, new Date(Date.now() + 30000)); issuedJob = job; began(); await new Promise(resolve => { release = resolve; }); response = {
      request_id: job.eventId, execution_id: issued.request.execution.id, decision: 'answer', route: 'rag', reply: { text: 'Must be suppressed' }, evidence: [], generation: { provider: 'ollama', model: 'qwen3.5:9b' },
    }; return response; } };
    const authority = { fail: async () => {}, reserve: async () => { reservations++; return true; }, deliverable: async () => true, delivery: async () => {} };
    const webhooks = new LineWebhooksService(db, runtime, ai, { reply: async () => { deliveries++; return { outcome: 'delivered' }; } }, authority);
    const event = { type: 'message', mode: 'active', timestamp: Date.now(), source: { type: 'user', userId: c.customer.externalUserId }, replyToken: 'synthetic', webhookEventId: randomUUID(), message: { type: 'text', id: randomUUID(), text: 'Pending AI input' } };
    const raw = Buffer.from(JSON.stringify({ destination: c.channel.lineBotUserId, events: [event] }));
    const processing = webhooks.receive(c.channel.id, createHmac('sha256', c.secret).update(raw).digest('base64'), raw);
    await Promise.race([started, processing.then(() => { throw Error('AI did not start'); })]);
    await management.takeover(c.owner.user.id, c.merchant.id, c.room.id, 0);
    release(); await processing;
    assert.equal(reservations, 0); assert.equal(deliveries, 0);
    assert.equal(await admin.message.count({ where: { merchantId: c.merchant.id, senderType: 'AI' } }), 0);
    const execution = await admin.aiExecution.findUniqueOrThrow({ where: { id: response.execution_id } });
    assert.equal(execution.authorizationState, 'revoked'); assert.equal(execution.decisionState, 'suppressed');
    await management.returnToAi(c.owner.user.id, c.merchant.id, c.room.id, 1);
    await assert.rejects(actualAuthority.reserve(db, issuedJob, response), error => error.getStatus() === 403);
    await assert.rejects(actualAuthority.issue(issuedJob, new Date(Date.now()+30000)), error => error.getStatus() === 403);
    process.env.AI_RUNTIME_ENABLED = 'false';
  });
  await t.test('assignment and revocation are authoritative; history never exposes private notes or tokens', async () => {
    assert.equal((await change(a.owner, a, 'assign', { memberId: a.staff.member.id })).status, 201);
    assert.equal((await management.detail(a.owner.user.id, a.merchant.id, a.room.id)).permissions.canSend, false);
    assert.equal((await management.detail(a.staff.user.id, a.merchant.id, a.room.id)).permissions.canSend, true);
    const history = await inbox.history(a.staff.user.id, a.merchant.id, a.room.id, { limit: 50 });
    assert.doesNotMatch(JSON.stringify(history), /Internal only|accessToken|channelSecret|synthetic-/);
    await admin.merchantUser.update({ where: { id: a.staff.member.id }, data: { status: 'SUSPENDED' } });
    assert.equal((await change(a.staff, a, 'send', { content: 'revoked', requestId: randomUUID() })).status, 404);
  });
  await t.test('manual takeover needs no issue; return is explicit, revision-fenced, idempotent and silent to LINE', async () => {
    const d=await fixture('D',false);process.env.AI_RUNTIME_ENABLED='true';
    await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
    const initial=await management.detail(d.owner.user.id,d.merchant.id,d.room.id);assert.ok(initial.permissions.canTakeover);assert.ok(!initial.permissions.canSend);
    assert.equal((await request(d.owner,d,`${d.room.id}/takeover`,{})).status,400);
    const beforeCalls=calls.length;assert.equal((await change(d.staff,d,'takeover',{expectedRevision:0})).status,201);
    assert.equal((await change(d.staff,d,'takeover',{expectedRevision:0})).status,201);
    assert.equal(await admin.handoverTicket.count({where:{merchantId:d.merchant.id}}),0);
    assert.equal((await change(d.owner,d,'send',{requestId:randomUUID(),content:'not assigned'})).status,403);
    assert.equal((await request(d.staff,d,`${d.room.id}/return-to-ai`,{expectedRevision:1},'https://bad.invalid')).status,403);
    assert.equal((await change(a.owner,d,'return-to-ai',{expectedRevision:1})).status,404);
    assert.equal((await change(d.staff,d,'return-to-ai',{expectedRevision:1})).status,201);
    assert.equal((await change(d.staff,d,'return-to-ai',{expectedRevision:1})).status,201);
    const room=await admin.conversation.findUniqueOrThrow({where:{id:d.room.id}});assert.equal(room.status,'AI_ACTIVE');assert.equal(room.assignedStaffId,null);assert.equal(room.controlRevision,2);
    assert.equal((await change(d.staff,d,'takeover',{expectedRevision:0})).status,409);
    assert.equal((await change(d.staff,d,'send',{requestId:randomUUID(),content:'AI owns it'})).status,403);
    assert.equal(calls.length,beforeCalls);
    const events=await admin.message.findMany({where:{conversationId:d.room.id,senderType:'SYSTEM'},orderBy:{createdAt:'asc'}});assert.equal(events.length,2);assert.equal(events[0].metadata.control.reason,'MANUAL_TAKEOVER');assert.equal(events[1].metadata.control.to,'AI_ACTIVE');
    await management.takeover(d.staff.user.id,d.merchant.id,d.room.id,2);
    assert.equal((await change(d.staff,d,'return-to-ai',{expectedRevision:1})).status,409);
  });
  await t.test('return respects readiness and blocked customers but preserves unresolved issues',async()=>{
    const d=await fixture('E',false);await management.takeover(d.owner.user.id,d.merchant.id,d.room.id,0);process.env.AI_RUNTIME_ENABLED='true';
    const back=()=>change(d.owner,d,'return-to-ai',{expectedRevision:1});
    let result=await back();assert.equal(result.status,409);assert.equal((await result.json()).code,'AI_DISABLED');
    await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
    available=false;result=await back();assert.equal(result.status,503);assert.equal((await result.json()).code,'AI_UNAVAILABLE');available=true;
    await admin.customer.update({where:{id:d.customer.id},data:{isBlocked:true}});result=await back();assert.equal((await result.json()).code,'CUSTOMER_BLOCKED');await admin.customer.update({where:{id:d.customer.id},data:{isBlocked:false}});
    const ticket=await admin.handoverTicket.create({data:{merchantId:d.merchant.id,customerId:d.customer.id,conversationId:d.room.id,reason:'requires human'}});
    result=await back();assert.equal(result.status,201);assert.equal((await admin.handoverTicket.findUniqueOrThrow({where:{id:ticket.id}})).status,'OPEN');
    assert.equal((await admin.conversation.findUniqueOrThrow({where:{id:d.room.id}})).status,'AI_ACTIVE');
  });
  await t.test('reserved human send stays suppressed through return and another takeover',async()=>{
    const d=await fixture('F',false);await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});await management.takeover(d.staff.user.id,d.merchant.id,d.room.id,0);
    let began,release;const started=new Promise(r=>began=r),gate=new Promise(r=>release=r);
    const delayed=new ConversationManagementService(db,{locked:async(...args)=>{began();await gate;return runtime.locked(...args);}},provider,availability);
    const id=randomUUID(),before=calls.length,pending=delayed.send(d.staff.user.id,d.merchant.id,d.room.id,'stale human reply',id);await started;
    await management.returnToAi(d.staff.user.id,d.merchant.id,d.room.id,1);await management.takeover(d.staff.user.id,d.merchant.id,d.room.id,2);release();
    assert.equal((await pending).deliveryStatus,'suppressed');assert.equal(calls.length,before);assert.equal((await admin.message.findUniqueOrThrow({where:{id}})).metadata.line.delivery,'suppressed');
  });
  await t.test('two Staff claims have one winner; unassigned Staff may return but cannot send',async()=>{
    const d=await fixture('TwoStaff',false),second=await actor(d.merchant.id,staffRole,'Second Staff');
    await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
    const outcomes=await Promise.all([d.staff,second].map(async who=>({who,response:await change(who,d,'takeover',{expectedRevision:0})})));
    assert.deepEqual(outcomes.map(x=>x.response.status).sort(),[201,409]);const loser=outcomes.find(x=>x.response.status===409).who;
    assert.equal((await change(loser,d,'send',{content:'not assigned',requestId:randomUUID()})).status,403);
    assert.equal((await management.detail(loser.user.id,d.merchant.id,d.room.id)).permissions.canReturnToAi,true);
    assert.equal((await change(loser,d,'return-to-ai',{expectedRevision:1})).status,201);
    assert.equal(await admin.message.count({where:{conversationId:d.room.id,senderType:'SYSTEM'}}),2);
  });
  await t.test('return waits for an already dispatched provider send and reconciles its actual result',async()=>{
    const d=await fixture('Dispatch',false);await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});await management.takeover(d.staff.user.id,d.merchant.id,d.room.id,0);
    let began,release;const started=new Promise(r=>began=r),gate=new Promise(r=>release=r);
    behavior=async()=>{began();await gate;return{outcome:'delivered',statusCode:200};};
    const sending=management.send(d.staff.user.id,d.merchant.id,d.room.id,'already dispatched',randomUUID());await started;
    let returned=false;const back=management.returnToAi(d.staff.user.id,d.merchant.id,d.room.id,1).then(()=>returned=true);
    await new Promise(r=>setTimeout(r,30));assert.equal(returned,false);release();assert.equal((await sending).deliveryStatus,'delivered');await back;assert.equal(returned,true);
    behavior=async()=>({outcome:'delivered',statusCode:200});
  });
  await t.test('next AI context preserves delivered humans and verified evidence policy without leaking notes or failed text',async()=>{
    const d=await fixture('G',false);const settings=await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
    await management.takeover(d.owner.user.id,d.merchant.id,d.room.id,0);
    await management.send(d.owner.user.id,d.merchant.id,d.room.id,'The customer chose black size L',randomUUID());
    await management.note(d.owner.user.id,d.merchant.id,d.room.id,'PRIVATE STAFF NOTE',randomUUID());
    await admin.message.create({data:{merchantId:d.merchant.id,conversationId:d.room.id,senderType:'HUMAN_AGENT',messageType:'TEXT',content:'FAILED HUMAN TEXT',metadata:{line:{delivery:'rejected'}}}});
    await management.returnToAi(d.owner.user.id,d.merchant.id,d.room.id,1);
    const eventId='line_'+randomBytes(32).toString('hex');await admin.lineWebhookEvent.create({data:{merchantId:d.merchant.id,channelId:d.channel.id,webhookEventId:eventId,eventType:'message',rawPayload:{phase:'ai_started',revision:1}}});
    const input=await admin.message.create({data:{merchantId:d.merchant.id,conversationId:d.room.id,senderType:'CUSTOMER',messageType:'TEXT',content:'How much is it?',metadata:{line:{sourceWebhookEventId:eventId}}}});
    const authority=new LocalAiAuthorityService(db,new MerchantAiSettingsService(db,{}));const job={merchantId:d.merchant.id,channelId:d.channel.id,customerId:d.customer.id,conversationId:d.room.id,messageId:input.id,eventId,revision:1,activationEpoch:settings.aiActivatedAt.toISOString()};
    const issued=await authority.issue(job,new Date(Date.now()+30000));const history=issued.request.ai_context.conversation_history;
    assert.ok(history.some(x=>x.sender_type==='human_agent'&&x.content.includes('black size L')));assert.ok(!JSON.stringify(history).includes('FAILED HUMAN TEXT'));assert.ok(!JSON.stringify(history).includes('PRIVATE STAFF NOTE'));
    assert.equal(issued.request.conversation_id,d.room.id);assert.equal(issued.request.policy.mode,'conservative-v1');assert.ok(issued.request.policy.allowed_operations.includes('knowledge.query'));
    const other=await admin.aiExecution.findUniqueOrThrow({where:{id:issued.request.execution.id}});const unrelated=await fixture('Unrelated',false);await management.takeover(unrelated.owner.user.id,unrelated.merchant.id,unrelated.room.id,0);assert.equal((await admin.aiExecution.findUniqueOrThrow({where:{id:other.id}})).authorizationState,'live');
    const peerCustomer=await admin.customer.create({data:{merchantId:d.merchant.id,channelId:d.channel.id,externalUserId:'U'+randomBytes(16).toString('hex')}}),peer=await admin.conversation.create({data:{merchantId:d.merchant.id,customerId:peerCustomer.id,channelId:d.channel.id}});
    await management.takeover(d.owner.user.id,d.merchant.id,peer.id,0);assert.equal((await admin.aiExecution.findUniqueOrThrow({where:{id:other.id}})).authorizationState,'live');
    await management.takeover(d.owner.user.id,d.merchant.id,d.room.id,2);assert.equal((await admin.aiExecution.findUniqueOrThrow({where:{id:other.id}})).authorizationState,'revoked');
    let generations=0,deliveries=0;
    const ai={chat:async job=>{generations++;const next=await authority.issue(job,new Date(Date.now()+30000));assert.ok(next.request.ai_context.conversation_history.some(x=>x.sender_type==='human_agent'));return{request_id:job.eventId,execution_id:next.request.execution.id,decision:'clarify',route:'clarify',reason_code:'AMBIGUOUS_QUESTION',knowledge_version:null,reply:{text:'Which detail would you like?',confidence:0},evidence:[],generation:{provider:'ollama',model:'qwen3.5:9b'}};}};
    const webhooks=new LineWebhooksService(db,runtime,ai,{reply:async()=>{deliveries++;return{outcome:'delivered',statusCode:200};}},authority);
    await management.returnToAi(d.owner.user.id,d.merchant.id,d.room.id,3);assert.equal(generations,0);assert.equal(deliveries,0);
    const event={type:'message',mode:'active',timestamp:Date.now(),source:{type:'user',userId:d.customer.externalUserId},replyToken:'synthetic',webhookEventId:randomUUID(),message:{type:'text',id:randomUUID(),text:'What about the selected item?'}};
    const raw=Buffer.from(JSON.stringify({destination:d.channel.lineBotUserId,events:[event]}));await webhooks.receive(d.channel.id,createHmac('sha256',d.secret).update(raw).digest('base64'),raw);
    assert.equal(generations,1);assert.equal(deliveries,1);assert.equal((await admin.conversation.findUniqueOrThrow({where:{id:d.room.id}})).status,'AI_ACTIVE');
  });
  await t.test('Owner, assigned Staff and unassigned Staff can return with every unresolved ticket state intact',async()=>{
    for(const role of ['owner','staff','unassigned-staff']){
      const d=await fixture('Return-'+role),who=role==='owner'?d.owner:d.staff;
      await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
      const handler=role==='unassigned-staff'?d.owner:who;
      await management.takeover(handler.user.id,d.merchant.id,d.room.id,0,d.ticket.id);
      const previous=await admin.conversation.create({data:{merchantId:d.merchant.id,customerId:d.customer.id,channelId:d.channel.id,mainConversationId:d.room.id,status:'CLOSED'}});
      for(const status of ['OPEN','ASSIGNED'])await admin.handoverTicket.create({data:{merchantId:d.merchant.id,customerId:d.customer.id,conversationId:previous.id,reason:'Independent '+status,status}});
      const tickets=()=>admin.handoverTicket.findMany({where:{merchantId:d.merchant.id},orderBy:{id:'asc'}});
      const before=await tickets(),assignments=await admin.handoverAssignment.findMany({where:{merchantId:d.merchant.id}});
      const history=await admin.message.findMany({where:{merchantId:d.merchant.id},orderBy:{id:'asc'}});
      const detail=await management.detail(who.user.id,d.merchant.id,d.room.id);
      assert.equal(detail.permissions.canReturnToAi,true);assert.equal(detail.unresolvedIssueCount,3);
      assert.equal((await change(who,d,'return-to-ai',{expectedRevision:1})).status,201);
      assert.deepEqual(await tickets(),before,'return must not mutate any ticket fields');
      assert.deepEqual(await admin.handoverAssignment.findMany({where:{merchantId:d.merchant.id}}),assignments);
      const room=await admin.conversation.findUniqueOrThrow({where:{id:d.room.id}});
      assert.equal(room.status,'AI_ACTIVE');assert.equal(room.ownerType,'AI');assert.equal(room.assignedStaffId,null);assert.equal(room.controlRevision,2);
      assert.deepEqual(await admin.message.findMany({where:{id:{in:history.map(x=>x.id)}},orderBy:{id:'asc'}}),history);
      const returned=await management.detail(who.user.id,d.merchant.id,d.room.id,d.ticket.id);
      assert.equal(returned.unresolvedIssueCount,3);assert.equal(returned.permissions.canReturnToAi,false);
      assert.equal((await management.issues(who.user.id,d.merchant.id,'all',1,15)).total,3);
      const beforeEvents=await admin.message.count({where:{conversationId:d.room.id}});
      assert.equal((await change(who,d,'return-to-ai',{expectedRevision:2})).status,201,'already AI is a no-op');
      assert.equal(await admin.message.count({where:{conversationId:d.room.id}}),beforeEvents);
      // Resolving the actual issue later must neither revoke AI nor reassign the conversation.
      assert.equal(returned.permissions.canResolveIssue,role!=='unassigned-staff');
      await management.resolve(handler.user.id,d.merchant.id,d.room.id,d.ticket.id);
      const resolvedRoom=await admin.conversation.findUniqueOrThrow({where:{id:d.room.id}});
      assert.equal(resolvedRoom.status,'AI_ACTIVE');assert.equal(resolvedRoom.controlRevision,2);
      assert.equal((await admin.handoverTicket.findUniqueOrThrow({where:{id:d.ticket.id}})).status,'RESOLVED');
    }
  });
  await t.test('pending handover and legacy resolved/closed rooms may return without resolving their issue',async()=>{
    for(const status of ['HANDOVER_REQUESTED','RESOLVED','CLOSED']){
      const d=await fixture('Return-'+status);
      await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
      await admin.conversation.update({where:{id:d.room.id},data:{status}});
      assert.equal((await management.detail(d.staff.user.id,d.merchant.id,d.room.id)).permissions.canReturnToAi,true);
      assert.equal((await change(d.staff,d,'return-to-ai',{expectedRevision:0})).status,201);
      assert.equal((await admin.handoverTicket.findUniqueOrThrow({where:{id:d.ticket.id}})).status,'OPEN');
    }
  });
  await t.test('return requires chat.manage even when Staff was assigned and retains tenant/session fences',async()=>{
    const d=await fixture('Denied');await management.takeover(d.staff.user.id,d.merchant.id,d.room.id,0,d.ticket.id);
    await admin.merchant.update({where:{id:d.merchant.id},data:{staffPermissions:{'chat.manage':false}}});
    assert.equal((await change(d.staff,d,'return-to-ai',{expectedRevision:1})).status,403);
    assert.equal((await request(d.staff,d,d.room.id)).status,403);
    assert.equal((await change(null,d,'return-to-ai',{expectedRevision:1})).status,401);
    assert.equal((await change(a.owner,d,'return-to-ai',{expectedRevision:1})).status,404);
    assert.equal((await request(d.owner,d,`${b.room.id}/return-to-ai`,{expectedRevision:1})).status,404,'same membership cannot target a foreign room');
    assert.equal((await admin.conversation.findUniqueOrThrow({where:{id:d.room.id}})).status,'HUMAN_ACTIVE');
    assert.equal((await admin.handoverTicket.findUniqueOrThrow({where:{id:d.ticket.id}})).status,'IN_PROGRESS');
  });
  await t.test('old unresolved issue and replayed human event do not loop; only a fresh customer event invokes AI with history',async()=>{
    const d=await fixture('No-loop');process.env.AI_RUNTIME_ENABLED='true';
    await admin.aiSetting.create({data:{merchantId:d.merchant.id,botName:'Test AI',language:'th',aiEnabled:true,aiActivatedAt:new Date()}});
    await management.takeover(d.owner.user.id,d.merchant.id,d.room.id,0,d.ticket.id);
    await management.send(d.owner.user.id,d.merchant.id,d.room.id,'The selected item is black size L',randomUUID());
    const authority=new LocalAiAuthorityService(db,new MerchantAiSettingsService(db,{}));let generations=0,deliveries=0;
    const ai={chat:async job=>{
      generations++;const issued=await authority.issue(job,new Date(Date.now()+30000));
      assert.ok(issued.request.ai_context.conversation_history.some(x=>x.sender_type==='human_agent'&&x.content.includes('black size L')));
      return{request_id:job.eventId,execution_id:issued.request.execution.id,decision:'clarify',route:'clarify',reason_code:'AMBIGUOUS_QUESTION',knowledge_version:null,reply:{text:'Which detail of the selected item would you like?',confidence:0},evidence:[],generation:{provider:'ollama',model:'qwen3.5:9b'}};
    }};
    const webhooks=new LineWebhooksService(db,runtime,ai,{reply:async()=>{deliveries++;return{outcome:'delivered',statusCode:200};}},authority);
    const event=()=>({type:'message',mode:'active',timestamp:Date.now(),source:{type:'user',userId:d.customer.externalUserId},replyToken:'synthetic',webhookEventId:randomUUID(),message:{type:'text',id:randomUUID(),text:'What about the selected item?'}});
    const send=input=>{const raw=Buffer.from(JSON.stringify({destination:d.channel.lineBotUserId,events:[input]}));return webhooks.receive(d.channel.id,createHmac('sha256',d.secret).update(raw).digest('base64'),raw);};
    const old=event();await send(old);assert.equal(generations,0);
    const ticketBefore=await admin.handoverTicket.findUniqueOrThrow({where:{id:d.ticket.id}});
    assert.equal((await change(d.staff,d,'return-to-ai',{expectedRevision:1})).status,201);
    await send(old);
    await management.detail(d.staff.user.id,d.merchant.id,d.room.id);await management.issues(d.staff.user.id,d.merchant.id,'all',1,15);
    assert.equal(generations,0);assert.equal(deliveries,0,'return, reads and old event replay are silent');
    const fresh=event();await send(fresh);await send(fresh);
    assert.equal(generations,1);assert.equal(deliveries,1);
    assert.equal((await admin.conversation.findUniqueOrThrow({where:{id:d.room.id}})).status,'AI_ACTIVE');
    assert.deepEqual(await admin.handoverTicket.findUniqueOrThrow({where:{id:d.ticket.id}}),ticketBefore);
    assert.equal(await admin.handoverTicket.count({where:{merchantId:d.merchant.id}}),1);
    assert.equal(await admin.message.count({where:{conversationId:d.room.id,senderType:'AI'}}),1);
  });
});
