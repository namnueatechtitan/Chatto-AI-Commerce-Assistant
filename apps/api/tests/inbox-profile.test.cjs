const { test } = require('node:test');
const assert = require('node:assert/strict');
const { LineProviderAdapter, LineProfileUnavailable } = require('../dist/modules/merchant-line/line-provider.adapter');
const { decodeCursor, encodeCursor, cursorScope } = require('../dist/modules/conversations/inbox-types');
const { randomUUID } = require('node:crypto');
const userId = 'U' + 'a'.repeat(32);

test('LINE profiles use the fixed Messaging API host and channel bearer; picture is optional', async () => {
  let request;
  const provider = new LineProviderAdapter(async (url, init) => {
    request = { url, init };
    return new Response(JSON.stringify({ userId, displayName: ' LINE customer ' }));
  });
  assert.deepEqual(await provider.customerProfile('synthetic-token', userId), { displayName: 'LINE customer', pictureUrl: null });
  assert.equal(request.url, 'https://api.line.me/v2/bot/profile/' + userId);
  assert.equal(request.init.headers.Authorization, 'Bearer synthetic-token');
  assert.equal(request.init.redirect, 'error');
  assert.ok(!request.url.includes('synthetic-token'));
});

test('profile failures expose only a finite status and never the provider body', async () => {
  for (const status of [401, 403, 404, 429, 500]) {
    const provider = new LineProviderAdapter(async () => new Response('private provider body', { status }));
    await assert.rejects(provider.customerProfile('synthetic-token', userId), error => {
      assert.ok(error instanceof LineProfileUnavailable);
      assert.equal(error.statusCode, status);
      assert.equal(error.message, 'LINE profile is unavailable');
      return true;
    });
  }
});

test('malformed/mismatched/oversized profiles and missing user IDs cannot populate the cache', async () => {
  for (const value of [{ displayName: 'A' }, { userId: 'U' + 'b'.repeat(32), displayName: 'B' },
    { userId, displayName: '' }, { userId, displayName: 'a'.repeat(256) }, 'x'.repeat(17000)]) {
    const provider = new LineProviderAdapter(async () => new Response(JSON.stringify(value)));
    await assert.rejects(provider.customerProfile('synthetic-token', userId), LineProfileUnavailable);
  }
  let calls = 0;
  await assert.rejects(new LineProviderAdapter(async () => { calls++; }).customerProfile('synthetic-token', ''), LineProfileUnavailable);
  assert.equal(calls, 0);
});

test('unsafe optional image URLs become a fallback; valid HTTPS picture survives', async () => {
  for (const pictureUrl of ['javascript:alert(1)', 'http://example.test/pic', 'https://user:password@example.test/pic', 'bad']) {
    const provider = new LineProviderAdapter(async () => new Response(JSON.stringify({ userId, displayName: 'A', pictureUrl })));
    assert.equal((await provider.customerProfile('synthetic', userId)).pictureUrl, null);
  }
  const provider = new LineProviderAdapter(async () => new Response(JSON.stringify({ userId, displayName: 'A', pictureUrl: 'https://profile.line-scdn.net/example' })));
  assert.equal((await provider.customerProfile('synthetic', userId)).pictureUrl, 'https://profile.line-scdn.net/example');
});

test('a slow profile transport aborts within a bounded timeout', async () => {
  const provider = new LineProviderAdapter((_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('private transport error')), { once: true });
  }));
  const started = Date.now();
  await assert.rejects(provider.customerProfile('synthetic', userId), LineProfileUnavailable);
  assert.ok(Date.now() - started < 3500);
});

test('inbox cursors bind history/list to merchant/channel/search and reject malformed input', () => {
  const scope = cursorScope(['rooms', randomUUID(), randomUUID(), 'hello']);
  const cursor = encodeCursor(randomUUID(), new Date(), scope);
  assert.equal(decodeCursor(cursor, scope).scope, scope);
  for (const value of ['', 'bad!', 'a'.repeat(1025), Buffer.from('{}').toString('base64url')])
    assert.throws(() => decodeCursor(value, scope), /Invalid inbox cursor/);
  assert.throws(() => decodeCursor(cursor, cursorScope(['different merchant'])), /Invalid inbox cursor/);
});
