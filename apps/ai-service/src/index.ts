import { createApp } from "./app";
import { validateProductionServiceCredentials } from "./service-token-policy";
// Explicit injected environment; no implicit private .env loading or model probes.
try {
  validateProductionServiceCredentials();
  const rawPort = process.env.AI_SERVICE_PORT ?? "5000";
  if (!/^\d{1,5}$/.test(rawPort) || Number(rawPort) < 1 || Number(rawPort) > 65535) throw new Error("Invalid port");
  createApp().listen(Number(rawPort), () => console.info("AI boundary listening; execution unavailable."));
} catch {
  console.error("AI boundary configuration is invalid.");
  process.exitCode = 1;
}
