import { describe, expect, it } from "vitest";
import { LIFE_PATHS, samplePath, seedVehicles, seedWalkers, stepWalkers } from "./lifeSim";

describe("Night district life sim", () => {
  it("seeds a quiet set of walkers and vehicles on street paths", () => {
    expect(seedWalkers().length).toBeGreaterThanOrEqual(6);
    expect(seedVehicles().length).toBeGreaterThanOrEqual(3);
    expect(LIFE_PATHS.length).toBeGreaterThanOrEqual(4);
  });

  it("advances walkers slowly along their paths", () => {
    const before = seedWalkers();
    const after = stepWalkers(before, 1000);
    expect(after[0]?.t).not.toBe(before[0]?.t);
    expect(after[0]?.t).toBeGreaterThan(before[0]!.t);
  });

  it("samples path endpoints at t=0 and t≈1", () => {
    const path = LIFE_PATHS[0];
    const a = samplePath(path, 0);
    const b = samplePath(path, 0.999);
    expect(a.x).toBeCloseTo(path[0].x, 5);
    expect(b.x).toBeCloseTo(path[1].x, 1);
  });
});
