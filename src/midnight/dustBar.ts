/** Small rectangular DUST meter for one NIGHT core. */

export interface DustBar {
  width: number;
  height: number;
  fill: number;
  alpha: number;
}

export function clampDust(dust: number): number {
  if (!Number.isFinite(dust)) return 0;
  return Math.max(0, Math.min(1, dust));
}

/** Track stays small. Fill is the remaining Dust percentage for that core. */
export function dustBar(dust: number): DustBar {
  const level = clampDust(dust);
  return {
    width: 12,
    height: 3.2,
    fill: level,
    alpha: 0.7 + level * 0.24,
  };
}
