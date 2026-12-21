import { describe, expect, it } from "vitest";
import { createSpotlight, spotlightTarget } from "./spotlight";
import { illumination, rainAlpha } from "./weather";

describe("Midnight spotlight", () => {
  it("previews just the hovered plot and restores the pin after moving away", () => {
    const pins = new Set(["tower", "plaza"]);
    expect(spotlightTarget("edge", "plaza", pins)).toBe("edge");
    expect(spotlightTarget(null, "plaza", pins)).toBe("plaza");
    pins.delete("plaza");
    expect(spotlightTarget(null, "plaza", pins)).toBe("tower");
    pins.clear();
    expect(spotlightTarget(null, "tower", pins)).toBeNull();
  });

  it("ramps ambient shade with the facade light on entry and exit", () => {
    const step = createSpotlight();
    expect(step("edge", 0, false).focus).toBe(0);
    for (const [time, weight] of [[80, 0.15625], [160, 0.5], [320, 1]]) {
      const { weights, focus } = step("edge", time, false);
      expect(weights.get("edge")).toBe(weight);
      expect(focus).toBe(weight);
    }
    expect(step(null, 400, false).focus).toBe(1);
    expect(step(null, 610, false).focus).toBe(0.5);
    expect(step(null, 820, false).weights.size).toBe(0);
  });

  it("crossfades only visited plots and holds shade during an interrupted transfer", () => {
    const step = createSpotlight();
    step("left", 0, true);
    step("right", 10, false);
    const half = new Map([["left", 0.5], ["right", 0.5]]);
    expect(step("right", 170, false).weights).toEqual(half);
    expect(step("plaza", 175, false).weights).toEqual(half);
    expect(step("plaza", 335, false).focus).toBe(1);
    expect(step("plaza", 495, false).weights).toEqual(new Map([["plaza", 1]]));
  });

  it("snaps to the requested lighting when reduced motion is enabled mid-fade", () => {
    const step = createSpotlight();
    step("tower", 0, false);
    step("tower", 100, false);
    expect(step("tower", 110, true).focus).toBe(1);
    expect(step("tower", 115, false).focus).toBe(1);
    expect(step("plaza", 115, true).weights).toEqual(new Map([["plaza", 1]]));
    expect(step(null, 115, true).focus).toBe(0);
  });

  it("fades local rain and figure lighting without brightening distant streets", () => {
    const pool = { x: 0, y: 0, rx: 75, ry: 80, strength: 1 };
    const half = [{ ...pool, strength: 0.5 }];
    expect(illumination(0, 0, half)).toBe(0.5);
    expect(rainAlpha(0, 0, half)).toBeCloseTo(0.03);
    expect(rainAlpha(75, 0, half)).toBeLessThan(rainAlpha(75, 0, [pool]));
    expect(illumination(120, 0, [pool])).toBe(0);
    expect(rainAlpha(120, 0, [pool], 0.008)).toBe(0.008);
  });
});
