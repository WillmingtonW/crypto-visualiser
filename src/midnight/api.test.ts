import { describe, expect, it } from "vitest";
import { applyMidnightTip } from "./api";
import { simulateNightSnapshot } from "./demoData";

describe("Midnight live overlay", () => {
  it("stamps a live tip onto the existing district without dropping the plaza", () => {
    const base = simulateNightSnapshot(1_700_000_000_000);
    const next = applyMidnightTip(base, {
      height: 3_996_932,
      timestampMs: 1_798_026_048_001,
      txCount: 2,
      epoch: 12,
      dustGenerationEndIndex: 17_500,
      dustCommitmentEndIndex: 2_420_000,
    });
    expect(next.tipHeight).toBe(3_996_932);
    expect(next.buildings).toHaveLength(base.buildings.length);
    expect(next.buildings.find((b) => b.isPlaza)?.block.height).toBe(3_996_932);
    expect(next.sourceLabel.toLowerCase()).toContain("live");
    const plaza = next.buildings.find((b) => b.isPlaza);
    expect(plaza?.block.dustLevel).toBeGreaterThanOrEqual(0);
    expect(plaza?.block.dustLevel).toBeLessThanOrEqual(1);
  });

  it("updates remaining Dust when live generation counters change", () => {
    const base = simulateNightSnapshot(1_700_000_000_000);
    const first = applyMidnightTip(base, {
      height: 3_996_932,
      timestampMs: 1_798_026_048_001,
      txCount: 2,
      epoch: 12,
      dustGenerationEndIndex: 17_500,
      dustCommitmentEndIndex: 2_420_000,
    });
    const later = applyMidnightTip(base, {
      height: 3_996_940,
      timestampMs: 1_798_026_096_001,
      txCount: 8,
      epoch: 12,
      dustGenerationEndIndex: 17_560,
      dustCommitmentEndIndex: 2_420_080,
    });
    const firstLevels = first.buildings.map((b) => b.block.dustLevel);
    const laterLevels = later.buildings.map((b) => b.block.dustLevel);
    expect(laterLevels).not.toEqual(firstLevels);
  });
});
