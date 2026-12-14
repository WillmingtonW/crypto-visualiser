import { describe, expect, it } from "vitest";
import { createComet, forwardDistance, normalizeAngle, stepComet } from "./cometSim";
import { LANE_RADIUS } from "./ringMapping";

function run(seconds: number, target: Parameters<typeof stepComet>[2], start = createComet(0)) {
  let state = start;
  for (let t = 0; t < seconds; t += 1 / 60) state = stepComet(state, 1 / 60, target);
  return state;
}

describe("comet simulation", () => {
  it("normalises angles and measures the forward distance", () => {
    expect(normalizeAngle(-Math.PI / 2)).toBeCloseTo((Math.PI * 3) / 2);
    expect(forwardDistance(6, 0.5)).toBeCloseTo(0.5 + 2 * Math.PI - 6);
  });

  it("keeps circling the lane while the transaction is unconfirmed", () => {
    const state = run(30, { angle: 1, confirmed: false });
    expect(state.phase).toBe("orbit");
    expect(state.radius).toBe(LANE_RADIUS);
  });

  it("stays in orbit for the minimum lap time before landing", () => {
    const early = run(4, { angle: 2, confirmed: true });
    expect(early.phase).toBe("orbit");
  });

  it("lands on and then follows the destination building once confirmed", () => {
    const docked = run(25, { angle: 2.4, confirmed: true });
    expect(docked.phase).toBe("docked");
    expect(docked.angle).toBeCloseTo(2.4, 3);
    expect(docked.radius).toBeGreaterThan(LANE_RADIUS);

    const followed = stepComet(docked, 1 / 60, { angle: 2.43, confirmed: true });
    expect(followed.angle).toBeCloseTo(2.43, 3);
    expect(followed.phase).toBe("docked");
  });

  it("keeps orbiting when the confirmed block is not on the ring", () => {
    const state = run(30, { angle: null, confirmed: true });
    expect(state.phase).toBe("orbit");
  });
});
