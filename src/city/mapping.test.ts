import { describe, expect, it } from "vitest";
import type { ConfirmedBlock } from "../data/types";
import { computeMempoolVisuals, mapBlocksToTowers } from "./mapping";

function makeBlock(overrides: Partial<ConfirmedBlock> & { height: number }): ConfirmedBlock {
  return {
    id: `hash-${overrides.height}`,
    timestamp: 1_796_000_000,
    txCount: 2500,
    size: 1_600_000,
    weight: 3_990_000,
    extras: {
      totalFees: 12_000_000,
      medianFee: 6,
      feeRange: [2, 6, 12],
      poolName: "Foundry USA",
      reward: 324_500_000,
    },
    ...overrides,
  };
}

describe("city data-to-visual mapping", () => {
  it("places the newest block at the foreground gate slot and reserves tip accent exclusively for it", () => {
    const blocks = [
      makeBlock({ height: 978_760, size: 1_800_000 }),
      makeBlock({
        height: 978_759,
        size: 1_900_000,
        extras: { totalFees: 60_000_000, medianFee: 24, feeRange: [], poolName: "AntPool", reward: null },
      }),
      makeBlock({ height: 978_758, txCount: 3800 }),
      makeBlock({ height: 978_757, txCount: 1600 }),
    ];

    const towers = mapBlocksToTowers(blocks);
    expect(towers).toHaveLength(4);

    // Newest block is in foreground row (row 2), gate-side column (col 4)
    expect(towers[0].row).toBe(2);
    expect(towers[0].col).toBe(4);
    expect(towers[0].isTip).toBe(true);
    expect(towers[0].accentTier).toBe("tip");

    // Non-tip blocks never receive the Bitcoin orange tip accent
    expect(towers.slice(1).every((t) => !t.isTip && t.accentTier !== "tip")).toBe(true);
    expect(towers[1].accentTier).toBe("copper");
    expect(towers[2].accentTier).toBe("green");
    expect(towers[3].accentTier).toBe("teal");
  });

  it("scales tower height upward with larger block size and higher total fees", () => {
    const smallLowFee = makeBlock({
      height: 900_000,
      size: 600_000,
      extras: { totalFees: 1_000_000, medianFee: 2, feeRange: [], poolName: "Pool", reward: null },
    });
    const largeHighFee = makeBlock({
      height: 900_000,
      size: 2_600_000,
      extras: { totalFees: 95_000_000, medianFee: 35, feeRange: [], poolName: "Pool", reward: null },
    });

    const [smallTower] = mapBlocksToTowers([smallLowFee]);
    const [largeTower] = mapBlocksToTowers([largeHighFee]);

    expect(largeTower.heightUnits).toBeGreaterThan(smallTower.heightUnits + 1.5);
    expect(largeTower.setbackTiers).toBeGreaterThanOrEqual(smallTower.setbackTiers);
  });

  it("maps calm vs congested mempool conditions to distinct truck counts and queue levels", () => {
    const calm = computeMempoolVisuals(
      { count: 6_500, vsize: 2_500_000, totalFee: 1_000_000, minFee: 1 },
      { fastestFee: 2, halfHourFee: 1, hourFee: 1, economyFee: 1, minimumFee: 1 },
      [],
    );
    const congested = computeMempoolVisuals(
      { count: 210_000, vsize: 160_000_000, totalFee: 850_000_000, minFee: 18 },
      { fastestFee: 85, halfHourFee: 68, hourFee: 52, economyFee: 30, minimumFee: 18 },
      [{ blockSize: 1_650_000, blockVSize: 999_000, nTx: 3200, totalFees: 90_000_000, medianFee: 82, feeRange: [] }],
    );

    expect(calm.pressureLevel).toBe("calm");
    expect(congested.pressureLevel).toBe("congested");
    expect(congested.targetTruckCount).toBeGreaterThan(calm.targetTruckCount + 8);
    expect(congested.queueRatio).toBeGreaterThan(calm.queueRatio);

    const sum =
      congested.classWeights.express +
      congested.classWeights.standard +
      congested.classWeights.economy;
    expect(sum).toBeCloseTo(1, 2);
  });
});
