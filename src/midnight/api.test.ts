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
    });
    expect(next.tipHeight).toBe(3_996_932);
    expect(next.buildings).toHaveLength(base.buildings.length);
    expect(next.buildings.find((b) => b.isPlaza)?.block.height).toBe(3_996_932);
    expect(next.sourceLabel.toLowerCase()).toContain("live");
  });
});
