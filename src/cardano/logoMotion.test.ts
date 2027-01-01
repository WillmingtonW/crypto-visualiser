import { describe, expect, it } from "vitest";
import { CARDANO_LOGO_BOB, CARDANO_LOGO_REST, cardanoLogoPose } from "./logoMotion";

describe("Cardano logo motion", () => {
  it("parks the mark between the columns when motion is reduced", () => {
    expect(cardanoLogoPose(12, true)).toEqual({
      x: CARDANO_LOGO_REST.x,
      y: CARDANO_LOGO_REST.y,
    });
  });

  it("bobs only vertically and stays centred between the columns", () => {
    const samples = Array.from({ length: 80 }, (_, i) => cardanoLogoPose(i * 0.25, false));
    const ys = samples.map((pose) => pose.y);
    expect(Math.min(...ys)).toBeLessThan(CARDANO_LOGO_REST.y - CARDANO_LOGO_BOB * 0.8);
    expect(Math.max(...ys)).toBeGreaterThan(CARDANO_LOGO_REST.y + CARDANO_LOGO_BOB * 0.8);
    for (const pose of samples) {
      expect(pose.x).toBe(CARDANO_LOGO_REST.x);
      expect(pose.y).toBeGreaterThanOrEqual(CARDANO_LOGO_REST.y - CARDANO_LOGO_BOB);
      expect(pose.y).toBeLessThanOrEqual(CARDANO_LOGO_REST.y + CARDANO_LOGO_BOB);
    }
  });
});
