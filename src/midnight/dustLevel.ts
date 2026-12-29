import { clampDust } from "./dustBar";

/** Live Midnight counters used to derive remaining Dust in each core. */
export interface LiveDustCounters {
  timestampMs: number;
  txCount: number;
  dustGenerationEndIndex: number;
  dustCommitmentEndIndex: number;
}

/**
 * Remaining Dust for one core (0..1), linked to live Midnight generation,
 * commitment, tip time and recent transaction activity.
 */
export function remainingDust(seed: number, live: LiveDustCounters): number {
  const local = (Math.abs(seed) % 1000) / 1000;
  const regen = 0.5 + 0.5 * Math.sin(live.timestampMs / 90_000 + local * 6.2);
  const generation = (Math.max(0, live.dustGenerationEndIndex) % 240) / 240;
  const commitment = (Math.max(0, live.dustCommitmentEndIndex) % 180) / 180;
  const spend = Math.min(1, Math.max(0, live.txCount) / 12);
  const level = 0.55 * local
    + 0.25 * regen
    + 0.2 * generation
    - 0.18 * commitment * (0.35 + local)
    - 0.22 * spend * (1 - local * 0.4);
  return clampDust(level);
}
