import { describe, expect, it } from "vitest";
import { dustBar } from "./dustBar";

describe("dust bars", () => {
  it("stays small even when the Dust field is full", () => {
    const full = dustBar(1);
    expect(full.width).toBeLessThanOrEqual(14);
    expect(full.height).toBeLessThanOrEqual(4);
  });

  it("fills further and reads stronger as Dust regenerates", () => {
    const low = dustBar(0.15);
    const high = dustBar(0.9);
    expect(high.fill).toBeGreaterThan(low.fill);
    expect(high.alpha).toBeGreaterThan(low.alpha);
    expect(high.width).toBeGreaterThan(low.width);
  });
});
