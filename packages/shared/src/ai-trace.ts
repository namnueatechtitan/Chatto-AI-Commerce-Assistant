// Node-only opt-in observability. Never export this module from the browser entry point.
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

export interface AiTraceScope {
  traceId: string;
  merchantId: string;
  conversationId?: string;
  messageId?: string;
  executionId?: string;
}
type Service = "api" | "ai-service";
type Content = "context" | "llm_payload" | "retrieval" | "embedding_vector";
interface Configuration {
  full: boolean; file: boolean; terminal: boolean; synthetic: boolean;
  directory: string; maxEventBytes: number; maxTraceBytes: number; maxEvents: number;
  maxFileBytes: number; retentionHours: number; maxTraces: number;
  include: Record<Content, boolean>; secrets: string[];
}
interface State {
  scope: AiTraceScope; service: Service; started: number; config: Configuration;
}
export interface AiTraceEvent {
  schema_version: "chatto.ai.trace.v1";
  trace_id: string; merchant_id: string; conversation_id?: string; message_id?: string; execution_id?: string;
  service: Service; process_id: string; event_id: string;
  sequence: number; timestamp: string; fragment_elapsed_ms: number; stage: string; data: unknown;
}
const storage = new AsyncLocalStorage<State>();
const instance = `${process.pid}-${randomUUID()}`;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const identity = /^[A-Za-z0-9_-]{1,128}$/;
const sensitiveKey = /password|secret|authorization|cookie|credential|accesstoken|refreshtoken|replytoken|capability|databaseurl|connectionstring|privatekey|apikey/i;
let sequence = 0;
let stdoutProtected = false;

function workspaceRoot(): string {
  let current = process.cwd();
  for (let level = 0; level < 8; level++) {
    if (fs.existsSync(path.join(current, "pnpm-workspace.yaml"))) return current;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return process.cwd();
}

function integer(name: string, fallback: number, min: number, max: number): number {
  const value = Number(process.env[name]);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
}
function configuration(): Configuration | undefined {
  if (process.env.AI_TRACE_ENABLED !== "true") return;
  const environment = process.env.AI_TRACE_ENVIRONMENT ??
    (process.env.NODE_ENV === "test" ? "test" : process.env.NODE_ENV === "development" ? "local" : "production");
  const local = environment === "local" || environment === "test";
  const full = process.env.AI_TRACE_LEVEL === "full" && local;
  const secrets: string[] = [];
  for (const [key, value] of Object.entries(process.env)) {
    if (!value || !sensitiveKey.test(key.replace(/[^a-z]/gi, ""))) continue;
    if (value.length >= 6) secrets.push(value);
    if (/database.*url|connection.*string/i.test(key)) {
      try { const password = decodeURIComponent(new URL(value).password); if (password.length >= 4) secrets.push(password); } catch { /* not a URL */ }
    }
    if (/keyring/i.test(key)) {
      try { for (const entry of Object.values(JSON.parse(value) as Record<string, unknown>)) if (typeof entry === "string" && entry.length >= 6) secrets.push(entry); } catch { /* no raw config in errors */ }
    }
  }
  return {
    full, file: process.env.AI_TRACE_FILE_ENABLED === "true", terminal: process.env.AI_TRACE_TERMINAL_ENABLED !== "false",
    synthetic: full && process.env.AI_TRACE_SYNTHETIC_DATA === "true",
    directory: path.resolve(process.env.AI_TRACE_DIRECTORY ?? path.join(workspaceRoot(), "logs/ai-traces")),
    maxEventBytes: integer("AI_TRACE_MAX_EVENT_BYTES", 512 * 1024, 4096, 8 * 1024 * 1024),
    maxTraceBytes: integer("AI_TRACE_MAX_TRACE_BYTES", 4 * 1024 * 1024, 16384, 32 * 1024 * 1024),
    maxEvents: integer("AI_TRACE_MAX_EVENTS", 200, 10, 1000),
    maxFileBytes: integer("AI_TRACE_MAX_FILE_BYTES", 8 * 1024 * 1024, 16384, 64 * 1024 * 1024),
    retentionHours: integer("AI_TRACE_RETENTION_HOURS", 24, 1, 168), maxTraces: integer("AI_TRACE_MAX_TRACES", 200, 1, 1000),
    include: { context: full && process.env.AI_TRACE_INCLUDE_CONTEXT !== "false",
      llm_payload: full && process.env.AI_TRACE_INCLUDE_LLM_PAYLOAD !== "false",
      retrieval: full && process.env.AI_TRACE_INCLUDE_RETRIEVAL !== "false",
      embedding_vector: full && process.env.AI_TRACE_INCLUDE_EMBEDDING_VECTOR === "true" },
    secrets: [...new Set(secrets)].sort((a, b) => b.length - a.length),
  };
}

// All helpers are best-effort, including configuration, serialization and sink errors.
export async function withAiTrace<T>(scope: AiTraceScope, service: Service, operation: () => Promise<T>, complete = true): Promise<T> {
  const previous = storage.getStore();
  if (previous?.scope.traceId === scope.traceId && previous.scope.merchantId === scope.merchantId) return operation();
  let state: State | undefined;
  try {
    const config = configuration();
    if (config && identity.test(scope.traceId) && uuid.test(scope.merchantId)) {
      state = { scope: { ...scope, merchantId: scope.merchantId.toLowerCase() }, service, started: Date.now(), config };
    }
  } catch { /* instrumentation cannot prevent operation */ }
  if (!state) return operation();
  return storage.run(state, async () => {
    traceEvent("trace_started", () => ({ full: state!.config.full, synthetic_data: state!.config.synthetic, fragment: !complete }));
    let outcome = "completed";
    try { return await operation(); }
    catch (error) { outcome = "error"; traceError("trace_error", error); throw error; }
    finally {
      traceEvent(complete ? "trace_complete" : "trace_fragment_complete", () => ({ outcome, total_latency_ms: Date.now() - state!.started }));
      if (complete) { try { finish(state!); } catch { /* no user data in sink errors */ } }
    }
  });
}

export function bindAiTrace(fields: Partial<Omit<AiTraceScope, "traceId" | "merchantId">>): void {
  try {
    const state = storage.getStore();
    if (!state) return;
    for (const key of ["conversationId", "messageId", "executionId"] as const) {
      if (typeof fields[key] === "string" && uuid.test(fields[key]!)) state.scope[key] = fields[key];
    }
  } catch { /* no effect on authority */ }
}
export function traceContent(kind: Content, value: () => unknown): unknown {
  try {
    const state = storage.getStore();
    if (!state?.config.include[kind]) return { omitted: true, reason: `${kind}_disabled` };
    return value();
  } catch { return { omitted: true, reason: "logging_value_unavailable" }; }
}
export function traceError(stage: string, error: unknown): void {
  // Never serialize exception messages/stacks: Prisma/provider errors can contain credentials.
  traceEvent(stage, () => ({ error_type: error instanceof Error ? error.name : "UnknownError" }));
}
export function traceEvent(stage: string, data: () => unknown): void {
  try {
    const state = storage.getStore();
    if (!state) return;
    const event: AiTraceEvent = {
      schema_version: "chatto.ai.trace.v1", trace_id: state.scope.traceId, merchant_id: state.scope.merchantId,
      conversation_id: state.scope.conversationId, message_id: state.scope.messageId, execution_id: state.scope.executionId,
      service: state.service, process_id: instance, event_id: randomUUID(), timestamp: new Date().toISOString(),
      sequence: ++sequence, fragment_elapsed_ms: Date.now() - state.started, stage,
      data: state.config.full ? redact(data(), state.config) : { content_omitted: true, level: "summary" },
    };
    let serialized = JSON.stringify(event);
    if (Buffer.byteLength(serialized) > state.config.maxEventBytes) {
      event.data = { truncated: true, reason: "max_event_bytes", original_bytes: Buffer.byteLength(serialized) };
      serialized = JSON.stringify(event);
    }
    if (state.config.terminal) {
      try {
        if (!stdoutProtected) { process.stdout.on("error", () => undefined); stdoutProtected = true; }
        if (process.stdout.writableLength + Buffer.byteLength(serialized) <= state.config.maxFileBytes)
          process.stdout.write(serialized + "\n", () => undefined);
      } catch { /* independent sink, including closed pipe */ }
    }
    if (state.config.file) { try { persist(state, event, serialized); } catch { /* independent sink */ } }
  } catch { /* lazy factory, serialization, redaction and sink errors are non-fatal */ }
}

function redact(value: unknown, config: Configuration, seen = new WeakSet<object>(), depth = 0): unknown {
  if (depth > 24) return "[TRUNCATED_DEPTH]";
  if (typeof value === "string") {
    let result = value;
    for (const secret of config.secrets) result = result.split(secret).join("[REDACTED]");
    result = result.replace(/\b(?:postgres(?:ql)?|mysql):\/\/[^\s"<>]+/gi, "[REDACTED_DATABASE_URL]")
      .replace(/\bBearer\s+[A-Za-z0-9._~+\/-]+=*/gi, "Bearer [REDACTED]")
      .replace(/\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{16,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, "[REDACTED_TOKEN]")
      .replace(/\b[A-Za-z0-9+/_=-]{48,}\b/g, "[REDACTED_OPAQUE_VALUE]")
      .replace(/((?:password|channel[_ -]?secret|access[_ -]?token|reply[_ -]?token)\s*[:=]\s*)[^\s,;"}]+/gi, "$1[REDACTED]");
    if (!config.synthetic) {
      result = result.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
        .replace(/\b0[689](?:[ -]?\d){8}\b/g, "[REDACTED_PHONE]")
        .replace(/\bU[0-9a-f]{32}\b/gi, "[REDACTED_LINE_USER]");
    }
    // Ollama's user message is itself JSON. Redact keys inside it as well.
    if (/^\s*[\[{]/.test(result)) { try { return JSON.stringify(redact(JSON.parse(result), config, seen, depth + 1)); } catch { /* plain prompt */ } }
    return result;
  }
  if (typeof value === "bigint") return value.toString();
  if (!value || typeof value !== "object") return value;
  if (seen.has(value)) return "[CIRCULAR]";
  seen.add(value);
  const result = Array.isArray(value) ? value.map(entry => redact(entry, config, seen, depth + 1))
    : Object.fromEntries(Object.entries(value).map(([key, entry]) => [key,
      sensitiveKey.test(key.replace(/[^a-z]/gi, "")) ? "[REDACTED]"
        : !config.synthetic && /^(?:email|phone|address|displayName|customerName|externalUserId)$/i.test(key) ? "[REDACTED_PII]"
          : redact(entry, config, seen, depth + 1)]));
  seen.delete(value);
  return result;
}

function directory(root: string, ...parts: string[]): string {
  if (root.split(path.sep).some(part => ["public", ".git"].includes(part.toLowerCase()))) throw new Error("Unsafe trace directory");
  let current = root;
  fs.mkdirSync(current, { recursive: true, mode: 0o700 });
  if (fs.lstatSync(current).isSymbolicLink()) throw new Error("Unsafe trace directory");
  for (const part of parts) {
    if (!identity.test(part)) throw new Error("Invalid trace path");
    current = path.join(current, part);
    fs.mkdirSync(current, { mode: 0o700, recursive: true });
    if (fs.lstatSync(current).isSymbolicLink()) throw new Error("Unsafe trace path");
  }
  return current;
}
function atomic(file: string, contents: string): void {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try { fs.writeFileSync(temporary, contents, { mode: 0o600, flag: "wx" }); fs.renameSync(temporary, file); }
  finally { try { fs.unlinkSync(temporary); } catch { /* already renamed */ } }
}
function persist(state: State, event: AiTraceEvent, serialized: string): void {
  const config = state.config;
  const target = directory(config.directory, "events", state.scope.merchantId, state.scope.traceId);
  const files = fs.readdirSync(target).filter(name => name.endsWith(".json"));
  const used = files.reduce((sum, name) => sum + fs.lstatSync(path.join(target, name)).size, 0);
  if (files.length >= config.maxEvents || used + Buffer.byteLength(serialized) > config.maxTraceBytes - 2048) {
    atomic(path.join(target, `limit-${state.service}-${instance}.json`), JSON.stringify({ ...event,
      stage: "trace_truncated", data: { reason: "max_trace_budget", event_omitted: stageName(event.stage) } }));
    return;
  }
  // Immutable event files avoid interleaved writes from API/AI processes and replicas.
  atomic(path.join(target, `${event.event_id}.json`), serialized);
  const journal = path.join(config.directory, `traces-${state.service}-${instance}.jsonl`);
  if (Buffer.byteLength(serialized) + 1 > config.maxFileBytes) return;
  if (fs.existsSync(journal) && fs.statSync(journal).size + Buffer.byteLength(serialized) + 1 > config.maxFileBytes) {
    for (let index = 2; index >= 0; index--) {
      const source = index ? `${journal}.${index}` : journal;
      const destination = `${journal}.${index + 1}`;
      if (fs.existsSync(source)) { if (fs.existsSync(destination)) fs.unlinkSync(destination); fs.renameSync(source, destination); }
    }
  }
  fs.appendFileSync(journal, serialized + "\n", { mode: 0o600 });
}
function stageName(value: string): string { return /^[a-z0-9_]{1,80}$/.test(value) ? value : "unknown"; }

export function readAiTrace(root: string, merchantId: string, traceId: string): { trace_id: string; merchant_id: string; events: AiTraceEvent[] } {
  if (!uuid.test(merchantId) || !identity.test(traceId)) throw new Error("Merchant UUID and trace ID are required");
  const folder = path.resolve(root, "events", merchantId.toLowerCase(), traceId);
  if (fs.lstatSync(folder).isSymbolicLink()) throw new Error("Unsafe trace directory");
  const events = fs.readdirSync(folder).filter(name => /^[a-z0-9-]+\.json$/i.test(name)).flatMap(name => {
    try {
      const file = path.join(folder, name);
      if (fs.lstatSync(file).isSymbolicLink() || fs.statSync(file).size > 8 * 1024 * 1024) return [];
      const event = JSON.parse(fs.readFileSync(file, "utf8")) as AiTraceEvent;
      return event.trace_id === traceId && event.merchant_id === merchantId.toLowerCase() ? [event] : [];
    } catch { return []; }
  }).sort((a, b) => a.timestamp.localeCompare(b.timestamp) ||
    (a.process_id === b.process_id ? a.sequence - b.sequence : a.process_id.localeCompare(b.process_id)));
  return { trace_id: traceId, merchant_id: merchantId.toLowerCase(), events };
}
function finish(state: State): void {
  if (!state.config.file) return;
  const root = state.config.directory;
  const trace = readAiTrace(root, state.scope.merchantId, state.scope.traceId);
  const json = JSON.stringify({ ...trace, completed_at: new Date().toISOString(),
    total_latency_ms: Date.now() - state.started, truncated: trace.events.some(event => event.stage === "trace_truncated" ||
      Boolean(event.data && typeof event.data === "object" && "truncated" in event.data)) }, null, 2);
  const target = directory(root, "requests", state.scope.merchantId);
  // Compact form fits the same budget as immutable parts, allowing for envelope overhead.
  const contents = Buffer.byteLength(json) <= state.config.maxTraceBytes ? json : JSON.stringify({ ...trace,
    truncated: true, reason: "snapshot_size_limit", events: [] });
  atomic(path.join(target, `${state.scope.traceId}.json`), contents);
  atomic(path.join(target, "latest.json"), contents);
  // Global latest is only a pointer. Full content always requires an explicit merchant scope.
  atomic(path.join(root, "latest.json"), JSON.stringify({ merchant_id: state.scope.merchantId,
    trace_id: state.scope.traceId, completed_at: new Date().toISOString() }, null, 2));
  prune(state.config);
}
function removeOwned(root: string, target: string): void {
  const resolved = path.resolve(target), base = path.resolve(root) + path.sep;
  if (!resolved.startsWith(base) || fs.lstatSync(resolved).isSymbolicLink()) return;
  fs.rmSync(resolved, { recursive: true, force: true });
}
function prune(config: Configuration): void {
  const root = config.directory, cutoff = Date.now() - config.retentionHours * 3600_000;
  const requests = path.join(root, "requests");
  const completed: { file: string; merchant: string; trace: string; modified: number }[] = [];
  for (const merchant of fs.readdirSync(requests).filter(name => uuid.test(name))) {
    const folder = path.join(requests, merchant);
    if (fs.lstatSync(folder).isSymbolicLink()) continue;
    for (const file of fs.readdirSync(folder).filter(name => name !== "latest.json" && name.endsWith(".json"))) {
      const trace = file.slice(0, -5), full = path.join(folder, file);
      if (identity.test(trace) && !fs.lstatSync(full).isSymbolicLink()) completed.push({ file: full, merchant, trace, modified: fs.statSync(full).mtimeMs });
    }
  }
  completed.sort((a, b) => b.modified - a.modified).forEach((entry, index) => {
    if (entry.modified < cutoff || index >= config.maxTraces) {
      removeOwned(root, entry.file);
      const folder = path.join(root, "events", entry.merchant, entry.trace);
      if (fs.existsSync(folder)) removeOwned(root, folder);
    }
  });
  for (const merchant of fs.readdirSync(requests).filter(name => uuid.test(name))) {
    const folder = path.join(requests, merchant), latest = path.join(folder, "latest.json");
    if (fs.lstatSync(folder).isSymbolicLink() || !fs.existsSync(latest)) continue;
    try {
      const value = JSON.parse(fs.readFileSync(latest, "utf8")) as { trace_id?: string };
      if (!value.trace_id || !identity.test(value.trace_id) || !fs.existsSync(path.join(folder, value.trace_id + ".json"))) removeOwned(root, latest);
    } catch { removeOwned(root, latest); }
  }
  // Bound journal sets across restarts as well as three rotated files per process.
  const journals = fs.readdirSync(root).filter(name => /^traces-[a-z0-9-]+\.jsonl(?:\.[123])?$/.test(name))
    .map(name => ({ file: path.join(root, name), modified: fs.statSync(path.join(root, name)).mtimeMs })).sort((a, b) => b.modified - a.modified);
  journals.forEach((entry, index) => { if (entry.modified < cutoff || index >= 32) removeOwned(root, entry.file); });
  // Incomplete traces (crash, cancelled connection) also expire.
  const eventRoot = path.join(root, "events");
  const fragments: { folder: string; merchant: string; trace: string; modified: number }[] = [];
  for (const merchant of fs.readdirSync(eventRoot).filter(name => uuid.test(name))) {
    const folder = path.join(eventRoot, merchant);
    if (fs.lstatSync(folder).isSymbolicLink()) continue;
    for (const trace of fs.readdirSync(folder).filter(name => identity.test(name))) {
      const target = path.join(folder, trace);
      if (!fs.lstatSync(target).isSymbolicLink()) fragments.push({ folder: target, merchant, trace, modified: fs.statSync(target).mtimeMs });
    }
  }
  fragments.sort((a, b) => b.modified - a.modified).forEach((entry, index) => {
    if (entry.modified < cutoff || index >= config.maxTraces) {
      removeOwned(root, entry.folder);
      const snapshot = path.join(requests, entry.merchant, entry.trace + ".json");
      if (fs.existsSync(snapshot)) removeOwned(root, snapshot);
      const latest = path.join(requests, entry.merchant, "latest.json");
      try {
        if (fs.existsSync(latest) && JSON.parse(fs.readFileSync(latest, "utf8")).trace_id === entry.trace) removeOwned(root, latest);
      } catch { /* an expired local pointer does not affect requests */ }
    }
  });
}
