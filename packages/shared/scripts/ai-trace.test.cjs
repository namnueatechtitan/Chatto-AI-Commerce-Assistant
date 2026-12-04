const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const trace = require('../dist/runtime-cjs/ai-trace.js');
const merchant = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
function setup(t, overrides = {}) {
  const previous = { ...process.env }, folder = fs.mkdtempSync(path.join(os.tmpdir(), 'chatto-ai-trace-'));
  Object.assign(process.env, { AI_TRACE_ENABLED: 'true', AI_TRACE_LEVEL: 'full', AI_TRACE_ENVIRONMENT: 'test',
    AI_TRACE_FILE_ENABLED: 'true', AI_TRACE_TERMINAL_ENABLED: 'false', AI_TRACE_SYNTHETIC_DATA: 'false',
    AI_TRACE_DIRECTORY: folder, AI_TRACE_INCLUDE_CONTEXT: 'true', AI_TRACE_INCLUDE_LLM_PAYLOAD: 'true',
    AI_TRACE_INCLUDE_RETRIEVAL: 'true', AI_TRACE_INCLUDE_EMBEDDING_VECTOR: 'false', ...overrides });
  t.after(() => { process.env = previous; fs.rmSync(folder, { recursive: true, force: true }); });
  return folder;
}
function latest(root, tenant = merchant) { return JSON.parse(fs.readFileSync(path.join(root, 'requests', tenant, 'latest.json'), 'utf8')); }
test('tracing is off by default and does not evaluate logging factories', async t => {
  const root = setup(t, { AI_TRACE_ENABLED: 'false' }); let invoked = false;
  const result = await trace.withAiTrace({ traceId: 'disabled', merchantId: merchant }, 'api', async () => {
    trace.traceEvent('event', () => { invoked = true; throw new Error('not evaluated'); }); return 42;
  });
  assert.equal(result, 42); assert.equal(invoked, false); assert.deepEqual(fs.readdirSync(root), []);
});
test('production cannot emit full context without explicit local/test environment', async t => {
  const root = setup(t, { NODE_ENV: 'production', AI_TRACE_ENVIRONMENT: 'production' });
  await trace.withAiTrace({ traceId: 'production', merchantId: merchant }, 'api', async () => {
    trace.traceEvent('llm_request', () => ({ payload: trace.traceContent('llm_payload', () => 'PRIVATE-CONTEXT') }));
  });
  assert.ok(!JSON.stringify(latest(root)).includes('PRIVATE-CONTEXT'));
});
test('redaction handles nested Ollama JSON strings, secrets, database URLs and PII without modifying original', async t => {
  const root = setup(t, { TEST_PASSWORD: 'fixture-password-should-never-appear', DATABASE_URL: 'postgresql://owner:fixture-db-password@local/db' });
  const original = { authorization: 'Bearer fixture-auth', channelSecret: 'fixture-channel-secret', replyToken: 'fixture-reply-token',
    input: { email: 'customer@example.org', text: 'contact 0812345678 customer@example.org',
      messages: [{ role: 'user', content: JSON.stringify({ password: 'fixture-nested-password', question: 'fixture-password-should-never-appear' }) }] } };
  const clone = structuredClone(original);
  await trace.withAiTrace({ traceId: 'redacted', merchantId: merchant }, 'api', async () => {
    trace.traceEvent('llm_request', () => original);
    trace.traceEvent('context', () => ({ database: process.env.DATABASE_URL, arbitrary: process.env.TEST_PASSWORD }));
  });
  assert.deepEqual(original, clone);
  const json = JSON.stringify(latest(root));
  for (const secret of ['fixture-auth', 'fixture-channel-secret', 'fixture-reply-token', 'fixture-nested-password',
    'fixture-password-should-never-appear', 'fixture-db-password', '0812345678', 'customer@example.org']) assert.ok(!json.includes(secret), secret);
  assert.match(json, /REDACTED/);
});
test('synthetic opt-in preserves payload content but still redacts secrets; vectors are separate opt-in', async t => {
  const root = setup(t, { AI_TRACE_SYNTHETIC_DATA: 'true' });
  await trace.withAiTrace({ traceId: 'synthetic', merchantId: merchant }, 'api', async () => {
    trace.traceEvent('llm_request', () => ({ payload: trace.traceContent('llm_payload', () => ({ email: 'synthetic@example.org', password: 'NEVER-WRITE-ME' })),
      vector: trace.traceContent('embedding_vector', () => [1, 2, 3]) }));
  });
  const event = latest(root).events.find(e => e.stage === 'llm_request');
  assert.equal(event.data.payload.email, 'synthetic@example.org'); assert.equal(event.data.payload.password, '[REDACTED]');
  assert.equal(event.data.vector.omitted, true);
  process.env.AI_TRACE_INCLUDE_EMBEDDING_VECTOR = 'true';
  await trace.withAiTrace({ traceId: 'vectors', merchantId: merchant }, 'api', async () => {
    trace.traceEvent('embedding_response', () => ({ vector: trace.traceContent('embedding_vector', () => [1, 2, 3]) }));
  });
  assert.deepEqual(latest(root).events.find(e => e.stage === 'embedding_response').data.vector, [1, 2, 3]);
});
test('concurrent same-ID requests remain isolated by merchant and latest only points to completed work', async t => {
  const root = setup(t); let unblock;
  const waiting = new Promise(resolve => { unblock = resolve; });
  const unfinished = trace.withAiTrace({ traceId: 'waiting', merchantId: merchant }, 'api', async () => { await waiting; });
  assert.equal(fs.existsSync(path.join(root, 'latest.json')), false);
  await Promise.all([merchant, other].map((tenant, index) => trace.withAiTrace({ traceId: 'same-request-id', merchantId: tenant }, 'api', async () => {
    await new Promise(resolve => setTimeout(resolve, index + 1)); trace.traceEvent('llm_request', () => ({ marker: 'TENANT-' + index }));
  })));
  for (const [index, tenant] of [merchant, other].entries()) {
    const value = trace.readAiTrace(root, tenant, 'same-request-id');
    assert.ok(value.events.every(e => e.merchant_id === tenant));
    assert.ok(JSON.stringify(value).includes('TENANT-' + index)); assert.ok(!JSON.stringify(value).includes('TENANT-' + (1 - index)));
  }
  assert.throws(() => trace.readAiTrace(root, '../escape', 'same-request-id'));
  assert.throws(() => trace.readAiTrace(root, merchant, '../../escape'));
  unblock(); await unfinished; assert.equal(latest(root).trace_id, 'waiting');
});
test('API and AI child processes merge immutable event files into one complete trace', async t => {
  const root = setup(t), modulePath = require.resolve('../dist/runtime-cjs/ai-trace.js');
  await trace.withAiTrace({ traceId: 'processes', merchantId: merchant }, 'api', async () => {
    await Promise.all([1, 2].map(number => new Promise((resolve, reject) => {
      const script = `const t=require(${JSON.stringify(modulePath)});t.withAiTrace({traceId:'processes',merchantId:${JSON.stringify(merchant)}},'ai-service',async()=>{t.traceEvent('llm_request',()=>({call:${number}}));},false).then(()=>process.exit(0));`;
      const child = spawn(process.execPath, ['-e', script], { env: process.env, stdio: 'pipe' });
      child.on('error', reject); child.on('exit', code => code === 0 ? resolve() : reject(new Error('child failed')));
    })));
    trace.traceEvent('line_reply', () => ({ status: 'delivered' }));
  });
  const result = latest(root);
  assert.equal(result.events.filter(e => e.stage === 'llm_request').length, 2);
  assert.ok(result.events.every(e => e.trace_id === 'processes' && e.merchant_id === merchant));
  assert.deepEqual(new Set(result.events.map(e => e.service)), new Set(['api', 'ai-service']));
  assert.equal(result.events.filter(e => e.stage === 'trace_complete').length, 1);
});
test('event/trace budgets, JSONL rotation and retention bound generated artifacts', async t => {
  const root = setup(t, { AI_TRACE_MAX_EVENT_BYTES: '4096', AI_TRACE_MAX_TRACE_BYTES: '65536',
    AI_TRACE_MAX_FILE_BYTES: '16384', AI_TRACE_MAX_TRACES: '2', AI_TRACE_RETENTION_HOURS: '1' });
  await trace.withAiTrace({ traceId: 'oversized', merchantId: merchant }, 'api', async () => {
    trace.traceEvent('llm_request', () => ({ payload: 'long-context '.repeat(1000) }));
    for (let i = 0; i < 45; i++) trace.traceEvent('bounded', () => ({ text: 'text '.repeat(100), i }));
  });
  assert.equal(latest(root).events.find(e => e.stage === 'llm_request').data.truncated, true);
  for (const name of fs.readdirSync(root).filter(n => n.includes('.jsonl'))) assert.ok(fs.statSync(path.join(root, name)).size <= 16384);
  assert.ok(fs.readdirSync(root).some(n => n.endsWith('.jsonl.1')));
  const old = path.join(root, 'requests', merchant, 'oversized.json'); fs.utimesSync(old, 1, 1);
  for (const name of ['two', 'three', 'four']) await trace.withAiTrace({ traceId: name, merchantId: merchant }, 'api', async () => trace.traceEvent('ok', () => ({})));
  const retained = fs.readdirSync(path.join(root, 'requests', merchant)).filter(n => n !== 'latest.json');
  assert.equal(retained.length, 2); assert.equal(fs.existsSync(old), false); assert.equal(latest(root).trace_id, 'four');
});
test('filesystem errors, a throwing logging factory and sink failures never change application result or exception', async t => {
  const root = setup(t), blocked = path.join(root, 'not-a-directory'); fs.writeFileSync(blocked, 'blocked');
  process.env.AI_TRACE_DIRECTORY = blocked;
  const originalWrite = process.stdout.write;
  process.stdout.write = function (...args) { if (String(args[0]).startsWith('{"schema_version":"chatto.ai.trace')) throw new Error('sink failed'); return originalWrite.apply(this, args); };
  process.env.AI_TRACE_TERMINAL_ENABLED = 'true';
  try {
    assert.equal(await trace.withAiTrace({ traceId: 'failure', merchantId: merchant }, 'api', async () => {
      trace.traceEvent('factory', () => { throw new Error('factory failed'); });
      trace.traceEvent('event', () => ({ content: 'hello' })); return 'UNCHANGED';
    }), 'UNCHANGED');
    const expected = new Error('application exception');
    await assert.rejects(trace.withAiTrace({ traceId: 'exception', merchantId: merchant }, 'api', async () => { throw expected; }), error => error === expected);
  } finally { process.stdout.write = originalWrite; }
});
