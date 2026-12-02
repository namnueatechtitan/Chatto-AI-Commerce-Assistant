// Synthetic browser fixture only. Real Prisma/security/grouping are tested by inbox-db.test.cjs.
const { createFixture, createFixtureApp } = require('./latest-messages-fixture.cjs');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const { readCookie } = require('../../dist/auth/auth-http');
const { buildOnboardingProgress } = require('../../dist/modules/onboarding/onboarding-status');
const fixture = createFixture(), histories = new Map(), rooms = new Map();
let unauthorized = false;
for (const merchant of Object.values(fixture.merchants)) {
  const entries = merchant.id === fixture.merchants.empty.id ? [] : Array.from({ length: 2 }, (_, index) => {
    const id = randomUUID(), messages = Array.from({ length: index ? 1 : 60 }, (_, position) => ({
      id: randomUUID(), senderType: position % 2 ? 'AI' : 'CUSTOMER', content: `${merchant.shopName} stored message ${position + 1}`,
      timestamp: new Date(1700000000000 + position * 1000).toISOString(), deliveryStatus: position % 2 ? position === 59 ? 'unknown' : 'delivered' : null,
    }));
    histories.set(id, messages);
    return { conversationId: id, customerId: randomUUID(), displayName: `${merchant.shopName} LINE customer ${index + 1}`,
      pictureUrl: index ? null : 'https://invalid.example.test/broken-avatar.png', channelId: randomUUID(), channel: 'LINE',
      status: index ? 'HANDOVER_REQUESTED' : 'AI_ACTIVE', lastMessage: messages.at(-1), lastMessageAt: messages.at(-1).timestamp };
  });
  rooms.set(merchant.id, entries);
}
fixture.conversationService.list = async (userId, merchantId, query) => {
  await fixture.merchantService.findForMember(userId, merchantId);
  const entries = rooms.get(merchantId) ?? [];
  return { items: entries.filter(room => !query.search || room.displayName.toLowerCase().includes(query.search.toLowerCase()) || histories.get(room.conversationId).some(message => message.content.toLowerCase().includes(query.search.toLowerCase()))), nextCursor: null };
};
fixture.conversationService.history = async (userId, merchantId, id, query) => {
  await fixture.merchantService.findForMember(userId, merchantId);
  const room = rooms.get(merchantId)?.find(room => room.conversationId === id);
  if (!room) { const error = new Error(); error.getStatus = () => 404; throw error; }
  const messages = histories.get(id), start = query.cursor ? 0 : Math.max(0, messages.length - 50);
  return { conversationId: id, customer: { customerId: room.customerId, displayName: room.displayName, pictureUrl: room.pictureUrl },
    status: room.status, items: query.cursor ? messages.slice(0, Math.max(0, messages.length - 50)) : messages.slice(start), nextCursor: start ? 'older' : null };
};
(async () => {
  const app = await createFixtureApp(fixture);
  app.use(async (request, response, next) => {
    const url = new URL(request.url, 'http://fixture');
    if (url.pathname === '/conversations/__fixture/add') {
      const room = rooms.get(fixture.merchants.a.id)[0], messages = histories.get(room.conversationId);
      messages.push({ id: randomUUID(), senderType: 'CUSTOMER', content: 'New message from polling', timestamp: new Date().toISOString(), deliveryStatus: null });
      room.lastMessage = messages.at(-1); room.lastMessageAt = room.lastMessage.timestamp;
      return response.json({ ok: true });
    }
    if (url.pathname === '/conversations/__fixture/expire') { unauthorized = true; return response.json({ ok: true }); }
    if (unauthorized && url.pathname.startsWith('/conversations')) return response.status(401).json({ message: 'Unauthorized' });
    if (url.pathname !== '/onboarding/status' && !url.pathname.endsWith('/activation/readiness')) return next();
    try {
      const { user } = await fixture.auth.profile(readCookie(request, 'chatto_session'));
      const memberships = await fixture.merchantService.findForUser(user.id);
      const merchantId = url.pathname.endsWith('/readiness') ? url.pathname.split('/')[2] : url.searchParams.get('merchantId');
      const merchant = memberships.find(m => m.merchant.id === merchantId)?.merchant;
      if (!merchant) return response.status(404).json({ message: 'Merchant not found' });
      if (url.pathname.endsWith('/readiness')) return response.json({ merchantId, ready: true, aiEnabled: true, activatedAt: new Date().toISOString(),
        channel: { platform: 'LINE', connected: true, displayName: 'LINE', channelUuid: null },
        aiSummary: { assistantName: 'Test AI', tone: 'friendly', fallbackBehavior: 'notify_and_handoff' },
        checks: Object.fromEntries(['store', 'line', 'aiContext', 'knowledge'].map(key => [key, { ready: true, code: 'READY', title: key, productsCount: 0, faqCount: 0 }])) });
      response.json({ user, memberships, merchant, role: 'Owner', ...buildOnboardingProgress({ store: true, line: true, context: true, activation: true }), capabilities: { lineSetup: true, contextSetup: true, activation: true } });
    } catch { response.status(401).json({ message: 'Unauthorized' }); }
  });
  await app.listen(4015, '0.0.0.0');
  fs.writeFileSync('/tmp/chatto-inbox-ui.json', JSON.stringify({ merchants: fixture.merchants, tokens: fixture.tokens }));
  console.log('Synthetic inbox UI fixture ready');
})().catch(() => { console.error('UI fixture failed'); process.exitCode = 1; });
