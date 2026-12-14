import type {
  ConfirmedBlock,
  MempoolStats,
  ProjectedBlock,
  RecommendedFees,
} from "./types";

const MAX_RETAINED_BLOCKS = 15;

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/**
 * Normalize a single block record from either mempool.space REST `/v1/blocks`
 * or WebSocket `block` / `blocks` events.
 */
export function normalizeBlock(raw: unknown): ConfirmedBlock | null {
  const rec = asRecord(raw);
  if (!rec) return null;

  const id = typeof rec.id === "string" ? rec.id : null;
  const height = toFiniteNumber(rec.height);
  const timestamp = toFiniteNumber(rec.timestamp);
  if (!id || height === null || timestamp === null) return null;

  const txCount = toFiniteNumber(rec.tx_count ?? rec.txCount) ?? 0;
  const size = toFiniteNumber(rec.size) ?? 0;
  const weight = toFiniteNumber(rec.weight) ?? size * 4;

  const extrasRaw = asRecord(rec.extras);
  const poolRaw = asRecord(extrasRaw?.pool);
  const poolName =
    typeof poolRaw?.name === "string" && poolRaw.name.trim() !== ""
      ? poolRaw.name.trim()
      : "Unknown Pool";

  const feeRangeRaw = Array.isArray(extrasRaw?.feeRange) ? extrasRaw.feeRange : [];
  const feeRange = feeRangeRaw
    .map((n) => toFiniteNumber(n))
    .filter((n): n is number => n !== null);

  return {
    id,
    height: Math.round(height),
    timestamp: Math.round(timestamp),
    txCount: Math.max(0, Math.round(txCount)),
    size: Math.max(0, Math.round(size)),
    weight: Math.max(0, Math.round(weight)),
    extras: {
      totalFees: toFiniteNumber(extrasRaw?.totalFees),
      medianFee: toFiniteNumber(extrasRaw?.medianFee),
      feeRange,
      poolName,
      reward: toFiniteNumber(extrasRaw?.reward),
    },
  };
}

/**
 * Merge incoming block(s) into the existing list, deduplicating by height,
 * sorting newest-first, and keeping the latest `MAX_RETAINED_BLOCKS` blocks.
 */
export function mergeBlocks(
  existing: ConfirmedBlock[],
  incoming: ConfirmedBlock[],
  limit = MAX_RETAINED_BLOCKS,
): ConfirmedBlock[] {
  const byHeight = new Map<number, ConfirmedBlock>();
  for (const block of existing) {
    byHeight.set(block.height, block);
  }
  for (const block of incoming) {
    const prev = byHeight.get(block.height);
    if (!prev) {
      byHeight.set(block.height, block);
    } else {
      // Prefer whichever payload carries richer extras (WS block packets sometimes omit extras).
      byHeight.set(block.height, {
        ...prev,
        ...block,
        extras: {
          totalFees: block.extras.totalFees ?? prev.extras.totalFees,
          medianFee: block.extras.medianFee ?? prev.extras.medianFee,
          feeRange: block.extras.feeRange.length > 0 ? block.extras.feeRange : prev.extras.feeRange,
          poolName:
            block.extras.poolName !== "Unknown Pool"
              ? block.extras.poolName
              : prev.extras.poolName,
          reward: block.extras.reward ?? prev.extras.reward,
        },
      });
    }
  }

  return Array.from(byHeight.values())
    .sort((a, b) => b.height - a.height)
    .slice(0, limit);
}

/**
 * Normalize mempool summary stats from either:
 * - REST `/api/mempool`: `{ count, vsize, total_fee }`
 * - WebSocket `mempoolInfo`: `{ size, bytes, total_fee?, mempoolminfee? }`
 *
 * Preserves previously known fields (like `totalFee`) when partial WS frames omit them.
 */
export function normalizeMempoolStats(
  raw: unknown,
  fallback?: MempoolStats | null,
): MempoolStats | null {
  const rec = asRecord(raw);
  if (!rec) return fallback ?? null;

  // WS `mempoolInfo` reports transaction count as `size` and virtual size as `bytes`.
  // REST `/api/mempool` reports transaction count as `count` and virtual size as `vsize`.
  const count = toFiniteNumber(rec.count ?? rec.size);
  const vsize = toFiniteNumber(rec.vsize ?? rec.bytes);

  if (count === null && vsize === null) {
    return fallback ?? null;
  }

  // REST `total_fee` is in satoshis; WS `total_fee` (when present from Bitcoin Core getmempoolinfo)
  // is reported in BTC (a small float like 0.145) whereas satoshis are typically > 10_000.
  let totalFee = toFiniteNumber(rec.total_fee ?? rec.totalFee);
  if (totalFee !== null && rec.count === undefined && rec.size !== undefined && totalFee < 1000) {
    // Convert Bitcoin Core BTC value into satoshis so UI formatting stays uniform.
    totalFee = Math.round(totalFee * 1e8);
  }

  const minFeeRaw = toFiniteNumber(rec.mempoolminfee ?? rec.minFee);
  // Bitcoin Core `mempoolminfee` is BTC/kvB; convert to sat/vB when < 0.1.
  const minFee =
    minFeeRaw !== null ? (minFeeRaw < 0.1 ? minFeeRaw * 1e5 : minFeeRaw) : null;

  return {
    count: Math.max(0, Math.round(count ?? fallback?.count ?? 0)),
    vsize: Math.max(0, Math.round(vsize ?? fallback?.vsize ?? 0)),
    totalFee: totalFee ?? fallback?.totalFee ?? null,
    minFee: minFee ?? fallback?.minFee ?? null,
  };
}

export function normalizeRecommendedFees(
  raw: unknown,
  fallback?: RecommendedFees | null,
): RecommendedFees | null {
  const rec = asRecord(raw);
  if (!rec) return fallback ?? null;

  const fastestFee = toFiniteNumber(rec.fastestFee);
  const halfHourFee = toFiniteNumber(rec.halfHourFee);
  const hourFee = toFiniteNumber(rec.hourFee);
  const economyFee = toFiniteNumber(rec.economyFee);
  const minimumFee = toFiniteNumber(rec.minimumFee);

  if (
    fastestFee === null &&
    halfHourFee === null &&
    hourFee === null &&
    economyFee === null &&
    minimumFee === null
  ) {
    return fallback ?? null;
  }

  return {
    fastestFee: fastestFee ?? fallback?.fastestFee ?? 1,
    halfHourFee: halfHourFee ?? fallback?.halfHourFee ?? 1,
    hourFee: hourFee ?? fallback?.hourFee ?? 1,
    economyFee: economyFee ?? fallback?.economyFee ?? 1,
    minimumFee: minimumFee ?? fallback?.minimumFee ?? 1,
  };
}

export function normalizeProjectedBlocks(raw: unknown): ProjectedBlock[] {
  if (!Array.isArray(raw)) return [];
  const results: ProjectedBlock[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    if (!rec) continue;
    const blockVSize = toFiniteNumber(rec.blockVSize);
    const nTx = toFiniteNumber(rec.nTx);
    if (blockVSize === null || nTx === null) continue;
    const feeRange = Array.isArray(rec.feeRange)
      ? rec.feeRange.map((n) => toFiniteNumber(n)).filter((n): n is number => n !== null)
      : [];
    results.push({
      blockSize: toFiniteNumber(rec.blockSize) ?? blockVSize,
      blockVSize,
      nTx: Math.max(0, Math.round(nTx)),
      totalFees: toFiniteNumber(rec.totalFees) ?? 0,
      medianFee: toFiniteNumber(rec.medianFee) ?? 0,
      feeRange,
    });
  }
  return results;
}

export interface WsPatch {
  newBlock?: ConfirmedBlock;
  blocks?: ConfirmedBlock[];
  mempool?: MempoolStats;
  fees?: RecommendedFees;
  projectedBlocks?: ProjectedBlock[];
}

/**
 * Parse a mempool.space WebSocket message into a typed partial state update.
 */
export function parseMempoolWsMessage(
  payload: unknown,
  currentMempool?: MempoolStats | null,
  currentFees?: RecommendedFees | null,
): WsPatch {
  const msg = asRecord(payload);
  if (!msg) return {};

  const patch: WsPatch = {};

  if (msg.block) {
    const normalized = normalizeBlock(msg.block);
    if (normalized) patch.newBlock = normalized;
  }

  if (Array.isArray(msg.blocks)) {
    const parsed = msg.blocks
      .map((item) => normalizeBlock(item))
      .filter((b): b is ConfirmedBlock => b !== null);
    if (parsed.length > 0) patch.blocks = parsed;
  }

  if (msg.mempoolInfo) {
    const normalized = normalizeMempoolStats(msg.mempoolInfo, currentMempool);
    if (normalized) patch.mempool = normalized;
  }

  if (msg.fees) {
    const normalized = normalizeRecommendedFees(msg.fees, currentFees);
    if (normalized) patch.fees = normalized;
  }

  const projectedRaw = msg["mempool-blocks"] ?? msg.mempoolBlocks;
  if (Array.isArray(projectedRaw)) {
    const normalized = normalizeProjectedBlocks(projectedRaw);
    if (normalized.length > 0) patch.projectedBlocks = normalized;
  }

  return patch;
}
