import { readBoundedJson } from "../../bounded-json";

export const chatModel = "qwen3.5:9b";
export const embeddingModel = "bge-m3";
export const embeddingDimensions = 1024;
export const defaultOllamaUrl = "http://127.0.0.1:11434";

export class InvalidModelResponse extends Error {
  constructor() { super("INVALID_MODEL_OUTPUT"); }
}

export class OllamaClient {
  constructor(private readonly baseUrl = process.env.OLLAMA_BASE_URL ?? defaultOllamaUrl) {}

  async hasRequiredModels(signal: AbortSignal): Promise<boolean> {
    const response = await fetch(new URL("/api/tags", this.baseUrl), { cache: "no-store", redirect: "error", signal });
    if (!response.ok) {
      await response.body?.cancel();
      return false;
    }
    const body = await readBoundedJson(response, 1024 * 1024);
    if (!isObject(body) || !Array.isArray(body.models)) return false;
    const names = new Set(body.models.flatMap(entry => {
      if (!isObject(entry)) return [];
      return [entry.name, entry.model].filter(value => typeof value === "string");
    }));
    return names.has(chatModel) && (names.has(embeddingModel) || names.has(`${embeddingModel}:latest`));
  }

  async generateJson(
    system: string,
    input: unknown,
    schema: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<unknown> {
    const body = await this.post("/api/chat", {
      model: chatModel,
      stream: false,
      think: false,
      format: schema,
      keep_alive: "30m",
      options: { temperature: 0, seed: 42, num_ctx: 8192, num_predict: 700 },
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(input) },
      ],
    }, signal);
    if (!isObject(body) || body.done !== true || body.done_reason === "length" ||
      (body.model !== undefined && body.model !== chatModel) ||
      !isObject(body.message) || typeof body.message.content !== "string" || !body.message.content.trim()) {
      throw new InvalidModelResponse();
    }
    try {
      return JSON.parse(body.message.content);
    } catch {
      throw new InvalidModelResponse();
    }
  }

  async embed(inputs: string[], signal: AbortSignal): Promise<number[][]> {
    const body = await this.post("/api/embed", {
      model: embeddingModel,
      input: inputs,
      truncate: false,
      keep_alive: "15m",
    }, signal);
    if (!isObject(body) || (body.model !== undefined && ![embeddingModel, "bge-m3:latest"].includes(String(body.model))) ||
      !Array.isArray(body.embeddings) || body.embeddings.length !== inputs.length) {
      throw new InvalidModelResponse();
    }
    return body.embeddings.map(vector => {
      if (!Array.isArray(vector) || vector.length !== embeddingDimensions ||
        !vector.every(value => typeof value === "number" && Number.isFinite(value))) {
        throw new InvalidModelResponse();
      }
      return vector as number[];
    });
  }

  private async post(endpoint: "/api/chat" | "/api/embed", body: object, signal: AbortSignal): Promise<unknown> {
    const response = await fetch(new URL(endpoint, this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error("MODEL_UNAVAILABLE");
    }
    try {
      return await readBoundedJson(response, 1024 * 1024);
    } catch {
      signal.throwIfAborted();
      throw new InvalidModelResponse();
    }
  }
}

function isObject(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}
