// Production Next UI, synthetic Nest fixture, isolated headless Chrome profile.
// Start helpers/inbox-ui-fixture.cjs in the API container and a .next-inbox server first.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const base = process.env.CHATTO_INBOX_UI_URL || 'http://localhost:3003';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser, socket, profile;
async function ready(check, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) { if (await check().catch(() => false)) return; await pause(100); }
  throw new Error('Timed out: ' + label);
}
(async () => {
  const metadata = JSON.parse(await fs.readFile(process.env.CHATTO_INBOX_UI_META || path.resolve(__dirname, '../../../.tmp/runtime/inbox-ui-fixture.json'), 'utf8'));
  profile = await fs.mkdtemp(path.join(os.tmpdir(), 'chatto-inbox-browser-'));
  browser = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9227', `--user-data-dir=${profile}`, 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' });
  await ready(async () => (await fetch('http://127.0.0.1:9227/json/version')).ok, 'isolated browser');
  const target = await (await fetch('http://127.0.0.1:9227/json/new?about:blank', { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve); socket.addEventListener('error', reject); });
  let id = 0;
  const pending = new Map(), exceptions = [];
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data), callback = pending.get(message.id);
    if (callback) { pending.delete(message.id); clearTimeout(callback.timeout); message.error ? callback.reject(new Error(message.error.message)) : callback.resolve(message.result); }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id, timeout = setTimeout(() => { pending.delete(requestId); reject(new Error('Browser command timeout')); }, 10000);
    pending.set(requestId, { resolve, reject, timeout }); socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const goto = async url => { await send('Page.navigate', { url: base + url }); };
  const clickText = label => evaluate(`(() => {const button=[...document.querySelectorAll('button')].find(button=>button.textContent.trim()===${JSON.stringify(label)});if(!button)return false;button.click();return true;})()`);
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1080, deviceScaleFactor: 1, mobile: false });
  await send('Network.setCookie', { name: 'chatto_session', value: metadata.tokens.multi, url: base, httpOnly: true, sameSite: 'Lax' });
  const merchantA = metadata.merchants.a.id, merchantB = metadata.merchants.b.id;
  await goto('/dashboard?merchantId=' + merchantA);
  await ready(() => evaluate("document.querySelectorAll('[data-conversation-id]').length===2 && document.querySelectorAll('[data-message-id]').length===50"), 'conversation list and latest history');
  assert.equal(await evaluate("[...document.querySelectorAll('[data-conversation-id]')].filter(e=>e.textContent.includes('customer 1')).length"), 1);
  await fs.writeFile(path.resolve(__dirname, '../../../.tmp/runtime/inbox-desktop.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  assert.match(await evaluate("document.querySelector('[data-sender=AI]') && getComputedStyle(document.querySelector('[data-sender=AI]')).alignSelf"), /^(flex|flow)-end$/);
  assert.match(await evaluate("getComputedStyle(document.querySelector('[data-sender=CUSTOMER]')).alignSelf"), /^(flex|flow)-start$/);
  assert.ok(await evaluate("document.querySelector('[data-delivery=unknown]')?.textContent.includes('ยังยืนยันการส่งไม่ได้')"));
  await ready(() => evaluate("!document.querySelector('[aria-label=\"ประวัติการสนทนา\"] header img')"), 'broken profile image fallback');
  assert.ok(await evaluate("document.querySelector('#inbox-draft').disabled"));
  assert.ok(await evaluate("[...document.querySelectorAll('[aria-label=\"ประวัติการสนทนา\"] header button')].find(e=>e.textContent.includes('รับช่วงต่อ')).disabled"));
  console.log('PASS one room/customer; profile fallback; sender alignment; honest delivery state; disabled manual reply.');
  await clickText('โหลดข้อความก่อนหน้า');
  await ready(() => evaluate("document.querySelectorAll('[data-message-id]').length===60"), 'complete paginated history');
  assert.ok(await evaluate("document.querySelector('[data-message-id]').textContent.includes('stored message 1')"));
  await evaluate("fetch('/api/conversations/__fixture/add').then(r=>r.json())");
  await ready(() => evaluate("document.querySelectorAll('[data-message-id]').length===61"), 'new message polling');
  assert.equal(await evaluate("document.querySelectorAll('[data-conversation-id]').length"), 2);
  console.log('PASS older messages + chronological history + polling update without duplicate rooms.');
  await evaluate("(() => {const input=document.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'customer 2');input.dispatchEvent(new Event('input',{bubbles:true}));return true;})()");
  await ready(() => evaluate("document.querySelectorAll('[data-conversation-id]').length===1 && document.querySelector('[data-conversation-id]').textContent.includes('customer 2')"), 'backend customer search');
  await goto('/dashboard?merchantId=' + merchantA);
  await ready(() => evaluate("document.querySelectorAll('[data-message-id]').length===50"), 'reload persisted history');
  await goto('/dashboard?merchantId=' + merchantB);
  await ready(() => evaluate("document.querySelector('[aria-label=\"ประวัติการสนทนา\"]')?.textContent.includes('Merchant B LINE customer')"), 'merchant B');
  assert.ok(await evaluate("!document.querySelector('[data-preview=false]').textContent.includes('Merchant A')"));
  console.log('PASS backend search, refresh and merchant-scoped history.');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluate("document.querySelector('[data-conversation-id]').click();true");
  await ready(() => evaluate("getComputedStyle(document.querySelector('[aria-label=\"ประวัติการสนทนา\"]')).display==='flex'"), 'mobile room detail');
  assert.ok(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"));
  await evaluate("document.querySelector('button[aria-label=\"กลับไปรายการสนทนา\"]').click();true");
  assert.ok(await evaluate("getComputedStyle(document.querySelector('[aria-label=\"รายการสนทนา\"]')).display!=='none'"));
  console.log('PASS mobile layout and back navigation without horizontal overflow.');
  await evaluate("fetch('/api/conversations/__fixture/expire').then(r=>r.json())");
  await ready(() => evaluate("document.body.textContent.includes('เซสชันหมดอายุ')"), 'expired session');
  assert.equal(await evaluate("document.querySelectorAll('[data-message-id]').length"), 0);
  assert.equal(exceptions.length, 0, 'No unhandled frontend exceptions');
  console.log('PASS expired session clears conversation contents; no unhandled frontend exceptions.');
})().catch(error => { console.error(error.stack); process.exitCode = 1; }).finally(async () => {
  socket?.close(); browser?.kill();
  if (browser) await new Promise(resolve => { browser.once('exit', resolve); setTimeout(resolve, 1500); });
  if (profile) {
    assert.equal(path.dirname(profile), os.tmpdir()); assert.ok(path.basename(profile).startsWith('chatto-inbox-browser-'));
    await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
  }
});
