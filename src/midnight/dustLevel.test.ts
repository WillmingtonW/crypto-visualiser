import { describe, expect, it } from "vitest";
import { remainingDust } from "./dustLevel";

const live = {
  timestampMs: 1_798_547_928_000,
  txCount: 3,
  dustGenerationEndIndex: 17_564,
  dustCommitmentEndIndex: 2_427_370,
};

describe("remaining Dust", () => {
  it("stays within 0..1 and differs across cores", () => {
    const a = remainingDust(11, live);
    const b = remainingDust(97, live);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(1);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(b).toBeLessThanOrEqual(1);
    expect(a).not.toBeCloseTo(b, 3);
  });

  it("moves when live Midnight counters change", () => {
    const before = remainingDust(42, live);
    const after = remainingDust(42, { ...live, dustGenerationEndIndex: live.dustGenerationEndIndex + 40, txCount: 9 });
    expect(after).not.toBeCloseTo(before, 3);
  });
});
