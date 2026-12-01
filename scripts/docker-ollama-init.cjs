const http = require("node:http");
const { setTimeout: sleep } = require("node:timers/promises");

const ollamaUrl = "http://ollama:11434";
const chatModel = "qwen3.5:9b";
const embeddingModel = "bge-m3";
const pullTimeoutMs = 2 * 60 * 60 * 1000;
const warmupTimeoutMs = 10 * 60 * 1000;

// A non-streaming model pull sends headers when the download finishes.
// node:http lets the explicit abort signal govern that wait.
function sendOllamaRequest(url, { signal, body }) {
  return new Promise((resolve, reject) => {
    const request = http.request(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      agent: false,
      signal,
    }, resolve);
    request.once("error", reject);
    request.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

async function prepareOllama({ endpoint = ollamaUrl, sendRequest = sendOllamaRequest, log = console.log } = {}) {
  async function request(path, signal, body) {
    let response;
    try {
      response = await sendRequest(new URL(path, endpoint), { signal, body });
    } catch {
      throw new Error(`Ollama request failed for ${path}`);
    }
    if (response.statusCode !== 200) {
      response.destroy();
      throw new Error(`Ollama returned HTTP ${response.statusCode} for ${path}`);
    }
    try {
      const chunks = [];
      let length = 0;
      for await (const chunk of response) {
        length += chunk.length;
        if (length > 1024 * 1024) throw new Error("Response too large");
        chunks.push(chunk);
      }
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw new Error(`Ollama returned invalid JSON for ${path}`);
    }
  }

  async function waitForModels() {
    const deadline = AbortSignal.timeout(90_000);
    while (!deadline.aborted) {
      try {
        const { models } = await request("/api/tags", AbortSignal.any([deadline, AbortSignal.timeout(3_000)]));
        if (Array.isArray(models)) {
          return new Set(models.flatMap(entry => [entry?.name, entry?.model]));
        }
      } catch {
        // Ollama can briefly refuse connections during startup.
      }
      await sleep(1_000, undefined, { signal: deadline }).catch(() => undefined);
    }
    throw new Error("Ollama did not become ready within 90 seconds");
  }

  const installed = await waitForModels();
  for (const model of [chatModel, embeddingModel]) {
    if (installed.has(model) || (model === embeddingModel && installed.has(`${model}:latest`))) continue;
    log(`Downloading ${model} into the Ollama volume`);
    const result = await request("/api/pull", AbortSignal.timeout(pullTimeoutMs), { model, stream: false });
    if (result?.status !== "success") throw new Error(`Ollama could not install ${model}`);
  }

  log("Warming the local chat and embedding models");
  const chat = await request("/api/chat", AbortSignal.timeout(warmupTimeoutMs), {
    model: chatModel,
    messages: [{ role: "user", content: "Say OK." }],
    think: false,
    stream: false,
    keep_alive: "30m",
    options: { num_ctx: 8192, num_predict: 4 },
  });
  if (chat?.done !== true || typeof chat.message?.content !== "string" || !chat.message.content.trim()) {
    throw new Error("Ollama chat warmup did not produce a reply");
  }

  const { embeddings } = await request("/api/embed", AbortSignal.timeout(warmupTimeoutMs), {
    model: embeddingModel,
    input: ["Chatto startup check"],
    keep_alive: "15m",
  });
  const vector = embeddings?.[0];
  if (!Array.isArray(vector) || vector.length !== 1024 || !vector.every(Number.isFinite)) {
    throw new Error("Ollama embedding warmup did not produce a 1024-dimensional vector");
  }
  log("Local Ollama models are ready");
}

if (require.main === module) {
  const enabled = process.env.AI_RUNTIME_ENABLED ?? "true";
  if (enabled === "false") {
    console.log("AI runtime disabled. Skipping Ollama model setup.");
  } else if (enabled === "true") {
    prepareOllama().catch(error => {
      console.error(error instanceof Error && typeof error.message === "string" ? error.message : "Ollama setup failed");
      process.exitCode = 1;
    });
  } else {
    console.error("AI_RUNTIME_ENABLED must be true or false");
    process.exitCode = 1;
  }
}

module.exports = { prepareOllama };
