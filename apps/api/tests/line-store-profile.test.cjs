const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { NotFoundException, ForbiddenException } = require('@nestjs/common');
const { LineProviderAdapter, InvalidLineCredentials } = require('../dist/modules/merchant-line/line-provider.adapter');
const { MerchantLineService } = require('../dist/modules/merchant-line/merchant-line.service');
const { MerchantLineGuard } = require('../dist/modules/merchant-line/merchant-line.guard');

const botUserId = 'U' + 'a'.repeat(32);
const bot = { userId: botUserId, basicId: '@testoa', displayName: 'Verified OA', pictureUrl: 'https://profile.line-scdn.net/test' };
test('bot info is server-side, bounded, sanitized and restricted to trusted images', async t => {
  const old = process.env.LINE_CREDENTIAL_VERIFICATION_ENABLED;
  t.after(() => { if (old === undefined) delete process.env.LINE_CREDENTIAL_VERIFICATION_ENABLED; else process.env.LINE_CREDENTIAL_VERIFICATION_ENABLED = old; });
  process.env.LINE_CREDENTIAL_VERIFICATION_ENABLED = 'true';
  const calls = [];
  const provider = new LineProviderAdapter(async (url, init) => { calls.push({ url, init }); return Response.json(bot); });
  assert.deepEqual(await provider.botProfile('synthetic-private-token'), { botUserId, basicId: '@testoa', displayName: 'Verified OA', pictureUrl: bot.pictureUrl });
  assert.equal(calls[0].url, 'https://api.line.me/v2/bot/info');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer synthetic-private-token');
  assert.equal(calls[0].init.redirect, 'error'); assert.equal(calls[0].init.cache, 'no-store');
  assert.ok(calls[0].init.signal);
  for (const pictureUrl of ['javascript:alert(1)', 'http://profile.line-scdn.net/x', 'https://profile.line-scdn.net.evil.invalid/x', 'https://user:pass@profile.line-scdn.net/x']) {
    const value = await new LineProviderAdapter(async () => Response.json({ ...bot, pictureUrl })).botProfile('private');
    assert.equal(value.pictureUrl, null);
  }
  for (const value of [{ ...bot, userId: 'other' }, { ...bot, displayName: '' }, { ...bot, displayName: 'x'.repeat(256) }])
    await assert.rejects(new LineProviderAdapter(async () => Response.json(value)).botProfile('private'), InvalidLineCredentials);
  for (const status of [401, 403, 429, 500]) {
    await assert.rejects(new LineProviderAdapter(async () => new Response('private-provider-body', { status })).botProfile('private-token'),
      error => !error.message.includes('private') && [400, 503].includes(error.getStatus()));
  }
  await assert.rejects(new LineProviderAdapter(async () => new Response('x'.repeat(17000))).botProfile('private'), InvalidLineCredentials);
  await assert.rejects(new LineProviderAdapter(async () => { throw Error('private-token'); }).botProfile('private'), error => error.getStatus() === 503 && !error.message.includes('private'));
});

function fixture() {
  const userId = randomUUID(), merchantId = randomUUID(), platformId = randomUUID();
  const row = { id: randomUUID(), merchantId, platformId, externalChannelId: '7000000001', channelName: 'LINE Official Account',
    status: 'CONNECTED', isConnected: true, credentialRevision: 4, lineBotUserId: botUserId, lineClaimedAt: new Date(),
    credentialsVerifiedAt: new Date(), webhookVerifiedAt: new Date(), accessTokenEncrypted: 'private-ciphertext', channelSecretEncrypted: 'private-secret',
    lineBasicId: null, lineProfilePictureUrl: null, lineProfileUpdatedAt: null, lineProfileRefreshAfter: null };
  let allowed = true, staff = false, calls = 0, decryptions = 0;
  const writes = [];
  const matches = (where) => Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some(matches);
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('notIn' in value) return !value.notIn.includes(row[key]);
      if ('lte' in value) return row[key] !== null && row[key] <= value.lte;
    }
    return value instanceof Date ? row[key]?.getTime() === value.getTime() : row[key] === value;
  });
  const db = { $queryRawUnsafe: async () => [{ id: platformId, status: 'active' }], channel: {
    findFirst: async ({ where }) => matches(where) ? structuredClone(row) : null,
    updateMany: async ({ where, data }) => {
      assert.equal(where.merchantId, merchantId); assert.equal(where.id, row.id); assert.equal(where.credentialRevision, 4);
      writes.push({ where, data }); if (!matches(where)) return { count: 0 };
      Object.assign(row, data); return { count: 1 };
    },
  } };
  db.$transaction = action => action(db);
  const ownership = { authorize: async (user, merchant, write) => {
    if (!allowed || user !== userId || merchant !== merchantId) throw new NotFoundException();
    if (write && staff) throw new ForbiddenException();
  } };
  const cipher = { decrypt: (_value, context) => { decryptions++; assert.deepEqual(context, { merchantId, channelId: row.id, field: 'channelAccessToken' }); return 'private-token'; } };
  let behavior = async () => ({ botUserId, displayName: 'Verified OA', basicId: '@testoa', pictureUrl: bot.pictureUrl });
  const provider = { botProfile: async token => { calls++; assert.equal(token, 'private-token'); return behavior(); } };
  const service = new MerchantLineService(db, ownership, cipher, provider);
  return { userId, merchantId, row, writes, service, ownership,
    calls: () => calls, decryptions: () => decryptions,
    revoke: () => { allowed = false; }, staff: () => { staff = true; }, behavior: value => { behavior = value; } };
}
test('existing connected OA is synchronized once and cached without returning credentials', async () => {
  const f = fixture();
  const result = await f.service.profile(f.userId, f.merchantId);
  assert.equal(result.displayName, 'Verified OA'); assert.equal(result.pictureUrl, bot.pictureUrl);
  assert.equal(result.merchantId, f.merchantId); assert.equal(result.channelId, f.row.id);
  assert.deepEqual(Object.keys(result).sort(), ['merchantId', 'channelId', 'displayName', 'pictureUrl', 'basicId', 'updatedAt'].sort());
  assert.doesNotMatch(JSON.stringify(result), /private|Encrypted|credentialRevision/);
  assert.equal(f.row.channelName, 'Verified OA'); assert.equal(f.row.credentialRevision, 4);
  await f.service.profile(f.userId, f.merchantId); assert.equal(f.calls(), 1); assert.equal(f.decryptions(), 1);
});
test('temporary failures and invalid tokens preserve cached profile with bounded retry', async () => {
  for (const error of [new InvalidLineCredentials(), new Error('private-provider-body')]) {
    const f = fixture(); Object.assign(f.row, { channelName: 'Cached OA', lineProfileUpdatedAt: new Date(), lineProfilePictureUrl: bot.pictureUrl });
    f.behavior(async () => { throw error; });
    const result = await f.service.profile(f.userId, f.merchantId);
    assert.equal(result.displayName, 'Cached OA'); assert.equal(result.pictureUrl, bot.pictureUrl);
    assert.ok(f.row.lineProfileRefreshAfter > new Date());
    await f.service.profile(f.userId, f.merchantId); assert.equal(f.calls(), 1);
  }
});
test('unconnected/unverified stores fall back without calling or decrypting LINE', async () => {
  for (const state of [{ status: 'DISCONNECTED' }, { status: 'CONFIGURED' }, { webhookVerifiedAt: null }, { isConnected: false }]) {
    const f = fixture(); Object.assign(f.row, { channelName: 'Cached OA', lineProfileUpdatedAt: new Date(), ...state });
    assert.equal((await f.service.profile(f.userId, f.merchantId)).displayName, null);
    assert.equal(f.calls(), 0); assert.equal(f.decryptions(), 0);
  }
});
test('cross-tenant and revoked memberships fail before accessing credentials', async () => {
  const f = fixture();
  await assert.rejects(f.service.profile(f.userId, randomUUID()), error => error.getStatus() === 404);
  await assert.rejects(f.service.profile(randomUUID(), f.merchantId), error => error.getStatus() === 404);
  assert.equal(f.calls(), 0); assert.equal(f.decryptions(), 0);
});
test('authorized Staff can read cache without receiving Owner write permission', async () => {
  const f = fixture(); f.staff();
  assert.equal((await f.service.profile(f.userId, f.merchantId)).displayName, 'Verified OA');
  await assert.rejects(f.ownership.authorize(f.userId, f.merchantId, true), error => error.getStatus() === 403);
  const guard = new MerchantLineGuard({ profile: async () => ({ user: { id: f.userId } }) }, f.ownership);
  const request = { method: 'GET', params: { merchantId: f.merchantId }, headers: {} };
  const context = { switchToHttp: () => ({ getRequest: () => request }) };
  assert.equal(await guard.canActivate(context), true);
  request.method = 'PUT';
  await assert.rejects(guard.canActivate(context));
});
test('provider bot mismatch cannot overwrite cached store identity', async () => {
  const f = fixture(); f.behavior(async () => ({ botUserId: 'U' + 'b'.repeat(32), displayName: 'Wrong OA', basicId: null, pictureUrl: null }));
  assert.equal((await f.service.profile(f.userId, f.merchantId)).displayName, null);
  assert.equal(f.row.channelName, 'LINE Official Account');
});
test('rotation, disconnect and revoked access during provider I/O fence stale results', async () => {
  for (const change of [f => { f.row.credentialRevision++; }, f => { f.row.status = 'DISCONNECTED'; }, f => f.revoke()]) {
    const f = fixture(); f.behavior(async () => { change(f); return { botUserId, displayName: 'Stale', basicId: null, pictureUrl: null }; });
    try { const result = await f.service.profile(f.userId, f.merchantId); assert.equal(result.displayName, null); }
    catch (error) { assert.equal(error.getStatus(), 404); }
    assert.equal(f.row.channelName, 'LINE Official Account');
  }
});
test('concurrent sidebar reads share the persisted refresh lease', async () => {
  const f = fixture(); let release;
  f.behavior(() => new Promise(resolve => { release = () => resolve({ botUserId, displayName: 'OA', basicId: null, pictureUrl: null }); }));
  const first = f.service.profile(f.userId, f.merchantId);
  while (!release) await new Promise(resolve => setImmediate(resolve));
  await f.service.profile(f.userId, f.merchantId); assert.equal(f.calls(), 1);
  release(); await first; assert.equal(f.calls(), 1);
});
