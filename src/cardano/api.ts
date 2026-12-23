import {
  EMPTY_EXTRAS,
  normalizeBlockchairBlock,
  normalizeBlockchairStats,
  normalizeKoiosBlocks,
  normalizeKoiosEpochInfo,
  normalizeKoiosTip,
  parseContentRangeTotal,
} from "./normalize";
import type { CardanoBlock, CardanoNetworkExtras, CardanoSourceId, CardanoTip } from "./types";

/**
 * Keyless public Cardano data sources, tried in order:
 *  1. Koios through a same-origin `/koios` proxy (Vite dev server, or any build with
 *     `VITE_KOIOS_PROXY=1` behind a matching proxy). api.koios.rest does not send CORS headers
 *     on GET responses, so the browser cannot call it directly.
 *  2. Blockchair's public Cardano endpoints, which send `Access-Control-Allow-Origin: *`
 *     and work from any static host.
 */
export const KOIOS_PROXY_BASE = "/koios";
export const BLOCKCHAIR_BASE = "https://api.blockchair.com/cardano";

const REQUEST_TIMEOUT_MS = 10_000;

export class RateLimitError extends Error {
  constructor() {
    super("Public Cardano API rate limit reached");
  }
}

export class NotFoundError extends Error {
  constructor() {
    super("not found");
  }
}

interface FetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

async function fetchResponse(url: string, opts: FetchOptions = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), opts.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json", ...opts.headers },
    });
    if (response.status === 402 || response.status === 429) throw new RateLimitError();
    if (response.status === 404) throw new NotFoundError();
    if (!response.ok) throw new Error(`Cardano API returned HTTP ${response.status}`);
    return response;
  } finally {
    window.clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

export async function fetchCardanoJson(url: string, opts: FetchOptions = {}): Promise<unknown> {
  const response = await fetchResponse(url, opts);
  return response.json();
}

export interface CardanoSource {
  id: CardanoSourceId;
  label: string;
  fetchTip: (
    signal: AbortSignal,
    timeoutMs?: number,
  ) => Promise<{ tip: CardanoTip; extras: Partial<CardanoNetworkExtras> }>;
  /** Blocks with height in [fromHeight, toHeight]; missing ones are simply omitted. */
  fetchBlocks: (fromHeight: number, toHeight: number, signal: AbortSignal) => Promise<CardanoBlock[]>;
  /** Slower-moving network totals. */
  fetchExtras: (signal: AbortSignal) => Promise<Partial<CardanoNetworkExtras>>;
}

const KOIOS_BLOCK_SELECT =
  "hash,epoch_no,abs_slot,epoch_slot,block_height,block_time,tx_count,block_size,pool";

function createKoiosSource(base: string): CardanoSource {
  return {
    id: "koios-proxy",
    label: "Koios (public API via local proxy)",
    async fetchTip(signal, timeoutMs) {
      const tip = normalizeKoiosTip(await fetchCardanoJson(`${base}/tip`, { signal, timeoutMs }));
      if (!tip) throw new Error("Unexpected Koios /tip response");
      return { tip, extras: {} };
    },
    async fetchBlocks(fromHeight, toHeight, signal) {
      const limit = Math.max(1, toHeight - fromHeight + 1);
      const raw = await fetchCardanoJson(
        `${base}/blocks?block_height=gte.${fromHeight}&order=block_height.desc&limit=${limit}&select=${KOIOS_BLOCK_SELECT}`,
        { signal },
      );
      return normalizeKoiosBlocks(raw).filter((b) => b.height <= toHeight);
    },
    async fetchExtras(signal) {
      const extras: Partial<CardanoNetworkExtras> = {};
      const [epoch, totals, pools] = await Promise.allSettled([
        fetchCardanoJson(`${base}/epoch_info?limit=1&order=epoch_no.desc`, { signal }),
        fetchCardanoJson(`${base}/totals?limit=1&order=epoch_no.desc`, { signal }),
        fetchResponse(`${base}/pool_list?pool_status=eq.registered&select=pool_id_bech32&limit=1`, {
          signal,
          headers: { Prefer: "count=exact" },
        }),
      ]);
      if (epoch.status === "fulfilled") Object.assign(extras, normalizeKoiosEpochInfo(epoch.value));
      if (totals.status === "fulfilled" && Array.isArray(totals.value)) {
        const circulation = Number((totals.value[0] as { circulation?: string } | undefined)?.circulation);
        if (Number.isFinite(circulation)) extras.circulationLovelace = circulation;
      }
      if (pools.status === "fulfilled") {
        extras.poolCount = parseContentRangeTotal(pools.value.headers.get("content-range"));
      }
      return extras;
    },
  };
}

function createBlockchairSource(): CardanoSource {
  return {
    id: "blockchair",
    label: "Blockchair (public API)",
    async fetchTip(signal, timeoutMs) {
      const parsed = normalizeBlockchairStats(
        await fetchCardanoJson(`${BLOCKCHAIR_BASE}/stats`, { signal, timeoutMs }),
      );
      if (!parsed) throw new Error("Unexpected Blockchair /stats response");
      return parsed;
    },
    async fetchBlocks(fromHeight, toHeight, signal) {
      const heights: number[] = [];
      for (let h = toHeight; h >= fromHeight; h--) heights.push(h);
      const out: CardanoBlock[] = [];
      let cursor = 0;
      const worker = async () => {
        while (cursor < heights.length && !signal.aborted) {
          const height = heights[cursor++];
          try {
            const raw = await fetchCardanoJson(`${BLOCKCHAIR_BASE}/raw/block/${height}`, { signal });
            const block = normalizeBlockchairBlock(raw, height);
            if (block) out.push(block);
          } catch (err) {
            if (err instanceof RateLimitError) throw err;
            if (signal.aborted) return;
          }
        }
      };
      await Promise.all([worker(), worker()]);
      return out.sort((a, b) => b.height - a.height);
    },
    async fetchExtras(signal) {
      const parsed = normalizeBlockchairStats(
        await fetchCardanoJson(`${BLOCKCHAIR_BASE}/stats`, { signal }),
      );
      return parsed?.extras ?? {};
    },
  };
}

export const KOIOS_PROXY_SOURCE = createKoiosSource(KOIOS_PROXY_BASE);
export const BLOCKCHAIR_SOURCE = createBlockchairSource();

/** The Koios proxy is used when it answers a quick /tip probe; Blockchair is the always-on fallback. */
export async function detectCardanoSource(signal: AbortSignal): Promise<CardanoSource> {
  const proxyEnabled =
    import.meta.env.DEV || (import.meta.env.VITE_KOIOS_PROXY as string | undefined) === "1";
  if (proxyEnabled) {
    try {
      await KOIOS_PROXY_SOURCE.fetchTip(signal, 4_000);
      return KOIOS_PROXY_SOURCE;
    } catch {
      // Proxy not available: fall through to the CORS-enabled public API.
    }
  }
  return BLOCKCHAIR_SOURCE;
}

export { EMPTY_EXTRAS };
