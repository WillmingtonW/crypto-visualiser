import type { CardanoBlock, CardanoTip } from "./types";

export const EPOCH_SLOTS = 432_000;
export const SHELLEY_FIRST_EPOCH = 208;
const BYRON_SLOTS = 4_492_800;
export const AVG_BLOCK_SECONDS = 20;

/** Absolute slot for a Shelley-era (epoch >= 208) epoch and slot-in-epoch. */
export function absoluteSlot(epoch: number, epochSlot: number): number {
  return BYRON_SLOTS + (epoch - SHELLEY_FIRST_EPOCH) * EPOCH_SLOTS + epochSlot;
}

export function epochProgress(epochSlot: number): number {
  return Math.min(1, Math.max(0, epochSlot / EPOCH_SLOTS));
}

/** One slot per second: roll the last known tip forward to estimate the live slot. */
export function estimateEpochSlot(tip: Pick<CardanoTip, "epochSlot" | "timestamp">, nowMs: number): number {
  const elapsed = Math.max(0, Math.floor(nowMs / 1000 - tip.timestamp));
  return Math.min(EPOCH_SLOTS - 1, tip.epochSlot + elapsed);
}

export function secondsToEpochEnd(epochSlot: number): number {
  return Math.max(0, EPOCH_SLOTS - epochSlot);
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

/** Mean seconds between blocks across a set of recent blocks, or null with fewer than two. */
export function averageBlockInterval(blocks: readonly CardanoBlock[]): number | null {
  if (blocks.length < 2) return null;
  const sorted = [...blocks].sort((a, b) => b.height - a.height);
  const newest = sorted[0];
  const oldest = sorted[sorted.length - 1];
  const span = newest.timestamp - oldest.timestamp;
  const count = newest.height - oldest.height;
  return count > 0 && span >= 0 ? span / count : null;
}
