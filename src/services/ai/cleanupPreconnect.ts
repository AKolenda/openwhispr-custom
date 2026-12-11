import { API_ENDPOINTS } from "../../config/constants";
import { selectResolvedLLMConfig, type SettingsState } from "../../stores/settingsStore";

// A warmed connection outlives several back-to-back dictations, so one warm-up
// per host per interval is enough.
const WARM_INTERVAL_MS = 20_000;
const lastWarmAt = new Map<string, number>();

function cleanupBaseUrl(settings: SettingsState): string | null {
  if (!settings.useCleanupModel) return null;
  const cleanup = selectResolvedLLMConfig(settings, "dictationCleanup");
  if (cleanup.mode === "self-hosted") return cleanup.remoteUrl || null;
  if (cleanup.mode !== "providers") return null;
  switch (cleanup.provider) {
    case "openai":
      return API_ENDPOINTS.OPENAI_BASE;
    case "openrouter":
      return API_ENDPOINTS.OPENROUTER_BASE;
    case "groq":
      return API_ENDPOINTS.GROQ_BASE;
    case "gemini":
      return API_ENDPOINTS.GEMINI;
    case "custom":
      return cleanup.cloudBaseUrl || null;
    default:
      // Anthropic and enterprise providers call from the main process.
      return null;
  }
}

/**
 * Opens the cleanup provider's connection (DNS, TCP, TLS) while the user is
 * still speaking, so the cleanup request after stop skips the handshake. The
 * request goes through the renderer's own fetch, the same network stack and
 * connection pool the cleanup call uses; its response is ignored.
 */
export function prewarmCleanupConnection(settings: SettingsState): void {
  let origin: string;
  try {
    const base = cleanupBaseUrl(settings);
    if (!base) return;
    const url = new URL(base);
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    origin = url.origin;
  } catch {
    return;
  }
  const now = Date.now();
  if (now - (lastWarmAt.get(origin) ?? 0) < WARM_INTERVAL_MS) return;
  lastWarmAt.set(origin, now);
  fetch(`${origin}/`, { method: "HEAD", cache: "no-store" }).then(
    (response) => void response.body?.cancel(),
    () => lastWarmAt.delete(origin)
  );
}
