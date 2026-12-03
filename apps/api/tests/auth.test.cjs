const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { Module, ValidationPipe } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { PrismaClient } = require('@prisma/client');
const { OAuth2Client } = require('google-auth-library');
const { AuthController } = require('../dist/auth/auth.controller');
const { AuthSessionService, publicUserSelect } = require('../dist/auth/auth-session.service');
const { GoogleAuthService } = require('../dist/auth/google-auth.service');
const { LineAuthService } = require('../dist/auth/line-auth.service');
const { MerchantsService, MerchantsController } = require('../dist/modules/merchants.module');
const { OnboardingController } = require('../dist/modules/onboarding/onboarding.controller');
const { OnboardingService } = require('../dist/modules/onboarding/onboarding.service');
const { StoreInformationService } = require('../dist/modules/store-information/store-information.service');

function selectFields(row, select) {
  return Object.fromEntries(Object.entries(select).map(([key, include]) => [
    key, include === true ? row[key] : selectFields(row[key], include.select),
  ]));
}

function oauthAttempts() {
  const rows = [];
  const matches = (row, where) => where.stateHash
    ? row.stateHash === where.stateHash && row.browserHash === where.browserHash && row.expiresAt > where.expiresAt.gt
    : row.expiresAt <= where.expiresAt.lte;
  return {
    create: async ({ data }) => rows.push(data),
    findFirst: async ({ where }) => rows.find(row => matches(row, where)) ?? null,
    deleteMany: async ({ where }) => {
      const previousSize = rows.length;
      for (let index = rows.length - 1; index >= 0; index--) {
        if (matches(rows[index], where)) rows.splice(index, 1);
      }
      return { count: previousSize - rows.length };
    },
  };
}

function inMemoryDatabase() {
  const attempts = { googleOAuthAttempt: oauthAttempts(), lineOAuthAttempt: oauthAttempts() };
  const users = [];
  const sessions = new Map();
  const memberships = [];
  const owner = { id: randomUUID(), name: 'Owner' };
  const database = {
    ...attempts,
    $transaction: work => typeof work === 'function' ? work(database) : Promise.all(work),
    user: {
      findUnique: async ({ where, select }) => {
        const [key, value] = Object.entries(where)[0];
        const row = users.find(user => user[key] === value);
        return row ? selectFields(row, select) : null;
      },
      findFirst: async ({ where }) => users.find(user => user.email?.toLowerCase() === where.email.equals) ?? null,
      update: async ({where,data}) => {const row=users.find(user=>user.id===where.id);Object.assign(row,data);return row;},
      create: async ({ data, select }) => {
        const row = { ...data, id: randomUUID(), status: 'ACTIVE' };
        users.push(row);
        return selectFields(row, select);
      },
    },
    authSession: {
      updateMany:async({where,data})=>{let count=0;for(const [key,row] of sessions)if(key===where.tokenHash){Object.assign(row,data);count++;}return{count};},
      create: async ({ data }) => sessions.set(data.tokenHash, data),
      findUnique: async ({ where }) => {
        const session = sessions.get(where.tokenHash);
        if (!session) return null;
        const user = users.find(row => row.id === session.userId);
        return { ...session, user: selectFields(user, publicUserSelect) };
      },
      deleteMany: async ({ where }) => {
        for (const clause of where.OR ?? [where]) {
          if (clause.tokenHash) sessions.delete(clause.tokenHash);
          else for (const [key, row] of sessions) {
            if (row.expiresAt <= clause.expiresAt.lte) sessions.delete(key);
          }
        }
      },
    },
    role: { findFirst: async () => owner },
    merchant: { create: async ({ data, select }) => {
      const { merchantUsers, ...fields } = data;
      const merchant = { ...fields, id: randomUUID(), status: 'TRIAL', businessCategory: null, operatingHours: null };
      const user = users.find(row => row.id === merchantUsers.create.userId);
      memberships.push({ user, merchant, role: owner, status: 'ACTIVE', userId: user.id, merchantId: merchant.id });
      return selectFields(merchant, select);
    } },
    merchantUser: {
      findMany: async ({ where, select }) => memberships.filter(row => Object.entries(where)
        .every(([key, value]) => key === 'role' ? row.role.name === value.name : row[key] === value))
        .map(row => selectFields(row, select)),
      findUnique: async ({ where, select }) => {
        const row = memberships.find(row => row.userId === where.merchantId_userId.userId && row.merchantId === where.merchantId_userId.merchantId);
        return row ? selectFields(row, select) : null;
      },
    },
  };
  return database;
}

function testDatabase(t) {
  const url = process.env.CHATTO_OAUTH_TEST_DATABASE_URL;
  if (!url) return inMemoryDatabase();
  const parsed = new URL(url);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname));
  assert.match(parsed.pathname, /^\/chatto_(?:[a-z0-9]+_)*test_[a-z0-9_]+$/);
  const prisma = new PrismaClient({ datasources: { db: { url } } });
  t.after(() => prisma.$disconnect());
  return prisma;
}

function setEnvironment(t, values) {
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test('Google and LINE create separate accounts with isolated merchant access and reusable sign-in', async (t) => {
  const webOrigin = 'http://127.0.0.1:3000';
  setEnvironment(t, {
    WEB_URL: webOrigin,
    GOOGLE_CLIENT_ID: 'fixture-google', GOOGLE_CLIENT_SECRET: 'fixture-google-secret',
    GOOGLE_REDIRECT_URI: `${webOrigin}/api/auth/google/callback`,
    LINE_LOGIN_CHANNEL_ID: '1234567890', LINE_LOGIN_CHANNEL_SECRET: 'fixture-line-secret',
    LINE_LOGIN_REDIRECT_URI: `${webOrigin}/api/auth/line/callback`,
  });
  const database = testDatabase(t);
  const sessions = new AuthSessionService(database);
  const merchants = new MerchantsService(database);
  const postgres = database instanceof PrismaClient;
  t.diagnostic(postgres ? 'Using migrated disposable PostgreSQL' : 'Using in-memory persistence fixture');
  class TestModule {}
  Module({ controllers: [AuthController, MerchantsController, ...(postgres ? [OnboardingController] : [])], providers: [
    { provide: AuthSessionService, useValue: sessions },
    { provide: MerchantsService, useValue: merchants },
    { provide: GoogleAuthService, useValue: new GoogleAuthService(database) },
    { provide: LineAuthService, useValue: new LineAuthService(database) },
    { provide: OnboardingService, useValue: new OnboardingService(database, merchants) },
    { provide: StoreInformationService, useValue: new StoreInformationService(database, merchants) },
  ] })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false });
  t.after(() => app.close());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  await app.listen(0, '127.0.0.1');
  const api = await app.getUrl();

  const google = { sub: randomUUID(), name: 'Google fixture owner', email: `${randomUUID()}@example.test`, email_verified: true };
  const line = { sub: `U${randomUUID().replaceAll('-', '')}`, name: 'LINE fixture owner' };
  const attempts = new Map();
  const challenge = verifier => createHash('sha256').update(verifier).digest('base64url');
  const consumeCode = (code, verifier) => {
    const attempt = attempts.get(code);
    assert.ok(attempt, 'only synthetic OAuth codes may be exchanged');
    assert.equal(challenge(verifier), attempt.challenge);
    return attempt;
  };
  t.mock.method(OAuth2Client.prototype, 'getToken', async ({ code, codeVerifier }) => {
    consumeCode(code, codeVerifier);
    return { tokens: { id_token: code } };
  });
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken, audience }) => {
    assert.equal(audience, 'fixture-google');
    return { getPayload: () => ({ ...google, nonce: attempts.get(idToken).nonce }) };
  });

  const request = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = init.body;
    if (url === 'https://api.line.me/oauth2/v2.1/token') {
      const code = body.get('code');
      consumeCode(code, body.get('code_verifier'));
      return Response.json({ id_token: code });
    }
    assert.equal(url, 'https://api.line.me/oauth2/v2.1/verify');
    const attempt = attempts.get(body.get('id_token'));
    assert.equal(body.get('nonce'), attempt.nonce);
    assert.equal(body.get('client_id'), '1234567890');
    const now = Math.floor(Date.now() / 1000);
    return Response.json({ ...line, nonce: attempt.nonce, iss: 'https://access.line.me', aud: '1234567890', exp: now + 60, iat: now });
  });
  const cookie = (response, name) => response.headers.getSetCookie().find(value => value.startsWith(`${name}=`))?.split(';')[0];
  const call = (path, session, init) => request(`${api}${path}`, {
    ...init, redirect: 'manual', headers: { ...init?.headers, ...(session ? { Cookie: session } : {}) },
  });
  async function signIn(provider, previousSession) {
    const start = await call(`/auth/${provider}`);
    assert.equal(start.status, 302);
    const authorization = new URL(start.headers.get('location'));
    assert.equal(authorization.searchParams.get('redirect_uri'), `${webOrigin}/api/auth/${provider}/callback`);
    assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
    const code = randomUUID();
    attempts.set(code, { challenge: authorization.searchParams.get('code_challenge'), nonce: authorization.searchParams.get('nonce') });
    const callback = `/auth/${provider}/callback?${new URLSearchParams({ code, state: authorization.searchParams.get('state') })}`;
    const flow = cookie(start, `chatto_${provider}_flow`);
    assert.ok(flow);
    const wrongBrowser = await call(callback);
    assert.match(wrongBrowser.headers.get('location'), /\/login\?error=/);
    assert.equal(cookie(wrongBrowser, 'chatto_session'), undefined);
    const completed = await call(callback, [flow, previousSession].filter(Boolean).join('; '));
    assert.equal(completed.headers.get('location'), `${webOrigin}/onboarding`);
    const session = cookie(completed, 'chatto_session');
    assert.ok(session);
    assert.match(completed.headers.getSetCookie().find(value => value.startsWith('chatto_session=')), /HttpOnly.*SameSite=Lax/i);
    const replay = await call(callback, flow);
    assert.match(replay.headers.get('location'), /\/login\?error=/);
    assert.equal(cookie(replay, 'chatto_session'), undefined);
    const response = await call('/auth/profile', session);
    assert.equal(response.status, 200);
    const { user } = await response.json();
    assert.deepEqual(Object.keys(user).sort(), Object.keys(publicUserSelect).sort());
    return { user, session };
  }

  async function createShop(session, shopName, firstStoreRequestId) {
    const firstStore = postgres && firstStoreRequestId;
    const payload = firstStore ? {
      shopName, requestId: firstStoreRequestId, businessCategory: 'flowers', operatingHours: '09:00–18:00',
    } : { shopName };
    const response = await call(firstStore ? '/onboarding/store' : '/merchants', session, {
      method: 'POST', headers: { Origin: webOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    assert.equal(response.status, 201);
    return (await response.json()).merchant;
  }
  const userA = await signIn('google');
  const userB = await signIn('line');
  assert.notEqual(userA.user.id, userB.user.id);
  assert.equal(userA.user.email, google.email);
  assert.equal(userB.user.email, null);
  const firstStoreRequestId = randomUUID();
  const shopA = await createShop(userA.session, 'Fixture Store A', firstStoreRequestId);
  const shopB = await createShop(userB.session, 'Fixture Store B', randomUUID());
  if (postgres) {
    const retry = await createShop(userA.session, 'Fixture Store A', firstStoreRequestId);
    assert.equal(retry.id, shopA.id);
    const status = await call(`/onboarding/status?merchantId=${shopA.id}`, userA.session);
    assert.equal(status.status, 200);
    assert.equal((await status.json()).progress, 50);
    assert.equal((await call(`/onboarding/status?merchantId=${shopA.id}`, userB.session)).status, 404);
  }
  const secondShopA = await createShop(userA.session, 'Fixture Store A2');
  const own = await call('/merchants', userA.session).then(response => response.json());
  assert.deepEqual(new Set(own.memberships.map(({ merchant }) => merchant.id)), new Set([shopA.id, secondShopA.id]));
  const other = await call('/merchants', userB.session).then(response => response.json());
  assert.deepEqual(other.memberships.map(({ merchant }) => merchant.id), [shopB.id]);
  assert.equal((await call(`/merchants/${shopB.id}`, userA.session)).status, 404);
  assert.equal((await call(`/merchants/${shopA.id}`, userB.session)).status, 404);
  assert.equal((await call(`/merchants/${shopB.id}`, userB.session)).status, 200);

  const renewed = await signIn('google', userA.session);
  assert.equal(renewed.user.id, userA.user.id);
  assert.notEqual(renewed.session, userA.session);
  assert.equal((await call('/auth/profile', userA.session)).status, 401);
  assert.equal((await call('/auth/logout', renewed.session, { method: 'POST', headers: { Origin: 'https://foreign.example' } })).status, 403);
  assert.equal((await call('/auth/profile', renewed.session)).status, 200);
  assert.equal((await call('/auth/logout', renewed.session, { method: 'POST', headers: { Origin: webOrigin } })).status, 201);
  assert.equal((await call('/auth/profile', renewed.session)).status, 401);
  assert.equal((await call('/auth/profile', userB.session)).status, 200);
  const renewedLine = await signIn('line', userB.session);
  assert.equal(renewedLine.user.id, userB.user.id);
  assert.equal((await call('/auth/profile', userB.session)).status, 401);
});
