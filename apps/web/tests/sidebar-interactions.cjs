module.exports = async ({ assert, evaluate, send, navigate, ready, pause, merchant, secondMerchant, setProfile, setProfileFailure, setProfileDelay, setRole, screenshot }) => {
  const route = id => '/dashboard?merchantId=' + id;
  const sidebar = 'aside[aria-label="แถบเมนูร้านค้า"]';
  const profileName = () => evaluate(`document.querySelector('${sidebar} strong')?.textContent`);
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1024, deviceScaleFactor: 1, mobile: false });
  setProfile(merchant.id, { displayName: 'LINE OA Alpha', pictureUrl: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="#127223"/><text x="12" y="32" font-size="24" fill="white">A</text></svg>') });
  await navigate(route(merchant.id) + '&preview=1');
  await ready(async () => (await profileName()) === 'LINE OA Alpha', 'OA display name');
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('${sidebar} h2')].map(e=>e.textContent)`), ['MAIN', 'STORE', 'CONNECTIONS', 'SYSTEM']);
  assert.equal(await evaluate(`document.querySelector('${sidebar}').getBoundingClientRect().width`), 281);
  assert.equal(await evaluate(`document.querySelector('${sidebar} img').getBoundingClientRect().width`), 48);
  assert.ok(await evaluate(`document.querySelector('${sidebar} img').naturalWidth > 0`));
  assert.deepEqual(await evaluate(`(()=>{const s=getComputedStyle(document.querySelector('${sidebar} a[aria-current=page]'));return [s.color,s.backgroundColor]})()`), ['rgb(18, 114, 35)', 'rgb(245, 247, 251)']);
  assert.equal(await evaluate(`document.querySelectorAll('${sidebar} [aria-disabled=true]').length`), 5);
  assert.ok(await evaluate(`document.querySelector('${sidebar}').innerText.includes('Coming Soon')&&!document.querySelector('${sidebar}').innerText.includes('Chatto AI Tips')`));
  assert.equal(await evaluate(`document.querySelector('${sidebar} a').getAttribute('href')`), '/merchants/' + merchant.id);
  await screenshot('connected-desktop');
  for (const suffix of ['', '&tab=issues']) {
    await navigate('/dashboard/conversations?merchantId=' + merchant.id + suffix);
    const chat = `${sidebar} a[href="/dashboard/conversations?merchantId=${merchant.id}"]`;
    await ready(()=>evaluate(`!!document.querySelector('${chat}[aria-current=page]')`),'chat navigation active');
    assert.equal(await evaluate(`document.querySelectorAll('${chat}').length`),1);
    assert.ok(await evaluate(`!document.querySelector('${sidebar} [aria-label="แชทและการรับช่วงต่อ"]')&&!document.querySelector('${sidebar} a[href*="/dashboard/handover"]')`),'chat submenus removed');
    assert.ok(await evaluate(`!!document.querySelector('${chat} svg')&&!document.querySelector('${chat}').hasAttribute('aria-expanded')`),'chat icon retained without expansion control');
    assert.deepEqual(await evaluate(`(()=>{const s=getComputedStyle(document.querySelector('${chat}'));return [s.color,s.backgroundColor]})()`),['rgb(18, 114, 35)','rgb(245, 247, 251)']);
    const geometry=await evaluate(`(()=>{const e=document.querySelector('${chat}'),label=e.querySelector('span'),other=e.previousElementSibling;return{height:e.getBoundingClientRect().height,otherHeight:other.getBoundingClientRect().height,labelHeight:label.getBoundingClientRect().height,line:parseFloat(getComputedStyle(label).lineHeight),right:label.getBoundingClientRect().right,sidebarRight:e.closest('aside').getBoundingClientRect().right,iconLeft:e.querySelector('svg').getBoundingClientRect().left,otherIconLeft:other.querySelector('svg').getBoundingClientRect().left}})()`);
    assert.equal(geometry.height,geometry.otherHeight);assert.ok(geometry.labelHeight<=geometry.line+1);assert.ok(geometry.right<=geometry.sidebarRight);assert.equal(geometry.iconLeft,geometry.otherIconLeft);
    await evaluate(`document.querySelector('${chat}').click();true`);
    await ready(()=>evaluate(`location.pathname==='/dashboard/conversations'&&new URLSearchParams(location.search).get('merchantId')==='${merchant.id}'&&!new URLSearchParams(location.search).has('tab')`),'main chat link opens All Chat');
  }
  await screenshot('simplified-chat-navigation');
  for (const [page, expected] of [['settings', 'faq'], ['faq', 'settings']]) {
    await navigate('/dashboard/' + page + '?merchantId=' + merchant.id);
    await ready(()=>evaluate(`!!document.querySelector('${sidebar} a[href="/dashboard/${expected}?merchantId=${merchant.id}"]')`), page + ' sub-navigation hydrated');
  }
  await navigate(route(merchant.id));
  setProfile(secondMerchant.id, { displayName: 'LINE OA Beta' }); setProfileDelay(900);
  await evaluate(`(()=>{const e=document.querySelector('#messages-merchant');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,'${secondMerchant.id}');e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await ready(()=>evaluate(`location.search.includes('${secondMerchant.id}')`),'switch store');
  assert.notEqual(await profileName(), 'LINE OA Alpha');
  await ready(async () => (await profileName()) === 'LINE OA Beta', 'new store profile');
  assert.ok(await evaluate(`!document.querySelector('${sidebar} img')`), 'missing image uses initials');
  setProfileDelay(0);
  setProfile(secondMerchant.id, { displayName: 'Broken Image OA', pictureUrl: 'https://profile.line-scdn.net/invalid-test-image' });
  await send('Network.setBlockedURLs', { urls: ['https://profile.line-scdn.net/invalid-test-image'] });
  await navigate(route(secondMerchant.id));
  await ready(()=>evaluate(`!document.querySelector('${sidebar} img')&&document.querySelector('${sidebar} strong').textContent==='Broken Image OA'`),'failed image fallback');
  setProfile(secondMerchant.id, { displayName: null, pictureUrl: null });
  await navigate(route(secondMerchant.id)); assert.equal(await profileName(), secondMerchant.shopName);
  setProfileFailure(503); await navigate(route(merchant.id)); assert.equal(await profileName(), merchant.shopName);
  setProfileFailure(0); setRole('Staff'); await navigate(route(merchant.id));
  assert.ok(await evaluate(`!document.querySelector('${sidebar} a[href*="/onboarding/store"]')&&!document.querySelector('${sidebar} a[href*="/onboarding/line"]')`), 'Staff has no Owner management navigation');
  setRole('Owner');
  for (const width of [390, 320]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: false });
    await navigate(route(merchant.id) + '&preview=1');
    await evaluate(`document.querySelector('button[aria-label="เปิดเมนูร้านค้า"]').click()`);
    await ready(()=>evaluate(`!!document.querySelector('[role=dialog] ${sidebar}')`),'mobile drawer');
    assert.ok(await evaluate(`document.querySelector('[role=dialog]').getBoundingClientRect().right<=innerWidth`));
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
    await screenshot('drawer-' + width);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
    assert.ok(await evaluate(`document.activeElement===[...document.querySelectorAll('[role=dialog] button,[role=dialog] a[href]')].at(-1)`), 'Shift+Tab wraps to last drawer link');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    assert.ok(await evaluate(`document.activeElement===document.querySelector('[role=dialog] button')`), 'Tab wraps to close button');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await ready(()=>evaluate(`!document.querySelector('[role=dialog]')`),'Escape closes drawer');
    assert.equal(await evaluate('document.activeElement.getAttribute("aria-label")'), 'เปิดเมนูร้านค้า');
  }
  console.log('PASS Sidebar: profile, tenant switch, fallbacks, permissions, routes, disabled features, desktop tokens and mobile drawer. Fixture providers only.');
};
