const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { MerchantLineService } = require('../dist/modules/merchant-line/merchant-line.service');
const { StoreInformationService } = require('../dist/modules/store-information/store-information.service');
const { CredentialCipherService } = require('../dist/security/credential-cipher.service');

test('OA profile: real PostgreSQL tenant isolation, cache lease, Staff access and disconnect fencing', async t => {
  const value = process.env.CHATTO_PROFILE_TEST_DATABASE_URL;
  assert.equal(process.env.CHATTO_PROFILE_TEST_DATABASE_CONFIRMED, '1');
  const url = new URL(value);
  assert.equal(url.hostname, '127.0.0.1'); assert.equal(url.pathname, '/chatto_sidebar_test');
  const prisma = new PrismaClient({ datasources: { db: { url: value } } });
  t.after(async () => { await prisma.$disconnect(); });
  process.env.LINE_CREDENTIAL_ACTIVE_KEY_ID = 'profile-test';
  process.env.LINE_CREDENTIAL_KEYRING = JSON.stringify({ 'profile-test': randomBytes(32).toString('base64') });
  const cipher = new CredentialCipherService();
  const ownership = new StoreInformationService(prisma, {});
  const ownerRole = await prisma.role.create({ data: { name: 'Owner', status: 'active' } });
  const staffRole = await prisma.role.create({ data: { name: 'Staff', status: 'active' } });
  const platform = await prisma.platform.findUniqueOrThrow({ where: { code: 'line' } });
  async function store(label) {
    const user = await prisma.user.create({ data: { name: label, globalRole: 'merchant_user' } });
    const merchant = await prisma.merchant.create({ data: { shopName: label, slug: randomUUID() } });
    await prisma.merchantUser.create({ data: { userId: user.id, merchantId: merchant.id, roleId: ownerRole.id } });
    const channelId = randomUUID(), botUserId = 'U' + randomBytes(16).toString('hex');
    const token = 'synthetic-token-' + channelId;
    const channel = await prisma.channel.create({ data: {
      id: channelId, merchantId: merchant.id, platformId: platform.id, channelName: label,
      externalChannelId: String(Date.now()) + (label === 'A' ? '1' : '2'),
      status: 'CONNECTED', isConnected: true, credentialRevision: 1, lineClaimedAt: new Date(), lineBotUserId: botUserId,
      credentialsVerifiedAt: new Date(), webhookVerifiedAt: new Date(),
      accessTokenEncrypted: cipher.encrypt(token, { merchantId: merchant.id, channelId, field: 'channelAccessToken' }),
      channelSecretEncrypted: cipher.encrypt('a'.repeat(32), { merchantId: merchant.id, channelId, field: 'channelSecret' }),
    } });
    return { user, merchant, channel, token, botUserId };
  }
  const a = await store('A'), b = await store('B');
  const staff = await prisma.user.create({ data: { name: 'Staff', globalRole: 'merchant_user' } });
  await prisma.merchantUser.create({ data: { userId: staff.id, merchantId: a.merchant.id, roleId: staffRole.id } });
  let calls = 0, behavior;
  const provider = { botProfile: async token => { calls++; if (behavior) return behavior(token);
    const store = [a, b].find(s => s.token === token); assert.ok(store);
    return { botUserId: store.botUserId, displayName: 'OA ' + store.merchant.shopName, basicId: '@test', pictureUrl: null };
  } };
  const service = new MerchantLineService(prisma, ownership, cipher, provider);
  const read = (who, store) => service.profile(who.id, store.merchant.id);
  const results = await Promise.all(Array.from({ length: 5 }, () => read(a.user, a)));
  assert.equal(calls, 1); assert.ok(results.every(r => r.merchantId === a.merchant.id && (!r.displayName || r.displayName === 'OA A')));
  assert.equal((await read(a.user, a)).displayName, 'OA A');
  assert.equal((await read(b.user, b)).displayName, 'OA B');
  assert.equal((await read(staff, a)).displayName, 'OA A');
  await assert.rejects(read(staff, b), error => error.getStatus() === 404);
  await assert.rejects(read(a.user, b), error => error.getStatus() === 404);
  await assert.rejects(service.disconnect(staff.id, a.merchant.id, a.channel.id, 1), error => error.getStatus() === 403);
  assert.equal(calls, 2);
  await prisma.channel.update({ where: { id: a.channel.id }, data: { lineProfileRefreshAfter: null } });
  behavior = async () => { throw Error('private-provider-response'); };
  assert.equal((await read(a.user, a)).displayName, 'OA A');
  await prisma.channel.update({ where: { id: a.channel.id }, data: { lineProfileRefreshAfter: null } });
  let release, started;
  const waiting = new Promise(resolve => { started = resolve; });
  behavior = () => new Promise(resolve => { release = () => resolve({ botUserId: a.botUserId, displayName: 'Stale OA', basicId: null, pictureUrl: null }); started(); });
  const pending = read(a.user, a); await waiting;
  await service.disconnect(a.user.id, a.merchant.id, a.channel.id, 1);
  release(); assert.equal((await pending).displayName, null);
  const disconnected = await prisma.channel.findUniqueOrThrow({ where: { id: a.channel.id } });
  assert.equal(disconnected.lineProfileUpdatedAt, null); assert.equal(disconnected.accessTokenEncrypted, null);
});
