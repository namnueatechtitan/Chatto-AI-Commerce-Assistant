import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
export class InvalidLineCredentials extends BadRequestException {
  constructor() { super("LINE credentials could not be verified"); }
}
export interface LineCredentials { externalChannelId: string; channelSecret: string; channelAccessToken: string }
export interface LineBotProfile { botUserId: string; basicId: string | null; displayName: string; pictureUrl: string | null }
export interface VerifiedLineCredentials { botUserId: string; profile?: LineBotProfile }
export interface LineDelivery { outcome: "delivered" | "rejected" | "unknown"; statusCode?: number }
export interface LineCustomerProfile { displayName: string; pictureUrl: string | null }
export class LineProfileUnavailable extends Error {
  constructor(readonly statusCode?: number) { super("LINE profile is unavailable"); }
}
export class LineProviderAdapter {
  constructor(private readonly fetcher: typeof fetch = fetch) {}
  async botProfile(accessToken: string): Promise<LineBotProfile> {
    if (process.env.LINE_CREDENTIAL_VERIFICATION_ENABLED !== "true")
      throw new ServiceUnavailableException("Live LINE credential verification is not enabled");
    const bot = await this.request("/v2/bot/info", {
      method: "GET", headers: { Authorization: "Bearer " + accessToken },
    });
    if (typeof bot.userId !== "string" || !/^U[0-9a-f]{32}$/.test(bot.userId) ||
        typeof bot.displayName !== "string" || !bot.displayName.trim() || bot.displayName.length > 255)
      throw new InvalidLineCredentials();
    let pictureUrl: string | null = null;
    if (typeof bot.pictureUrl === "string" && bot.pictureUrl.length <= 4096) {
      try {
        const url = new URL(bot.pictureUrl);
        if (url.protocol === "https:" && !url.username && !url.password &&
            (url.hostname === "profile.line-scdn.net" || url.hostname === "obs.line-scdn.net")) pictureUrl = url.href;
      } catch { /* Optional pictures fall back to store initials. */ }
    }
    return { botUserId: bot.userId, displayName: bot.displayName.trim(), pictureUrl,
      basicId: typeof bot.basicId === "string" && /^@[A-Za-z0-9._-]{1,254}$/.test(bot.basicId) ? bot.basicId : null };
  }
  async customerProfile(accessToken: string, userId: string): Promise<LineCustomerProfile> {
    if (!/^U[0-9a-f]{32}$/.test(userId)) throw new LineProfileUnavailable();
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 2000);
    try {
      const response = await this.fetcher("https://api.line.me/v2/bot/profile/" + encodeURIComponent(userId), {
        headers: { Authorization: "Bearer " + accessToken }, signal: controller.signal,
        redirect: "error", cache: "no-store",
      });
      if (!response.ok) { await response.body?.cancel(); throw new LineProfileUnavailable(response.status); }
      const reader = response.body?.getReader();
      if (!reader) throw new LineProfileUnavailable();
      const chunks: Uint8Array[] = [];
      let length = 0;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        length += chunk.value.length;
        if (length > 16384) { await reader.cancel(); throw new LineProfileUnavailable(); }
        chunks.push(chunk.value);
      }
      const profile: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new LineProfileUnavailable();
      const value = profile as Record<string, unknown>;
      if (value.userId !== userId || typeof value.displayName !== "string" ||
          !value.displayName.trim() || value.displayName.length > 255) throw new LineProfileUnavailable();
      let pictureUrl: string | null = null;
      if (typeof value.pictureUrl === "string" && value.pictureUrl.length <= 4096) {
        try {
          const url = new URL(value.pictureUrl);
          if (url.protocol === "https:" && !url.username && !url.password) pictureUrl = url.href;
        } catch { /* Invalid optional pictures use the avatar fallback. */ }
      }
      return { displayName: value.displayName.trim(), pictureUrl };
    } catch (error) {
      if (error instanceof LineProfileUnavailable) throw error;
      throw new LineProfileUnavailable();
    } finally { clearTimeout(timeout); }
  }
  private async request(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await this.fetcher("https://api.line.me" + path, {
        ...init, signal: controller.signal, redirect: "error", cache: "no-store",
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (response.status >= 400 && response.status < 500 && response.status !== 429) throw new InvalidLineCredentials();
        throw new ServiceUnavailableException("LINE verification is temporarily unavailable");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new InvalidLineCredentials();
      const chunks: Uint8Array[] = [];
      let length = 0;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        length += chunk.value.length;
        if (length > 16384) { await reader.cancel(); throw new InvalidLineCredentials(); }
        chunks.push(chunk.value);
      }
      const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidLineCredentials();
      return value as Record<string, unknown>;
    } catch (error) {
      if (error instanceof InvalidLineCredentials) throw error;
      throw new ServiceUnavailableException("LINE verification is temporarily unavailable");
    } finally { clearTimeout(timeout); }
  }
  async verify(input: LineCredentials): Promise<VerifiedLineCredentials> {
    // Deploy-time opt-in requires separately authorized live provider operations.
    if (process.env.LINE_CREDENTIAL_VERIFICATION_ENABLED !== "true")
      throw new ServiceUnavailableException("Live LINE credential verification is not enabled");
    // POST keeps the supplied access token out of URL/query parameters.
    // Only short-/long-lived v2 tokens are supported here; never fall back to v2.1 GET.
    const token = await this.request("/v2/oauth/verify", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ access_token: input.channelAccessToken }),
    });
    if (String(token.client_id) !== input.externalChannelId || typeof token.expires_in !== "number" || token.expires_in <= 0)
      throw new InvalidLineCredentials();
    // Stateless issuance proves the channel secret. Ephemeral result is discarded;
    // it neither rotates nor persists the supplied merchant token.
    const secret = await this.request("/oauth2/v3/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: input.externalChannelId, client_secret: input.channelSecret }),
    });
    if (typeof secret.access_token !== "string" || !secret.access_token || secret.token_type !== "Bearer")
      throw new InvalidLineCredentials();
    const profile = await this.botProfile(input.channelAccessToken);
    return { botUserId: profile.botUserId, profile };
  }
  async reply(accessToken: string, replyToken: string, text: string): Promise<LineDelivery> {
    if (process.env.LINE_REPLY_ENABLED !== "true") throw new ServiceUnavailableException("Live LINE replies are not enabled");
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await this.fetcher("https://api.line.me/v2/bot/message/reply", {
        method: "POST", signal: controller.signal, redirect: "error", cache: "no-store",
        headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
        body: JSON.stringify({ replyToken, messages: [{ type: "text", text: text.slice(0, 5000) }] }),
      });
      await response.body?.cancel();
      return { outcome: response.ok ? "delivered" : response.status < 500 ? "rejected" : "unknown", statusCode: response.status };
    } catch { return { outcome: "unknown" }; }
    finally { clearTimeout(timeout); }
  }
  async push(accessToken: string, customerId: string, text: string, retryKey: string): Promise<LineDelivery> {
    if (process.env.LINE_REPLY_ENABLED !== "true") throw new ServiceUnavailableException("Live LINE replies are not enabled");
    if (!/^U[0-9a-f]{32}$/.test(customerId) || !/^[0-9a-f-]{36}$/i.test(retryKey) || !text.trim() || text.length > 5000)
      throw new BadRequestException("Invalid LINE message");
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await this.fetcher("https://api.line.me/v2/bot/message/push", {
        method: "POST", signal: controller.signal, redirect: "error", cache: "no-store",
        headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json", "X-Line-Retry-Key": retryKey },
        body: JSON.stringify({ to: customerId, messages: [{ type: "text", text }] }),
      });
      const accepted = response.ok || response.status === 409 && Boolean(response.headers.get("x-line-accepted-request-id"));
      await response.body?.cancel();
      return { outcome: accepted ? "delivered" : response.status < 500 ? "rejected" : "unknown", statusCode: response.status };
    } catch { return { outcome: "unknown" }; }
    finally { clearTimeout(timeout); }
  }
}
