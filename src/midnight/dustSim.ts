import type { DustParticle, NightDistrictBuilding } from "./types";

/** Slow regenerating DUST field around NIGHT cores. */
export function seedDustField(buildings: NightDistrictBuilding[]): DustParticle[] {
  const particles: DustParticle[] = [];
  for (const b of buildings) {
    if (!b.hasNightCore) continue;
    const count = 5 + (b.seed % 4);
    for (let i = 0; i < count; i++) {
      particles.push({
        id: `${b.id}-dust-${i}`,
        buildingId: b.id,
        phase: ((b.seed + i * 17) % 1000) / 1000,
        radius: 0.22 + ((b.seed + i * 3) % 40) / 100,
        height: 0.35 + ((b.seed + i * 11) % 50) / 40,
        size: 1.2 + ((b.seed + i) % 5) * 0.35,
        life: b.block.dustLevel,
      });
    }
  }
  return particles;
}

/** Advance DUST slowly; consume slightly when public activity is high. */
export function stepDustField(
  particles: DustParticle[],
  buildings: NightDistrictBuilding[],
  dtMs: number,
): DustParticle[] {
  const byId = new Map(buildings.map((b) => [b.id, b]));
  const t = dtMs * 0.00008;

  return particles.map((p) => {
    const b = byId.get(p.buildingId);
    if (!b) return p;
    const consume = b.block.disclosure === "public" ? b.block.nightActivity / 8000 : 0;
    const refill = 0.00004 * dtMs;
    const life = Math.min(1, Math.max(0.05, p.life - consume + refill));
    return {
      ...p,
      phase: (p.phase + t * (0.35 + life * 0.4)) % 1,
      life,
      height: p.height,
    };
  });
}
