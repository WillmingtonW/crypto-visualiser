import { describe, expect, it } from "vitest";
import { dustHalo, dustReach, dustRing } from "./dustRing";

describe("dust rings", () => {
  it("expands as the phase advances", () => {
    const early = dustRing(0.6, 0.1);
    const late = dustRing(0.6, 0.8);
    expect(late.radius).toBeGreaterThan(early.radius + 20);
  });

  it("gives a fuller Dust field a larger, stronger ring", () => {
    const low = dustRing(0.15, 0.5);
    const high = dustRing(0.9, 0.5);
    expect(dustReach(0.9)).toBeGreaterThan(dustReach(0.15));
    expect(high.radius).toBeGreaterThan(low.radius);
    expect(high.alpha).toBeGreaterThan(low.alpha);
    expect(high.width).toBeGreaterThan(low.width);
    expect(dustHalo(0.9).radius).toBeGreaterThan(dustHalo(0.15).radius);
    expect(dustHalo(0.9).alpha).toBeGreaterThan(dustHalo(0.15).alpha);
  });
});
