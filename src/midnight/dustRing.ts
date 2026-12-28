/** Geometry for the regenerating DUST ring around one NIGHT core. */

export interface DustRing {
  radius: number;
  alpha: number;
  width: number;
}

function clampDust(dust: number): number {
  if (!Number.isFinite(dust)) return 0;
  return Math.max(0, Math.min(1, dust));
}

/** How far a ring travels. A fuller field reaches farther and reads stronger. */
export function dustReach(dust: number): number {
  return 22 + clampDust(dust) * 46;
}

export function dustRing(dust: number, phase: number): DustRing {
  const level = clampDust(dust);
  const travel = ((phase % 1) + 1) % 1;
  return {
    radius: 8 + travel * dustReach(level),
    alpha: (0.42 + level * 0.55) * (1 - travel * 0.35),
    width: 2.2 + level * 2.6,
  };
}

/** Soft field under the expanding stroke. Radius and strength follow the same Dust. */
export function dustHalo(dust: number): DustRing {
  const level = clampDust(dust);
  return {
    radius: 14 + level * 34,
    alpha: 0.1 + level * 0.28,
    width: 0,
  };
}
