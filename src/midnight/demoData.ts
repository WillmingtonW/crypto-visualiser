/**
 * Typed demo / simulation data layer for Night District.
 *
 * No official Night chain public API was specified. This module produces
 * plausible block height + NIGHT / DUST fields so the district can render
 * without API keys. Swap `fetchNightDistrictSnapshot` for a real explorer
 * client later — keep `NightDemoSnapshot` / `NightBlockSnapshot` as the seam.
 *
 * Optional future: if a documented public Night/Midnight explorer is keyless
 * and CORS-friendly, wire a thin read behind the same function signature.
 */

import type { NightBlockSnapshot, NightDemoSnapshot, NightDistrictBuilding } from "./types";

export const DISTRICT_COLS = 5;
export const DISTRICT_ROWS = 3;
export const PLOT_PITCH = 1.18;

/** Building id that mounts the Night / Midnight logo (selective disclosure target). */
export const LOGO_BUILDING_ID = "night-bldg-2-1";

const BASE_HEIGHT = 1_842_190;

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(col: number, row: number): number {
  return ((col + 1) * 73856093) ^ ((row + 1) * 19349663) ^ 0x4e494748;
}

function makeBlock(col: number, row: number, tipHeight: number, nowMs: number): NightBlockSnapshot {
  const rand = mulberry32(hashSeed(col, row) ^ tipHeight);
  const recency = row * DISTRICT_COLS + col;
  const height = tipHeight - (DISTRICT_COLS * DISTRICT_ROWS - 1 - recency);
  const isPublic = rand() > 0.42;
  const nightActivity = Math.round(40 + rand() * 420 + (isPublic ? 80 : 0));
  // DUST regenerates slowly; seeded so plots look distinct but stable per tip.
  const dustLevel = Math.min(1, Math.max(0.08, 0.25 + rand() * 0.7));

  return {
    height,
    timestamp: nowMs - Math.round(rand() * 45 * 60_000),
    nightActivity,
    dustLevel,
    disclosure: isPublic ? "public" : "shielded",
    label: isPublic ? "Public core" : "Shielded lane",
  };
}

export function buildNightDistrict(tipHeight: number, nowMs: number): NightDistrictBuilding[] {
  const buildings: NightDistrictBuilding[] = [];

  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      const id = `night-bldg-${col}-${row}`;
      const seed = hashSeed(col, row);
      const rand = mulberry32(seed);
      const block = makeBlock(col, row, tipHeight, nowMs);
      const isLogo = id === LOGO_BUILDING_ID;
      const hasNightCore = isLogo || block.disclosure === "public" || rand() > 0.55;

      buildings.push({
        id,
        col,
        row,
        gx: col * PLOT_PITCH,
        gy: row * PLOT_PITCH,
        footprint: 0.72 + rand() * 0.1,
        heightUnits: 1.35 + rand() * 2.4 + (isLogo ? 0.55 : 0),
        hasNightCore,
        holdsLogo: isLogo,
        block: isLogo
          ? {
              ...block,
              disclosure: "public",
              label: "Night mark plaza",
              nightActivity: Math.max(block.nightActivity, 320),
            }
          : block,
        seed,
      });
    }
  }

  return buildings;
}

/**
 * Simulate a slowly advancing tip + regenerating DUST.
 * Pure-ish: callers pass `nowMs` for determinism in tests.
 */
export function simulateNightSnapshot(nowMs: number = Date.now()): NightDemoSnapshot {
  // Advance ~1 block every ~45s of wall time so the tip feels alive without network.
  const tipHeight = BASE_HEIGHT + Math.floor(nowMs / 45_000) % 900;
  const buildings = buildNightDistrict(tipHeight, nowMs).map((b) => {
    // Slow DUST refill oscillation (non-transferable local field).
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.00015 + (b.seed % 97) * 0.1);
    const dustLevel = Math.min(1, Math.max(0.05, b.block.dustLevel * 0.72 + pulse * 0.28));
    return {
      ...b,
      block: { ...b.block, dustLevel },
    };
  });

  return {
    tipHeight,
    buildings,
    sourceLabel: "Demo sim (no Night public API wired)",
    lastUpdatedMs: nowMs,
  };
}

/**
 * API seam: today returns the local sim. Replace body with a keyless explorer
 * fetch when one is available; keep the return type unchanged.
 */
export async function fetchNightDistrictSnapshot(
  signal?: AbortSignal,
): Promise<NightDemoSnapshot> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  // Tiny delay so the UI can show a syncing state without a real network.
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => resolve(), 120);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
  return simulateNightSnapshot(Date.now());
}
