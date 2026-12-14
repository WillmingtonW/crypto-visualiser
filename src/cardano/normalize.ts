import { absoluteSlot } from "./slots";
import type { CardanoBlock, CardanoNetworkExtras, CardanoTip } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export const EMPTY_EXTRAS: CardanoNetworkExtras = {
  txs24h: null,
  blocks24h: null,
  circulationLovelace: null,
  activeStakeLovelace: null,
  poolCount: null,
  epochTxCount: null,
  epochBlockCount: null,
};

/* ------------------------------- Koios ------------------------------- */

export function normalizeKoiosTip(raw: unknown): CardanoTip | null {
  const row = Array.isArray(raw) ? raw[0] : null;
  if (!isRecord(row)) return null;
  const height = num(row.block_height);
  const hash = str(row.hash);
  const epoch = num(row.epoch_no);
  const epochSlot = num(row.epoch_slot);
  const absSlot = num(row.abs_slot);
  const timestamp = num(row.block_time);
  if (height === null || !hash || epoch === null || epochSlot === null || timestamp === null) {
    return null;
  }
  return {
    height,
    hash,
    epoch,
    epochSlot,
    absSlot: absSlot ?? absoluteSlot(epoch, epochSlot),
    timestamp,
  };
}

export function normalizeKoiosBlock(raw: unknown): CardanoBlock | null {
  if (!isRecord(raw)) return null;
  const height = num(raw.block_height);
  const hash = str(raw.hash);
  const epoch = num(raw.epoch_no);
  const epochSlot = num(raw.epoch_slot);
  const timestamp = num(raw.block_time);
  if (height === null || !hash || epoch === null || epochSlot === null || timestamp === null) {
    return null;
  }
  return {
    height,
    hash,
    epoch,
    epochSlot,
    absSlot: num(raw.abs_slot) ?? absoluteSlot(epoch, epochSlot),
    timestamp,
    txCount: num(raw.tx_count) ?? 0,
    size: num(raw.block_size) ?? 0,
    fees: null,
    poolId: str(raw.pool),
  };
}

export function normalizeKoiosBlocks(raw: unknown): CardanoBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeKoiosBlock)
    .filter((b): b is CardanoBlock => b !== null)
    .sort((a, b) => b.height - a.height);
}

export function normalizeKoiosEpochInfo(raw: unknown): Partial<CardanoNetworkExtras> {
  const row = Array.isArray(raw) ? raw[0] : null;
  if (!isRecord(row)) return {};
  return {
    activeStakeLovelace: num(row.active_stake),
    epochTxCount: num(row.tx_count),
    epochBlockCount: num(row.blk_count),
  };
}

/** Parses a PostgREST `Content-Range` header such as `0-0/6180` into the total. */
export function parseContentRangeTotal(header: string | null): number | null {
  if (!header) return null;
  const match = /\/(\d+)$/.exec(header.trim());
  return match ? Number(match[1]) : null;
}

/* ----------------------------- Blockchair ---------------------------- */

export function normalizeBlockchairStats(
  raw: unknown,
): { tip: CardanoTip; extras: Partial<CardanoNetworkExtras> } | null {
  if (!isRecord(raw) || !isRecord(raw.data)) return null;
  const d = raw.data;
  const height = num(d.best_block_height);
  const hash = str(d.best_block_hash);
  const epoch = num(d.best_block_epoch);
  const epochSlot = num(d.best_block_slot);
  const timeText = str(d.best_block_time);
  if (height === null || !hash || epoch === null || epochSlot === null || !timeText) return null;
  const timestamp = Date.parse(`${timeText.replace(" ", "T")}Z`) / 1000;
  if (!Number.isFinite(timestamp)) return null;
  return {
    tip: { height, hash, epoch, epochSlot, absSlot: absoluteSlot(epoch, epochSlot), timestamp },
    extras: {
      txs24h: num(d.transactions_24h),
      blocks24h: num(d.blocks_24h),
      circulationLovelace: num(d.circulation),
    },
  };
}

function coin(value: unknown): number | null {
  if (isRecord(value)) return num(value.getCoin);
  return num(value);
}

export function normalizeBlockchairBlock(raw: unknown, height: number): CardanoBlock | null {
  if (!isRecord(raw) || !isRecord(raw.data)) return null;
  const entry = raw.data[String(height)];
  if (!isRecord(entry) || !isRecord(entry.block) || !isRecord(entry.block.cbsEntry)) return null;
  const b = entry.block.cbsEntry;
  const hash = str(b.cbeBlkHash);
  const epoch = num(b.cbeEpoch);
  const epochSlot = num(b.cbeSlot);
  const timestamp = num(b.cbeTimeIssued);
  if (!hash || epoch === null || epochSlot === null || timestamp === null) return null;
  return {
    height: num(b.cbeBlkHeight) ?? height,
    hash,
    epoch,
    epochSlot,
    absSlot: absoluteSlot(epoch, epochSlot),
    timestamp,
    txCount: num(b.cbeTxNum) ?? 0,
    size: num(b.cbeSize) ?? 0,
    fees: coin(b.cbeFees),
    poolId: str(b.cbeBlockLead),
  };
}

/** Merge blocks by height (newest first), keeping the richest copy of each. */
export function mergeCardanoBlocks(
  existing: CardanoBlock[],
  incoming: CardanoBlock[],
  limit = 24,
): CardanoBlock[] {
  const byHeight = new Map<number, CardanoBlock>();
  for (const b of existing) byHeight.set(b.height, b);
  for (const b of incoming) byHeight.set(b.height, { ...byHeight.get(b.height), ...b });
  return [...byHeight.values()].sort((a, b) => b.height - a.height).slice(0, limit);
}
