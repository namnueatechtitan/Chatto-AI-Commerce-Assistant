#!/usr/bin/env node
// Local filesystem only. No HTTP endpoint, database access or provider call.
const fs = require('node:fs');
const path = require('node:path');
const { readAiTrace } = require('../packages/shared/dist/runtime-cjs/ai-trace.js');
const args = process.argv.slice(2), command = args.shift();
function option(name) { const index = args.indexOf(name); return index < 0 ? undefined : args[index + 1]; }
try {
  const root = path.resolve(option('--directory') || process.env.AI_TRACE_DIRECTORY || path.join(__dirname, '../logs/ai-traces'));
  const merchant = option('--merchant');
  if (!merchant || !/^[0-9a-f-]{36}$/i.test(merchant)) throw new Error('Explicit --merchant UUID is required');
  let result;
  if (command === 'latest') {
    result = JSON.parse(fs.readFileSync(path.join(root, 'requests', merchant.toLowerCase(), 'latest.json'), 'utf8'));
    if (result.merchant_id !== merchant.toLowerCase()) throw new Error('Trace tenant mismatch');
  } else if (command === 'show' || command === 'export') {
    const trace = option('--trace');
    if (!trace) throw new Error('--trace is required');
    result = readAiTrace(root, merchant, trace);
    if (!result.events.length) throw new Error('No events in this merchant scope');
  } else if (command === 'list') {
    const folder = path.join(root, 'requests', merchant.toLowerCase());
    result = fs.readdirSync(folder).filter(name => name.endsWith('.json') && name !== 'latest.json')
      .map(name => { const value = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'));
        if (value.merchant_id !== merchant.toLowerCase()) throw new Error('Trace tenant mismatch');
        return { trace_id: value.trace_id, completed_at: value.completed_at, truncated: value.truncated }; });
  } else throw new Error('Use latest|list|show|export --merchant UUID [--trace ID] [--out file] [--directory path]');
  const json = JSON.stringify(result, null, 2);
  if (command === 'export') {
    const output = option('--out');
    if (!output) throw new Error('--out is required');
    const target = path.resolve(output);
    if (target.split(path.sep).some(part => ['public', '.git'].includes(part.toLowerCase()))) throw new Error('Public export path is not allowed');
    fs.writeFileSync(target, json + '\n', { flag: 'wx', mode: 0o600 });
    console.log('Trace exported to ' + target);
  } else process.stdout.write(json + '\n');
} catch (error) {
  // Filesystem error messages can disclose configured private paths; print fixed guidance.
  console.error(error && error.code ? 'Trace unavailable (missing/expired/inaccessible). Check directory and merchant.' : error.message);
  process.exitCode = 1;
}
