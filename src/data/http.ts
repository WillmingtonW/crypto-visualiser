const DEFAULT_TIMEOUT_MS = 12_000;

export async function fetchJson(
  url: string,
  opts: { signal?: AbortSignal; timeoutMs?: number; method?: string; body?: string; headers?: Record<string, string> } = {},
): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const response = await fetch(url, {
      method: opts.method ?? "GET",
      signal: controller.signal,
      headers: { Accept: "application/json", ...opts.headers },
      body: opts.body,
    });
    if (response.status === 429) throw new Error("Public API rate limit reached");
    if (!response.ok) throw new Error(`Public API returned HTTP ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

export function hexToNumber(value: unknown): number | null {
  if (typeof value !== "string" || !value.startsWith("0x")) return null;
  const n = Number.parseInt(value, 16);
  return Number.isFinite(n) ? n : null;
}

export function hexToBigInt(value: unknown): bigint | null {
  if (typeof value !== "string" || !value.startsWith("0x")) return null;
  try {
    return BigInt(value);
  } catch {
    return null;
  }
}
