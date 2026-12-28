/** Small rectangular DUST meter for one NIGHT core. */

export interface DustBar {
  width: number;
  height: number;
  fill: number;
  alpha: number;
}

function clampDust(dust: number): number {
  if (!Number.isFinite(dust)) return 0;
  return Math.max(0, Math.min(1, dust));
}

/** Track stays small. Fill follows the regenerating Dust around that core. */
export function dustBar(dust: number): DustBar {
  const level = clampDust(dust);
  return {
    width: 11 + level * 3,
    height: 3.2,
    fill: 0.1 + level * 0.9,
    alpha: 0.64 + level * 0.3,
  };
}
