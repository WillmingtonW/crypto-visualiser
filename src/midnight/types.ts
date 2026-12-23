import type { ScreenPoint } from "../city/types";

/** Public (unshielded) vs shielded activity on a district plot. */
export type DisclosureKind = "public" | "shielded";

/**
 * Demo / future API block snapshot for Night District.
 * Keep fields stable so a real explorer can replace the sim layer later.
 */
export interface NightBlockSnapshot {
  height: number;
  timestamp: number;
  /** Public-core NIGHT activity units (always-visible public throughput). */
  nightActivity: number;
  /**
   * DUST remaining in the local regenerating field (0..1).
   * Consumed for activity; slowly refills; non-transferable by design.
   */
  dustLevel: number;
  disclosure: DisclosureKind;
  label: string;
}

export interface NightDistrictBuilding {
  id: string;
  /** Grid column */
  col: number;
  /** Grid row (higher = closer to camera) */
  row: number;
  gx: number;
  gy: number;
  footprint: number;
  heightUnits: number;
  /** Steady public NIGHT core (unshielded structure). */
  hasNightCore: boolean;
  /** Central plaza / plot that mounts the brand mark when uncovered. */
  holdsLogo: boolean;
  /** Open plaza pad (no tower) — logo lives here. */
  isPlaza: boolean;
  block: NightBlockSnapshot;
  seed: number;
  /** Sparse neon edge trim on some towers. */
  neonEdge: boolean;
}

export interface NightBuildingHitRegion {
  id: string;
  building: NightDistrictBuilding;
  polygon: ScreenPoint[];
  anchor: ScreenPoint;
  depth: number;
}

export interface DustParticle {
  id: string;
  buildingId: string;
  /** Orbit phase 0..1 around the core. */
  phase: number;
  radius: number;
  height: number;
  size: number;
  life: number;
}

export interface NightWalker {
  id: string;
  /** Progress 0..1 along path. */
  t: number;
  speed: number;
  pathIndex: number;
  /** Lane offset perpendicular to path. */
  lane: number;
}

export interface NightVehicle {
  id: string;
  t: number;
  speed: number;
  pathIndex: number;
  /** Headlight colour tint: teal or green. */
  tint: "teal" | "green";
}

export interface UncoverState {
  /** Building / plaza ids currently selectively disclosed (rain cleared + light pool). */
  uncoveredIds: ReadonlySet<string>;
}

export interface NightDemoSnapshot {
  tipHeight: number;
  buildings: NightDistrictBuilding[];
  sourceLabel: string;
  lastUpdatedMs: number;
}
