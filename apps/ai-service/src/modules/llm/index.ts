import type { GenerateLlmReplyInput, GenerateLlmReplyResult, LlmProviderName } from "./llm.types";

export function assertLocalOnlyConfiguration(env: NodeJS.ProcessEnv = process.env): void {
  const origins = (env.AI_ALLOWED_ORIGINS ?? "").split(",").filter(Boolean);
  if (origins.length > 16 || origins.some(origin => {
    try { const parsed = new URL(origin); return origin.length > 2048 || parsed.origin !== origin || !["http:", "https:"].includes(parsed.protocol); }
    catch { return true; }
  })) throw new Error("Invalid allowed Origin configuration");
  const providers = [env.AI_LLM_PROVIDER ?? "disabled", env.AI_EMBEDDING_PROVIDER ?? "disabled"];
  if (providers.some(value => value !== "disabled" && value !== "ollama") ||
    (env.AI_RUNTIME_ENABLED !== undefined && env.AI_RUNTIME_ENABLED !== "false") ||
    Object.keys(env).some(key => /^(GEMINI_|OPENAI_)/.test(key) && Boolean(env[key]))) {
    throw new Error("Unsupported AI configuration");
  }
  const url = new URL(env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434");
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]", "host.docker.internal", "ollama"].includes(url.hostname) ||
    url.port !== "11434" || url.pathname !== "/" || url.username || url.password || url.search || url.hash ||
    (env.OLLAMA_MODEL !== undefined && env.OLLAMA_MODEL !== "qwen3.5:9b") ||
    (env.OLLAMA_EMBEDDING_MODEL !== undefined && env.OLLAMA_EMBEDDING_MODEL !== "bge-m3") ||
    (env.OLLAMA_EMBEDDING_DIMENSIONS !== undefined && env.OLLAMA_EMBEDDING_DIMENSIONS !== "1024")) {
    throw new Error("Unsupported local AI configuration");
  }
}
export class AiExecutionUnavailableError extends Error {
  readonly code = "DEPENDENCY_UNAVAILABLE";
  constructor() { super("AI execution is unavailable in P1"); }
}
// Compile-safe boundary; never returns a mock/fallback success.
export class LlmReplyService {
  constructor() { assertLocalOnlyConfiguration(); }
  getProvider(): LlmProviderName { return "disabled"; }
  async generateReply(_input: GenerateLlmReplyInput): Promise<GenerateLlmReplyResult> { throw new AiExecutionUnavailableError(); }
}
