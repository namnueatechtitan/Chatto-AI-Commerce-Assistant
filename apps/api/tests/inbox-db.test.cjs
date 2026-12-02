// Runs only against the explicitly named disposable PostgreSQL container, never .env/DATABASE_URL.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { randomBytes, randomUUID, createHmac, createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { PrismaClient } = require('@prisma/client');
const { Module } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { PrismaService } = require('../dist/prisma/prisma.service');
const { AuthSessionService } = require('../dist/auth/auth-session.service');
const { MerchantsService } = require('../dist/modules/merchants.module');
const { ConversationsService } = require('../dist/modules/conversations/conversations.service');
const { ConversationsController } = require('../dist/modules/conversations/conversations.controller');
const { CredentialCipherService } = require('../dist/security/credential-cipher.service');
const { LineCustomerProfileService } = require('../dist/modules/line-profiles/line-customer-profile.service');
const { LineProfileUnavailable } = require('../dist/modules/merchant-line/line-provider.adapter');
const { LineChannelRuntimeService } = require('../dist/modules/line-webhooks/line-channel-runtime.service');
const { LineWebhooksService } = require('../dist/modules/line-webhooks/line-webhooks.service');
const { LineWebhooksController } = require('../dist/modules/line-webhooks/line-webhooks.controller');
const password = fs.readFileSync('/run/chatto-admin/postgres-password', 'utf8').trim();
const url = name => `postgresql://postgres:${encodeURIComponent(password)}@chatto-inbox-db-test:5432/${name}`;
const digest = value => createHash('sha256').update(JSON.stringify(value, (_, item) => typeof item === 'bigint' ? String(item) : item)).digest('hex');
const root = path.resolve(__dirname, '..'), latest = '20261202000100_conversation_inbox_profiles';
const query = { search: '', limit: 50 };

test('inbox: disposable migration rehearsal, signed webhooks, pagination, profiles and tenant isolation', async t => {
  assert.equal(process.env.CHATTO_INBOX_TEST_CONFIRMED, '1');
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'chatto-inbox-'));
  const migrationPath = path.join(temporary, 'migrations');
  fs.mkdirSync(migrationPath);
  fs.copyFileSync(path.join(root, 'prisma/schema.prisma'), path.join(temporary, 'schema.prisma'));
  fs.copyFileSync(path.join(root, 'prisma/migrations/migration_lock.toml'), path.join(migrationPath, 'migration_lock.toml'));
  const migrations = fs.readdirSync(path.join(root, 'prisma/migrations')).filter(name => fs.existsSync(path.join(root, 'prisma/migrations', name, 'migration.sql'))).sort();
  for (const name of migrations.filter(name => name !== latest)) fs.cpSync(path.join(root, 'prisma/migrations', name), path.join(migrationPath, name), { recursive: true });
  const nonce = randomBytes(6).toString('hex'), upgraded = 'chatto_inbox_upgrade_' + nonce, fresh = 'chatto_inbox_fresh_' + nonce;
  const admin = new PrismaClient({ datasourceUrl: url('chatto_inbox_test') });
  const db = new PrismaClient({ datasourceUrl: url(upgraded) });
  let app;
  t.after(async () => {
    await app?.close(); await db.$disconnect(); await admin.$disconnect();
    assert.equal(path.dirname(temporary), os.tmpdir());
    fs.rmSync(temporary, { recursive: true, force: true });
  });
  for (const name of [upgraded, fresh]) { assert.match(name, /^chatto_inbox_(upgrade|fresh)_[0-9a-f]+$/); await admin.$executeRawUnsafe(`CREATE DATABASE "${name}"`); }
  const migrate = name => {
    assert.ok([upgraded, fresh].includes(name));
    const result = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy', '--schema', path.join(temporary, 'schema.prisma')], {
      env: { ...process.env, DATABASE_URL: url(name), CHECKPOINT_DISABLE: '1' }, encoding: 'utf8', maxBuffer: 2 * 1024 * 1024,
    });
    if (result.status !== 0) throw new Error('Disposable migration failed: ' + (result.stdout + result.stderr).replaceAll(password, '[redacted]'));
  };
  migrate(upgraded);
  process.env.LINE_CREDENTIAL_ACTIVE_KEY_ID = 'inbox-test';
  process.env.LINE_CREDENTIAL_KEYRING = JSON.stringify({ 'inbox-test': randomBytes(32).toString('base64') });
  process.env.LINE_REPLY_ENABLED = 'false'; process.env.AI_RUNTIME_ENABLED = 'false';
  const cipher = new CredentialCipherService(), sessions = new AuthSessionService(db), merchants = new MerchantsService(db);
  const role = await db.role.create({ data: { name: 'Owner', status: 'active' } });
  const platform = await db.platform.upsert({ where: { code: 'line' }, update: {}, create: { code: 'line', name: 'LINE', status: 'active' } });
  let channelNumber = 8100000000;
  async function channel(merchantId, status = 'CONNECTED') {
    const id = randomUUID(), secret = randomBytes(16).toString('hex'), token = 'synthetic-inbox-token-' + channelNumber++;
    const context = { merchantId, channelId: id };
    const row = await db.channel.create({ data: { id, merchantId, platformId: platform.id, channelName: 'Test LINE',
      externalChannelId: String(channelNumber), status, isConnected: status === 'CONNECTED', credentialRevision: 1,
      credentialsVerifiedAt: new Date(), webhookVerifiedAt: new Date(), lineClaimedAt: status === 'CONNECTED' ? new Date() : null, lineBotUserId: 'U' + randomBytes(16).toString('hex'),
      channelSecretEncrypted: cipher.encrypt(secret, { ...context, field: 'channelSecret' }),
      accessTokenEncrypted: cipher.encrypt(token, { ...context, field: 'channelAccessToken' }),
    } });
    return { ...row, secret, token };
  }
  async function tenant(label) {
    const merchant = await db.merchant.create({ data: { shopName: label, slug: randomUUID(), status: 'TRIAL' } });
    const user = await db.user.create({ data: { name: label, globalRole: 'merchant_user' } });
    await db.merchantUser.create({ data: { merchantId: merchant.id, userId: user.id, roleId: role.id } });
    return { merchant, user, channel: await channel(merchant.id), session: await sessions.create(user.id) };
  }
  const a = await tenant('Inbox A'), b = await tenant('Inbox B');
  const oldCustomer = { id: randomUUID() };
  // Use the old SQL shape before migration; the generated new client inserts new defaults.
  await db.$executeRaw`INSERT INTO customers(id,merchant_id,channel_id,external_user_id,created_at,updated_at)
    VALUES (${oldCustomer.id}::uuid,${a.merchant.id}::uuid,${a.channel.id}::uuid,${'U' + 'f'.repeat(32)},now(),now())`;
  const oldRooms = [];
  for (const [i, status] of ['CLOSED', 'AI_ACTIVE', 'HANDOVER_REQUESTED'].entries()) {
    const room = await db.conversation.create({ data: { merchantId: a.merchant.id, channelId: a.channel.id, customerId: oldCustomer.id, status }, select: { id: true } });
    oldRooms.push(room);
    await db.message.create({ data: { merchantId: a.merchant.id, conversationId: room.id, senderType: 'CUSTOMER', messageType: 'TEXT', content: 'legacy-' + i, createdAt: new Date(1700000000000 + i * 1000) } });
  }
  const legacyInbound = await db.message.findFirst({ where: { conversationId: oldRooms[0].id } });
  await db.aiExecution.create({ data: { merchantId: a.merchant.id, requestId: 'legacy-execution', purpose: 'chat_line',
    requestDigest: 'a'.repeat(64), capabilityHash: 'b'.repeat(64), policyIdentity: 'c'.repeat(64), policyRevision: 1n,
    allowedOperations: ['execution.checkpoint'], responseClass: 'merchant_qa', channelId: a.channel.id, customerId: oldCustomer.id,
    conversationId: oldRooms[0].id, inboundMessageId: legacyInbound.id, activationEpoch: new Date(), credentialRevision: 1,
    workDeadline: new Date(Date.now() + 60000), decisionDeadline: new Date(Date.now() + 62000), deliveryDeadline: new Date(Date.now() + 68000),
    decisionState: 'pending', deliveryState: 'unreserved', runtimeId: 'test-inbox', runtimeEpoch: randomUUID(),
  } });
  const beforeMessages = digest(await db.message.findMany({ orderBy: { id: 'asc' } }));
  const beforeExecutions = digest(await db.aiExecution.findMany({ orderBy: { id: 'asc' } }));
  fs.cpSync(path.join(root, 'prisma/migrations', latest), path.join(migrationPath, latest), { recursive: true });

  await t.test('upgrade + fresh + repeat deploy preserve message IDs/timestamps and immutable AI executions', async () => {
    migrate(upgraded); migrate(upgraded); migrate(fresh); migrate(fresh);
    assert.equal(digest(await db.message.findMany({ orderBy: { id: 'asc' } })), beforeMessages);
    assert.equal(digest(await db.aiExecution.findMany({ orderBy: { id: 'asc' } })), beforeExecutions);
    assert.equal(await db.conversation.count({ where: { customerId: oldCustomer.id, mainConversationId: null } }), 1);
    const main = await db.conversation.findFirst({ where: { customerId: oldCustomer.id, mainConversationId: null } });
    assert.equal(main.id, oldRooms[2].id); assert.equal(main.status, 'HANDOVER_REQUESTED');
  });
  const service = new ConversationsService(db, merchants);
  const runtime = new LineChannelRuntimeService(db, cipher);
  let aiCalls = 0, replyCalls = 0, profileCalls = 0, profileMode = 'success';
  const profileProvider = { customerProfile: async token => {
    profileCalls++; assert.ok([a.channel.token, b.channel.token].includes(token));
    if (profileMode === 'fail') throw new LineProfileUnavailable(429);
    return { displayName: 'Actual fixture profile ' + profileCalls, pictureUrl: profileMode === 'no-picture' ? null : 'https://profile.line-scdn.net/test' };
  } };
  const profiles = new LineCustomerProfileService(db, cipher, profileProvider);
  t.after(() => profiles.onModuleDestroy());
  const authority = { fail: async () => {}, reserve: async () => true, deliverable: async () => true, delivery: async () => {} };
  const webhooks = new LineWebhooksService(db, runtime, { chat: async () => {
    aiCalls++; return { request_id: 'fixture-request', execution_id: randomUUID(), decision: 'answer', route: 'fixture', generation: {}, reply: { text: 'stored AI reply' } };
  } }, { reply: async () => { replyCalls++; return { outcome: 'delivered', statusCode: 200 }; } }, authority);
  class TestModule {}
  Module({ controllers: [ConversationsController, LineWebhooksController], providers: [
    { provide: ConversationsService, useValue: service }, { provide: AuthSessionService, useValue: sessions },
    { provide: LineWebhooksService, useValue: webhooks }, { provide: PrismaService, useValue: db },
  ] })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false, rawBody: true });
  await app.listen(0, '0.0.0.0'); const base = 'http://127.0.0.1:' + app.getHttpServer().address().port;
  const get = (who, route) => fetch(base + route, { headers: who ? { Cookie: 'chatto_session=' + who.session } : {} });
  const events = (number, userId = 'U' + '1'.repeat(32), timestamp = 1700100000000 + number * 1000) => ({ type: 'message', timestamp,
    webhookEventId: 'inbox-' + number, replyToken: 'fixture-reply-' + number, source: { type: 'user', userId },
    message: { type: 'text', id: 'inbox-message-' + number, text: 'message ' + number } });
  const send = async (who, event, signature) => {
    const raw = JSON.stringify({ destination: who.channel.lineBotUserId, events: [event] });
    return fetch(base + '/webhooks/line/' + who.channel.id, { method: 'POST', body: raw,
      headers: { 'Content-Type': 'application/json', 'x-line-signature': signature ?? createHmac('sha256', who.channel.secret).update(raw).digest('base64') } });
  };
  let room;
  await t.test('10 concurrent messages -> one main room; duplicate/redelivery/out-of-order keep exact counts and latest time', async () => {
    const responses = await Promise.all(Array.from({ length: 10 }, (_, index) => send(a, events(index + 1))));
    for (const response of responses) assert.equal(response.status, 200);
    const customer = await db.customer.findUnique({ where: { channelId_externalUserId: { channelId: a.channel.id, externalUserId: events(1).source.userId } } });
    assert.equal(await db.conversation.count({ where: { customerId: customer.id } }), 1);
    room = await db.conversation.findFirst({ where: { customerId: customer.id } });
    assert.equal(await db.message.count({ where: { conversationId: room.id } }), 10);
    assert.equal((await send(a, events(1))).status, 200);
    assert.equal((await send(a, { ...events(1), webhookEventId: 'new-event-same-message' })).status, 200);
    assert.equal(await db.message.count({ where: { conversationId: room.id } }), 10);
    assert.equal(room.lastMessageAt.toISOString(), new Date(events(10).timestamp).toISOString());
    const page = await service.list(a.user.id, a.merchant.id, { ...query, search: 'message' });
    assert.equal(page.items.length, 1); assert.equal(page.items[0].lastMessage.content, 'message 10');
    assert.equal((await send(a, events(11, undefined, events(1).timestamp - 1000))).status, 200);
    assert.equal((await db.conversation.findUnique({ where: { id: room.id } })).lastMessageAt.toISOString(), room.lastMessageAt.toISOString());
  });
  await t.test('two customers, same user in another merchant/channel, and IDOR remain isolated', async () => {
    assert.equal((await send(a, events(20, 'U' + '2'.repeat(32)))).status, 200);
    assert.equal((await send(b, events(1))).status, 200);
    // Existing architecture allows one active LINE channel per merchant. Historical
    // disconnected channels remain separate identities and cannot receive webhooks.
    const otherChannel = await channel(a.merchant.id, 'DISCONNECTED');
    const otherCustomer = await db.customer.create({ data: { merchantId: a.merchant.id, channelId: otherChannel.id, externalUserId: events(1).source.userId } });
    const otherRoom = await db.conversation.create({ data: { merchantId: a.merchant.id, channelId: otherChannel.id, customerId: otherCustomer.id } });
    await db.message.create({ data: { merchantId: a.merchant.id, conversationId: otherRoom.id, senderType: 'CUSTOMER', messageType: 'TEXT', content: 'separate old channel' } });
    assert.notEqual(otherCustomer.id, room.customerId);
    assert.equal((await send({ ...a, channel: otherChannel }, events(1))).status, 404);
    assert.equal((await service.list(a.user.id, a.merchant.id, { ...query, channelId: otherChannel.id })).items.length, 1);
    assert.equal((await service.list(b.user.id, b.merchant.id, query)).items.length, 1);
    assert.equal((await get(b, `/conversations/${room.id}/messages?merchantId=${b.merchant.id}`)).status, 404);
    assert.equal((await get(b, `/conversations?merchantId=${a.merchant.id}`)).status, 404);
    for (const route of ['/conversations', `/conversations/${room.id}/messages`, '/conversations?merchantId=invalid']) assert.equal((await get(null, route)).status, 401);
    assert.equal((await send(a, events(999), 'invalid')).status, 401);
  });
  await t.test('list/history pagination, historical aliases, search and safe response fields', async () => {
    const list = await service.list(a.user.id, a.merchant.id, { ...query, limit: 1 });
    assert.ok(list.nextCursor);
    const next = await service.list(a.user.id, a.merchant.id, { ...query, limit: 1, cursor: list.nextCursor });
    assert.notEqual(list.items[0].conversationId, next.items[0].conversationId);
    await assert.rejects(service.list(a.user.id, a.merchant.id, { ...query, cursor: list.nextCursor, search: 'changed' }), /Invalid inbox cursor/);
    const history = await service.history(a.user.id, a.merchant.id, room.id, { limit: 3 });
    const older = await service.history(a.user.id, a.merchant.id, room.id, { limit: 50, cursor: history.nextCursor });
    assert.equal(history.items.length + older.items.length, 11);
    const joined = [...older.items, ...history.items];
    assert.equal(new Set(joined.map(message => message.id)).size, 11);
    assert.deepEqual(joined.map(message => message.timestamp), joined.map(message => message.timestamp).sort());
    const legacy = await service.history(a.user.id, a.merchant.id, oldRooms[0].id, { limit: 50 });
    assert.equal(legacy.conversationId, oldRooms[2].id); assert.equal(legacy.items.length, 3);
    assert.equal((await service.list(a.user.id, a.merchant.id, { ...query, search: 'legacy-0' })).items.length, 1);
    const response = await get(a, `/conversations/${room.id}/messages?merchantId=${a.merchant.id}`);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const body = JSON.stringify(await response.json());
    for (const sensitive of ['accessToken', 'channelSecret', 'synthetic-inbox-token', 'externalUserId', events(1).source.userId]) assert.ok(!body.includes(sensitive));
    assert.equal((await get(a, `/conversations?merchantId=${a.merchant.id}&limit=99`)).status, 400);
  });
  await t.test('database enforces one canonical room and rejects cross-tenant / cross-channel grouping', async () => {
    await assert.rejects(db.conversation.create({ data: { merchantId: room.merchantId, channelId: room.channelId, customerId: room.customerId } }));
    const foreign = await db.conversation.findFirst({ where: { merchantId: b.merchant.id } });
    await assert.rejects(db.conversation.create({ data: { merchantId: room.merchantId, channelId: room.channelId, customerId: room.customerId, mainConversationId: foreign.id } }));
    await assert.rejects(db.conversation.update({ where: { id: oldRooms[0].id }, data: { mainConversationId: oldRooms[1].id } }));
  });
  await t.test('profile cache: channel token, concurrent claim, 24h TTL, refresh, optional image and failure backoff preserve old data', async () => {
    const identity = { merchantId: room.merchantId, channelId: room.channelId, customerId: room.customerId };
    await Promise.all([profiles.refresh(identity), profiles.refresh(identity)]);
    assert.equal(profileCalls, 1);
    let customer = await db.customer.findUnique({ where: { id: room.customerId } });
    assert.ok(customer.profileUpdatedAt); assert.ok(customer.profileRefreshAfter - customer.profileUpdatedAt === 86400000);
    await profiles.refresh(identity); assert.equal(profileCalls, 1);
    await db.customer.update({ where: { id: room.customerId }, data: { profileRefreshAfter: new Date(0) } });
    profileMode = 'no-picture'; await profiles.refresh(identity); assert.equal(profileCalls, 2);
    customer = await db.customer.findUnique({ where: { id: room.customerId } }); assert.equal(customer.profilePictureUrl, null);
    await db.customer.update({ where: { id: room.customerId }, data: { profileRefreshAfter: new Date(0) } });
    profileMode = 'fail'; await profiles.refresh(identity); await profiles.refresh(identity);
    assert.equal(profileCalls, 3);
    const failed = await db.customer.findUnique({ where: { id: room.customerId } });
    assert.equal(failed.displayName, customer.displayName); assert.equal(failed.profileRefreshFailures, 1);
    assert.ok(failed.profileRefreshAfter.getTime() > Date.now() + 800000);
    const calls = profileCalls; await profiles.refresh({ ...identity, merchantId: b.merchant.id }); assert.equal(profileCalls, calls);
  });
  await t.test('profile outage never blocks signed ingestion / AI reply; delivery states and human hold persist', async () => {
    await db.aiSetting.create({ data: { merchantId: a.merchant.id, botName: 'Test AI', language: 'th', aiEnabled: true, aiActivatedAt: new Date() } });
    process.env.LINE_REPLY_ENABLED = 'true'; process.env.AI_RUNTIME_ENABLED = 'true';
    // An unresolved profile promise makes an accidental await detectable.
    let releaseProfile;
    const delayed = new LineCustomerProfileService(db, cipher, { customerProfile: () => new Promise(resolve => { releaseProfile = resolve; }) });
    webhooks.profiles = delayed;
    await db.customer.update({ where: { id: room.customerId }, data: { profileRefreshAfter: new Date(0) } });
    const response = await Promise.race([send(a, events(30)), new Promise((_, reject) => setTimeout(() => reject(new Error('Profile blocked ingestion')), 2000))]);
    assert.equal(response.status, 200); assert.equal(aiCalls, 1); assert.equal(replyCalls, 1);
    await new Promise(resolve => setTimeout(resolve, 50));
    releaseProfile?.({ displayName: 'Fixture refreshed', pictureUrl: null }); delayed.onModuleDestroy();
    const ai = await db.message.findFirst({ where: { conversationId: room.id, senderType: 'AI' } });
    assert.equal(ai.metadata.line.delivery, 'delivered');
    const history = await service.history(a.user.id, a.merchant.id, room.id, { limit: 50 });
    assert.ok(history.items.some(message => message.senderType === 'AI' && message.deliveryStatus === 'delivered'));
    await send(a, events(31, 'U' + 'f'.repeat(32))); assert.equal(aiCalls, 1);
    assert.equal((await db.conversation.findUnique({ where: { id: oldRooms[2].id } })).status, 'HANDOVER_REQUESTED');
  });
  await t.test('Staff reads, inactive membership denial, and restricted runtime profile column grants', async () => {
    const staffRole = await db.role.create({ data: { name: 'Staff', status: 'active' } });
    const staff = await db.user.create({ data: { name: 'Test staff', globalRole: 'merchant_user' } });
    const membership = await db.merchantUser.create({ data: { merchantId: a.merchant.id, userId: staff.id, roleId: staffRole.id } });
    assert.ok((await service.list(staff.id, a.merchant.id, query)).items.length);
    await db.merchantUser.update({ where: { id: membership.id }, data: { status: 'INACTIVE' } });
    await assert.rejects(service.history(staff.id, a.merchant.id, room.id, { limit: 50 }), /Merchant not found/);
    const runtimePassword = randomBytes(32).toString('hex');
    await db.$executeRawUnsafe(`CREATE ROLE chatto_api_runtime LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${runtimePassword}'`);
    await db.$executeRawUnsafe(`REVOKE CREATE,TEMPORARY ON DATABASE "${upgraded}" FROM PUBLIC`);
    await db.$executeRawUnsafe('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
    const grants = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'db', 'execute', '--schema', path.join(temporary, 'schema.prisma'),
      '--file', path.join(root, 'prisma/provisioning/api-runtime-grants.sql')], {
      env: { ...process.env, DATABASE_URL: url(upgraded), CHECKPOINT_DISABLE: '1' }, encoding: 'utf8',
    });
    assert.equal(grants.status, 0, 'Reviewed least-privilege grants apply to upgraded schema');
    const restricted = new PrismaClient({ datasourceUrl: `postgresql://chatto_api_runtime:${runtimePassword}@chatto-inbox-db-test:5432/${upgraded}` });
    try {
      const restrictedService = new ConversationsService(restricted, new MerchantsService(restricted));
      assert.ok((await restrictedService.list(a.user.id, a.merchant.id, query)).items.length);
      assert.ok((await restrictedService.history(a.user.id, a.merchant.id, room.id, { limit: 50 })).items.length);
      await db.customer.update({ where: { id: room.customerId }, data: { profileRefreshAfter: new Date(0) } });
      profileMode = 'no-picture';
      await new LineCustomerProfileService(restricted, cipher, profileProvider).refresh({ merchantId: room.merchantId, channelId: room.channelId, customerId: room.customerId });
      await assert.rejects(restricted.customer.update({ where: { id: room.customerId }, data: { externalUserId: 'identity-write-forbidden' } }));
    } finally { await restricted.$disconnect(); }
  });
});
