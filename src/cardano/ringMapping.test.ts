import { describe, expect, it } from "vitest";
import {
  heightUnitsFor,
  mapBlocksToRing,
  RING_SLOTS,
  seedFromBlock,
  slotAngle,
  slotForHeight,
} from "./ringMapping";
import type { CardanoBlock } from "./types";

function block(height: number, overrides: Partial<CardanoBlock> = {}): CardanoBlock {
  return {
    height,
    hash: height.toString(16).padStart(8, "0").repeat(8),
    epoch: 673,
    epochSlot: 1000 + height,
    absSlot: 200_000_000 + height,
    timestamp: 1_800_000_000 + height * 20,
    txCount: 12,
    size: 9_000,
    fees: null,
    poolId: null,
    ...overrides,
  };
}

describe("ring mapping", () => {
  it("places each block in a stable slot by height", () => {
    expect(slotForHeight(14_327_780)).toBe(0);
    expect(slotForHeight(14_327_783)).toBe(3);
    expect(slotForHeight(RING_SLOTS * 3 + 7)).toBe(7);
  });

  it("keeps only the newest ring-sized window, so the newest block replaces the oldest slot", () => {
    const blocks = Array.from({ length: 14 }, (_, i) => block(1000 - i));
    const ring = mapBlocksToRing(blocks);
    expect(ring).toHaveLength(RING_SLOTS);
    expect(ring[0].block.height).toBe(1000);
    expect(new Set(ring.map((b) => b.slot)).size).toBe(RING_SLOTS);
    expect(ring.every((b) => b.block.height > 1000 - RING_SLOTS)).toBe(true);
  });

  it("flags only the newest block as the tip and returns nothing for no blocks", () => {
    const ring = mapBlocksToRing([block(11), block(12), block(10)]);
    expect(ring.filter((b) => b.isTip).map((b) => b.block.height)).toEqual([12]);
    expect(ring.find((b) => b.isTip)?.accent).toBe("tip");
    expect(mapBlocksToRing([])).toEqual([]);
  });

  it("builds taller for busy blocks and keeps empty blocks low", () => {
    const empty = heightUnitsFor({ txCount: 0, size: 0 });
    const busy = heightUnitsFor({ txCount: 120, size: 90_000 });
    expect(empty).toBeCloseTo(0.85);
    expect(busy).toBeCloseTo(2.35);
    expect(heightUnitsFor({ txCount: 20, size: 15_000 })).toBeGreaterThan(empty);
  });

  it("marks high-density blocks green and the top-fee block copper", () => {
    const ring = mapBlocksToRing([
      block(30),
      block(29, { txCount: 55 }),
      block(28, { fees: 9_000_000 }),
      block(27, { fees: 100_000 }),
    ]);
    const byHeight = new Map(ring.map((b) => [b.block.height, b]));
    expect(byHeight.get(29)?.accent).toBe("green");
    expect(byHeight.get(28)?.accent).toBe("copper");
    expect(byHeight.get(27)?.accent).toBe("teal");
  });

  it("derives a deterministic facade seed from the block hash", () => {
    expect(seedFromBlock({ hash: "deadbeef" + "0".repeat(56), height: 1 })).toBe(0xdeadbeef);
    expect(seedFromBlock({ hash: "xyz", height: 5 })).toBe(seedFromBlock({ hash: "xyz", height: 5 }));
  });

  it("advances slot angles clockwise by one slot arc and by the ring rotation", () => {
    const a = slotAngle(0, 0);
    expect(slotAngle(1, 0) - a).toBeCloseTo((Math.PI * 2) / RING_SLOTS);
    expect(slotAngle(0, 0.3) - a).toBeCloseTo(0.3);
  });
});
