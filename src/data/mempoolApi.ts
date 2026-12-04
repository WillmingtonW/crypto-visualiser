import {
  mergeBlocks,
  normalizeBlock,
  normalizeMempoolStats,
  normalizeProjectedBlocks,
  normalizeRecommendedFees,
} from "./mempoolNormalize";
import type {
  ConfirmedBlock,
  MempoolStats,
  ProjectedBlock,
  RecommendedFees,
  SettlementSnapshot,
} from "./types";

export const MEMPOOL_REST_BASE = "https://mempool.space/api";
export const MEMPOOL_WS_URL = "wss://mempool.space/api/v1/ws";

const REQUEST_TIMEOUT_MS = 12_000;

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`mempool.space returned HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export async function fetchRecentBlocks(signal?: AbortSignal): Promise<ConfirmedBlock[]> {
  const firstPageRaw = await fetchJson(`${MEMPOOL_REST_BASE}/v1/blocks`, signal);
  const firstPage = Array.isArray(firstPageRaw)
    ? firstPageRaw
        .map((item) => normalizeBlock(item))
        .filter((block): block is ConfirmedBlock => block !== null)
    : [];

  if (firstPage.length === 0) return [];

  // Fetch a second batch of older blocks so the city skyline fills 15 towers.
  const oldestHeight = firstPage[firstPage.length - 1].height;
  if (oldestHeight > 1) {
    try {
      const secondPageRaw = await fetchJson(
        `${MEMPOOL_REST_BASE}/v1/blocks/${oldestHeight - 1}`,
        signal,
      );
      const secondPage = Array.isArray(secondPageRaw)
        ? secondPageRaw
            .map((item) => normalizeBlock(item))
            .filter((block): block is ConfirmedBlock => block !== null)
        : [];
      return mergeBlocks(firstPage, secondPage, 15);
    } catch {
      // Fall back cleanly to the latest 10 blocks if the second page fails.
      return mergeBlocks([], firstPage, 15);
    }
  }

  return mergeBlocks([], firstPage, 15);
}

const DEFAULT_MEMPOOL: MempoolStats = {
  count: 0,
  vsize: 0,
  totalFee: null,
  minFee: null,
};

const DEFAULT_FEES: RecommendedFees = {
  fastestFee: 1,
  halfHourFee: 1,
  hourFee: 1,
  economyFee: 1,
  minimumFee: 1,
};

export async function fetchSettlementSnapshot(
  signal?: AbortSignal,
): Promise<SettlementSnapshot> {
  const [blocksRes, mempoolRes, feesRes, projectedRes] = await Promise.allSettled([
    fetchRecentBlocks(signal),
    fetchJson(`${MEMPOOL_REST_BASE}/mempool`, signal),
    fetchJson(`${MEMPOOL_REST_BASE}/v1/fees/recommended`, signal),
    fetchJson(`${MEMPOOL_REST_BASE}/v1/fees/mempool-blocks`, signal),
  ]);

  const blocks = blocksRes.status === "fulfilled" ? blocksRes.value : [];
  if (blocks.length === 0 && blocksRes.status === "rejected") {
    throw blocksRes.reason instanceof Error
      ? blocksRes.reason
      : new Error("Unable to load Bitcoin blocks from mempool.space");
  }

  const mempool =
    mempoolRes.status === "fulfilled"
      ? (normalizeMempoolStats(mempoolRes.value) ?? DEFAULT_MEMPOOL)
      : DEFAULT_MEMPOOL;

  const fees =
    feesRes.status === "fulfilled"
      ? (normalizeRecommendedFees(feesRes.value) ?? DEFAULT_FEES)
      : DEFAULT_FEES;

  const projectedBlocks: ProjectedBlock[] =
    projectedRes.status === "fulfilled" ? normalizeProjectedBlocks(projectedRes.value) : [];

  return {
    blocks,
    mempool,
    fees,
    projectedBlocks,
    lastUpdatedMs: Date.now(),
  };
}
