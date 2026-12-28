/**
 * Typed demo / simulation data layer for Night District.
 *
 * No official Night chain public API was specified. This module produces
 * plausible block height + NIGHT / DUST fields so the district can render
 * without API keys. Swap `fetchNightDistrictSnapshot` for a real explorer
 * client later — keep `NightDemoSnapshot` / `NightBlockSnapshot` as the seam.
 */

import type { NightBlockSnapshot, NightDemoSnapshot, NightDistrictBuilding } from "./types";

/** Wider district so the camera can pull back without a tight cluster. */
export const DISTRICT_COLS = 7;
export const DISTRICT_ROWS = 5;
/** Extra pitch leaves street corridors between plots. */
export const PLOT_PITCH = 1.42;

/** Central plaza cell — open square; Night logo reveals here only. */
export const PLAZA_COL = 3;
export const PLAZA_ROW = 2;

/** Selective-disclosure id for the central plaza (not a tower). */
export const LOGO_PLAZA_ID = "night-plaza-center";

/** @deprecated use LOGO_PLAZA_ID — kept as alias for older tests/imports. */
export const LOGO_BUILDING_ID = LOGO_PLAZA_ID;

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
  // Geometry and disclosure stay tied to the plot, not the advancing tip.
  const rand = mulberry32(hashSeed(col, row));
  const recency = row * DISTRICT_COLS + col;
  const height = tipHeight - (DISTRICT_COLS * DISTRICT_ROWS - 1 - recency);
  const isPublic = rand() > 0.42;
  const nightActivity = Math.round(40 + rand() * 420 + (isPublic ? 80 : 0));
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

function makePlaza(tipHeight: number, nowMs: number): NightDistrictBuilding {
  const seed = hashSeed(PLAZA_COL, PLAZA_ROW) ^ 0x504c5a41;
  return {
    id: LOGO_PLAZA_ID,
    col: PLAZA_COL,
    row: PLAZA_ROW,
    gx: PLAZA_COL * PLOT_PITCH,
    gy: PLAZA_ROW * PLOT_PITCH,
    footprint: 1.55,
    heightUnits: 0,
    hasNightCore: true,
    holdsLogo: true,
    isPlaza: true,
    neonEdge: false,
    block: {
      height: tipHeight,
      timestamp: nowMs,
      nightActivity: 420,
      dustLevel: 0.72,
      disclosure: "public",
      label: "Night mark plaza",
    },
    seed,
  };
}

export function buildNightDistrict(tipHeight: number, nowMs: number): NightDistrictBuilding[] {
  const buildings: NightDistrictBuilding[] = [makePlaza(tipHeight, nowMs)];

  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      if (col === PLAZA_COL && row === PLAZA_ROW) continue;

      const id = `night-bldg-${col}-${row}`;
      const seed = hashSeed(col, row);
      const rand = mulberry32(seed);
      const block = makeBlock(col, row, tipHeight, nowMs);
      const distFromPlaza = Math.hypot(col - PLAZA_COL, row - PLAZA_ROW);

      // Varied heights: taller toward the back (low row), mid-rises near plaza, low street edge.
      const backBias = (DISTRICT_ROWS - 1 - row) * 0.55;
      const plazaDip = Math.max(0, 1.1 - distFromPlaza * 0.35);
      const heightUnits = 0.95 + rand() * 2.8 + backBias - plazaDip * 0.45;

      buildings.push({
        id,
        col,
        row,
        gx: col * PLOT_PITCH,
        gy: row * PLOT_PITCH,
        footprint: 0.58 + rand() * 0.22,
        heightUnits: Math.max(0.75, heightUnits),
        hasNightCore: block.disclosure === "public" || rand() > 0.5,
        holdsLogo: false,
        isPlaza: false,
        neonEdge: rand() > 0.62,
        block,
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
  const tipHeight = BASE_HEIGHT + Math.floor(nowMs / 45_000) % 900;
  const buildings = buildNightDistrict(tipHeight, nowMs).map((b) => {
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
