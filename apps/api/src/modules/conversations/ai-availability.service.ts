import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { configuredServiceToken } from "../../auth/service-token";

@Injectable()
export class AiAvailabilityService {
  async assertReady(requireLine = true): Promise<void> {
    try {
      if (process.env.AI_RUNTIME_ENABLED !== "true" || (requireLine && process.env.LINE_REPLY_ENABLED !== "true")) throw new Error();
      const base = new URL(process.env.AI_SERVICE_BASE_URL ?? "http://127.0.0.1:5000");
      if (base.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]", "ai-service", "host.docker.internal"].includes(base.hostname) ||
        base.pathname !== "/" || base.username || base.password || base.search || base.hash) throw new Error();
      const response = await fetch(new URL("/readiness", base), { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500),
        headers: { Authorization: `Bearer ${configuredServiceToken("AI_SERVICE_TOKEN")}` } });
      if (!response.ok) { await response.body?.cancel(); throw new Error(); }
      const reader = response.body?.getReader();
      if (!reader) throw new Error();
      const chunks: Uint8Array[] = []; let length = 0;
      while (true) { const next = await reader.read(); if (next.done) break; length += next.value.length; if (length > 4096) { await reader.cancel(); throw new Error(); } chunks.push(next.value); }
      const value = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { ready?: boolean; execution_enabled?: boolean };
      if (value.ready !== true || value.execution_enabled !== true) throw new Error();
    } catch { throw new ServiceUnavailableException({ code: "AI_UNAVAILABLE", message: "AI is unavailable" }); }
  }
}
