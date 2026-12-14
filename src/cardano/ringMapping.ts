import type { CardanoBlock } from "./types";

export const RING_SLOTS = 10;
export const RING_RADIUS = 2.5;
export const LANE_RADIUS = 1.72;
export const PLAZA_RADIUS = 1.32;

/** Screen-top of the isometric diamond: where epoch progress and slot 0 begin. */
export const RING_START_ANGLE = (225 * Math.PI) / 180;
export const SLOT_ARC = (Math.PI * 2) / RING_SLOTS;

export type RingAccent = "tip" | "teal" | "green" | "copper";
export type FacadePattern = "traces" | "lattice" | "ledger";

export interface RingBuilding {
  block: CardanoBlock;
  /** Fixed ring position: height modulo RING_SLOTS, so blocks keep their place until replaced. */
  slot: number;
  /** 0 = chain tip. */
  recencyIndex: number;
  heightUnits: number;
  /** Circumradius of the prism footprint in world units. */
  radius: number;
  sides: 4 | 6 | 8;
  tiers: 1 | 2;
  pattern: FacadePattern;
  /** 0.25 .. 0.95: share of lit facade cells, driven by transaction count. */
  density: number;
  accent: RingAccent;
  isTip: boolean;
  seed: number;
}

export function slotForHeight(height: number): number {
  return ((height % RING_SLOTS) + RING_SLOTS) % RING_SLOTS;
}

/** World angle of a slot for a given ring rotation. */
export function slotAngle(slot: number, rotation: number): number {
  return RING_START_ANGLE + slot * SLOT_ARC + rotation;
}

/** Stable 32-bit seed derived from a block hash (falls back to the height). */
export function seedFromBlock(block: Pick<CardanoBlock, "hash" | "height">): number {
  const hex = block.hash.slice(0, 8);
  const parsed = /^[0-9a-f]{8}$/i.test(hex) ? parseInt(hex, 16) : NaN;
  return Number.isFinite(parsed) ? parsed >>> 0 : (block.height * 2654435761) >>> 0;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function heightUnitsFor(block: Pick<CardanoBlock, "txCount" | "size">): number {
  const txShare = Math.sqrt(clamp01(block.txCount / 60));
  const sizeShare = Math.sqrt(clamp01(block.size / 60_000));
  return 0.85 + 1.5 * (0.6 * txShare + 0.4 * sizeShare);
}

const SIDES: ReadonlyArray<RingBuilding["sides"]> = [4, 8, 6];
const PATTERNS: ReadonlyArray<FacadePattern> = ["traces", "lattice", "ledger"];

/**
 * Maps the newest confirmed blocks onto the ring. Only the latest RING_SLOTS heights are kept, so
 * each new block replaces the oldest one in its slot (the loop consuming its own tail).
 */
export function mapBlocksToRing(blocks: readonly CardanoBlock[]): RingBuilding[] {
  const sorted = [...blocks].sort((a, b) => b.height - a.height);
  const tipHeight = sorted[0]?.height;
  if (tipHeight === undefined) return [];
  const visible = sorted.filter((b) => b.height > tipHeight - RING_SLOTS);

  const topFees = visible.reduce((best, b) => Math.max(best, b.fees ?? 0), 0);

  return visible.map((block) => {
    const seed = seedFromBlock(block);
    const isTip = block.height === tipHeight;
    let accent: RingAccent = "teal";
    if (isTip) accent = "tip";
    else if (topFees > 0 && block.fees === topFees) accent = "copper";
    else if (block.txCount >= 50) accent = "green";

    return {
      block,
      slot: slotForHeight(block.height),
      recencyIndex: tipHeight - block.height,
      heightUnits: heightUnitsFor(block),
      radius: 0.5 + ((seed >>> 3) % 7) * 0.012,
      sides: SIDES[seed % SIDES.length],
      tiers: block.txCount >= 8 ? 2 : 1,
      pattern: PATTERNS[(seed >>> 5) % PATTERNS.length],
      density: 0.25 + 0.7 * Math.sqrt(clamp01(block.txCount / 60)),
      accent,
      isTip,
      seed,
    };
  });
}
