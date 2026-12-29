import { describe, expect, it } from "vitest";
import { dustBar } from "./dustBar";

describe("dust bars", () => {
  it("stays small even when the Dust field is full", () => {
    const full = dustBar(1);
    expect(full.width).toBeLessThanOrEqual(14);
    expect(full.height).toBeLessThanOrEqual(4);
  });

  it("fills to the remaining Dust percentage", () => {
    expect(dustBar(0).fill).toBe(0);
    expect(dustBar(0.15).fill).toBeCloseTo(0.15);
    expect(dustBar(0.9).fill).toBeCloseTo(0.9);
    expect(dustBar(1).fill).toBe(1);
  });

  it("keeps a constant track so only the fill moves", () => {
    const low = dustBar(0.15);
    const high = dustBar(0.9);
    expect(high.fill).toBeGreaterThan(low.fill);
    expect(high.alpha).toBeGreaterThan(low.alpha);
    expect(high.width).toBe(low.width);
    expect(high.height).toBe(low.height);
  });
});
