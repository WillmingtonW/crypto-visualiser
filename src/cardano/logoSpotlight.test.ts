import { describe, expect, it } from "vitest";
import { CARDANO_LOGO_REST, CARDANO_LOGO_SWEEP, cardanoLogoSpotlight } from "./logoSpotlight";

describe("Cardano logo spotlight", () => {
  it("parks the mark between the columns when motion is reduced", () => {
    expect(cardanoLogoSpotlight(12, true)).toEqual({
      x: CARDANO_LOGO_REST.x,
      y: CARDANO_LOGO_REST.y,
      aim: 0,
    });
  });

  it("sweeps slowly between the columns without leaving the sanctuary gap", () => {
    const samples = Array.from({ length: 80 }, (_, i) => cardanoLogoSpotlight(i * 0.4, false));
    const xs = samples.map((pose) => pose.x);
    expect(Math.min(...xs)).toBeLessThan(-CARDANO_LOGO_SWEEP * 0.8);
    expect(Math.max(...xs)).toBeGreaterThan(CARDANO_LOGO_SWEEP * 0.8);
    for (const pose of samples) {
      expect(Math.abs(pose.x)).toBeLessThanOrEqual(CARDANO_LOGO_SWEEP);
      expect(pose.y).toBeGreaterThan(-70);
      expect(pose.y).toBeLessThan(-46);
      expect(pose.aim).toBeGreaterThanOrEqual(-1);
      expect(pose.aim).toBeLessThanOrEqual(1);
    }
  });
});
