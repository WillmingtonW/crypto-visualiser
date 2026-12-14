import type {
  ConfirmedBlock,
  MempoolStats,
  ProjectedBlock,
  RecommendedFees,
} from "../data/types";
import type {
  MempoolPressureLevel,
  MempoolVisualProfile,
  RoofFeature,
  TowerAccentTier,
  TowerBlueprint,
  TruckFeeClass,
} from "./types";

/**
 * City district layout constants (in isometric world units).
 *
 * The 5-column × 3-row block district sits directly behind the foreground
 * Settlement Road and Settlement Gate:
 *   - Row 2 (highest gy) is closest to the camera and Settlement Gate.
 *   - Row 0 (lowest gy) forms the deep background skyline silhouette.
 *
 * Newest confirmed blocks are placed in the foreground row first (right-to-left
 * starting right beside the Settlement Gate) so the 1.8s construction rise
 * animation is immediately prominent when a new block arrives.
 */
export const DISTRICT_COLS = 5;
export const DISTRICT_ROWS = 3;
export const PLOT_PITCH = 1.24;

/** Ordered plot coordinates from newest (index 0, foreground gate side) to oldest (index 14, far skyline). */
const SLOT_ORDER: ReadonlyArray<{ col: number; row: number }> = [
  // Row 2 (front row, closest to camera & Settlement Gate)
  { col: 4, row: 2 },
  { col: 3, row: 2 },
  { col: 2, row: 2 },
  { col: 1, row: 2 },
  { col: 0, row: 2 },
  // Row 1 (mid-town industrial core)
  { col: 4, row: 1 },
  { col: 3, row: 1 },
  { col: 2, row: 1 },
  { col: 1, row: 1 },
  { col: 0, row: 1 },
  // Row 0 (far skyline ridge)
  { col: 4, row: 0 },
  { col: 3, row: 0 },
  { col: 2, row: 0 },
  { col: 1, row: 0 },
  { col: 0, row: 0 },
];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Data-to-visual mapping for confirmed Bitcoin blocks -> isometric industrial towers.
 *
 * Visual mapping rules:
 * - Tower Height: 68% driven by block size (0.4 MB..3.2 MB) + 32% driven by fee revenue
 *   (0..1.5 BTC, logarithmic curve) -> yields [1.45, 4.65] world height units so typical
 *   1.5–2.2 MB blocks form a crisp, varied architectural skyline rather than uniform cubes.
 * - Setback Tiers (1..3): larger / higher-fee blocks gain stepped industrial crowns.
 * - Window Density (0.30..0.94): scales with `txCount` (up to 4,500 txs).
 * - Accent Tier:
 *     * `tip`    (#F7931A Bitcoin orange) -> strictly reserved for index 0 (chain tip).
 *     * `copper` (#E07A3A restrained copper) -> high-fee blocks (>= 18 sat/vB median or >= 0.45 BTC fees).
 *     * `green`  (#76B900 NVIDIA green) -> high-throughput blocks (>= 3,200 txs).
 *     * `teal`   (#00C9A7 signature TRB teal) -> standard confirmed settlement blocks.
 */
export function mapBlocksToTowers(blocks: ConfirmedBlock[]): TowerBlueprint[] {
  const capped = blocks.slice(0, SLOT_ORDER.length);

  return capped.map((block, recencyIndex) => {
    const slot = SLOT_ORDER[recencyIndex];
    const isTip = recencyIndex === 0;

    // 1. Size factor (bytes -> MB): typical full Bitcoin block is ~1.4–2.4 MB, max ~4 MB.
    const sizeMb = block.size / 1_000_000;
    const sizeNorm = clamp((sizeMb - 0.35) / 2.25, 0, 1);

    // 2. Fee factor (satoshis -> BTC): logarithmic response so both 0.05 BTC and 1.2 BTC differentiate.
    const totalFeesBtc = (block.extras.totalFees ?? 0) / 1e8;
    const feeNorm = clamp(Math.log1p(totalFeesBtc * 6) / Math.log1p(9), 0, 1);

    // Subtle deterministic architectural variance (+/- 0.16) so consecutive similar blocks look organic.
    const archJitter = (((block.height * 2654435761) >>> 0) % 100) / 100 - 0.5;
    const heightUnits = Number(
      clamp(1.5 + sizeNorm * 2.1 + feeNorm * 1.05 + archJitter * 0.28, 1.35, 4.75).toFixed(3),
    );

    // 3. Footprint & stepped setback tiers scale with block weight & total height.
    const weightNorm = clamp(block.weight / 4_000_000, 0.25, 1);
    const footprint = Number((0.72 + weightNorm * 0.12).toFixed(3));
    const setbackTiers: 1 | 2 | 3 =
      heightUnits >= 3.45 ? 3 : heightUnits >= 2.35 ? 2 : 1;

    // 4. Window illumination density reflects transaction activity inside the block.
    const windowDensity = Number(clamp(0.28 + (block.txCount / 4200) * 0.66, 0.28, 0.94).toFixed(3));

    // 5. Accent color tier.
    const medianFee = block.extras.medianFee ?? 0;
    let accentTier: TowerAccentTier = "teal";
    if (isTip) {
      accentTier = "tip";
    } else if (medianFee >= 18 || totalFeesBtc >= 0.45) {
      accentTier = "copper";
    } else if (block.txCount >= 3200) {
      accentTier = "green";
    }

    // 6. Rooftop industrial silhouette feature.
    let roofFeature: RoofFeature = "cooling";
    if (isTip) {
      roofFeature = "beacon";
    } else if (setbackTiers === 3) {
      roofFeature = block.height % 2 === 0 ? "spire" : "cooling";
    } else if (block.txCount >= 3000) {
      roofFeature = "helipad";
    }

    // Center the 5x3 district neatly around gx in [0..5.2], gy in [0..2.7]
    const gx = slot.col * PLOT_PITCH;
    const gy = slot.row * PLOT_PITCH;

    return {
      block,
      recencyIndex,
      col: slot.col,
      row: slot.row,
      gx,
      gy,
      footprint,
      heightUnits,
      setbackTiers,
      windowDensity,
      accentTier,
      roofFeature,
      isTip,
      seed: (block.height * 1664525 + 1013904223) >>> 0,
    };
  });
}

/**
 * Data-to-visual mapping for live mempool state -> cargo truck fleet & queue pressure.
 *
 * - Mempool `vsize` (in MvB) + `count` (tx count) + `fastestFee` drive overall pressure [0..1].
 * - Target truck count scales smoothly from 6 (calm) up to 24 (congested highway).
 * - Queue ratio governs how far back from the Settlement Gate trucks compress and idle.
 * - Fee tiers (from recommended fees / projected blocks) set the express/standard/economy mix.
 */
export function computeMempoolVisuals(
  mempool: MempoolStats,
  fees: RecommendedFees,
  projectedBlocks: ProjectedBlock[],
): MempoolVisualProfile {
  const mvBytes = mempool.vsize / 1_000_000;
  // 1 block is ~1 MvB; 5 MvB is light, 35 MvB is moderate, 120+ MvB is heavy backlog.
  const vsizePressure = clamp(Math.log1p(mvBytes / 8) / Math.log1p(16), 0, 1);
  const feePressure = clamp(Math.log1p(fees.fastestFee / 4) / Math.log1p(25), 0, 1);
  const countPressure = clamp(mempool.count / 180_000, 0, 1);

  const pressureRatio = Number(
    clamp(vsizePressure * 0.5 + feePressure * 0.35 + countPressure * 0.15, 0.05, 1).toFixed(3),
  );

  let pressureLevel: MempoolPressureLevel = "calm";
  let label = "Clear Flow";
  if (pressureRatio >= 0.72) {
    pressureLevel = "congested";
    label = "Heavy Queue";
  } else if (pressureRatio >= 0.48) {
    pressureLevel = "elevated";
    label = "Elevated Demand";
  } else if (pressureRatio >= 0.24) {
    pressureLevel = "moderate";
    label = "Steady Flow";
  }

  const targetTruckCount = Math.round(6 + pressureRatio * 18);
  const queueRatio = Number(clamp(0.18 + pressureRatio * 0.68, 0.18, 0.86).toFixed(3));

  // Estimate fee-class distribution using projected next block share & fastest vs economy spread.
  const nextBlockTx = projectedBlocks[0]?.nTx ?? 0;
  const totalTx = Math.max(mempool.count, nextBlockTx, 1);
  const expressShare = clamp(
    0.16 + (fees.fastestFee >= 15 ? 0.16 : 0.06) + Math.min(0.18, nextBlockTx / totalTx),
    0.16,
    0.45,
  );
  const economyShare = clamp(
    0.22 + (fees.fastestFee <= fees.economyFee * 1.5 ? 0.12 : 0.2),
    0.18,
    0.45,
  );
  const standardShare = Math.max(0.15, 1 - expressShare - economyShare);
  const norm = expressShare + standardShare + economyShare;

  return {
    pressureLevel,
    pressureRatio,
    targetTruckCount,
    queueRatio,
    classWeights: {
      express: Number((expressShare / norm).toFixed(3)),
      standard: Number((standardShare / norm).toFixed(3)),
      economy: Number((economyShare / norm).toFixed(3)),
    },
    label,
  };
}

export function pickTruckFeeClass(
  seedUnit: number,
  weights: MempoolVisualProfile["classWeights"],
): TruckFeeClass {
  if (seedUnit < weights.express) return "express";
  if (seedUnit < weights.express + weights.standard) return "standard";
  return "economy";
}
