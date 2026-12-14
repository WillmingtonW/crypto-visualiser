import type { ConfirmedBlock } from "../data/types";

export type TowerAccentTier = "tip" | "copper" | "teal" | "green";
export type RoofFeature = "beacon" | "spire" | "cooling" | "helipad";
export type MempoolPressureLevel = "calm" | "moderate" | "elevated" | "congested";
export type TruckFeeClass = "express" | "standard" | "economy";

export interface TowerBlueprint {
  block: ConfirmedBlock;
  /** Zero-based recency index: 0 = newest chain tip (closest to camera & gate). */
  recencyIndex: number;
  /** Grid column (0..4) in city district space. */
  col: number;
  /** Grid row (0..2) in city district space (higher row = closer to foreground road). */
  row: number;
  /** World isometric X center of the tower plot. */
  gx: number;
  /** World isometric Y center of the tower plot. */
  gy: number;
  /** Footprint width/depth in world units (typically 0.72–0.84). */
  footprint: number;
  /** Total tower height in world vertical units (scales with block size + fees). */
  heightUnits: number;
  /** Number of architectural setback tiers (1..3). */
  setbackTiers: 1 | 2 | 3;
  /** Window illumination density (0.28..0.95), driven by transaction count. */
  windowDensity: number;
  /** Visual color tier for accent trim and facade lighting. */
  accentTier: TowerAccentTier;
  /** Rooftop industrial detail chosen from block metrics. */
  roofFeature: RoofFeature;
  /** True only for the newest confirmed block at the chain tip. */
  isTip: boolean;
  /** Stable deterministic seed derived from block height for window layout. */
  seed: number;
}

export interface MempoolVisualProfile {
  pressureLevel: MempoolPressureLevel;
  /** Normalized pressure from 0 (calm) to 1 (heavily congested). */
  pressureRatio: number;
  /** Target active trucks rendered on the settlement approach road. */
  targetTruckCount: number;
  /** Fraction of the road length packed into a queue behind the settlement gate. */
  queueRatio: number;
  /** Share of express (high-fee), standard, and economy trucks. */
  classWeights: {
    express: number;
    standard: number;
    economy: number;
  };
  /** Human-readable congestion label for telemetry panel & legend. */
  label: string;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface TowerHitRegion {
  height: number;
  block: ConfirmedBlock;
  /** Screen-space convex polygon silhouette of the tower for accurate pointer hit-testing. */
  polygon: ScreenPoint[];
  /** Anchor point near the top-center of the tower for floating hover card placement. */
  anchor: ScreenPoint;
  /** Painter's depth key (larger = closer to camera). */
  depth: number;
}
