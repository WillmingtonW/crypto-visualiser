import { describe, expect, it } from "vitest";
import { createSpotlight } from "./spotlight";
import { illumination, rainAlpha } from "./weather";

describe("Midnight spotlight", () => {
  it("stays dark before hover and never restores a previous plot after leaving", () => {
    const step = createSpotlight();
    expect(step(null, 0, false).size).toBe(0);
    expect(step(null, 8000, false).size).toBe(0);
    step("tower", 8010, true);
    step("plaza", 8020, true);
    expect(step(null, 8030, true).size).toBe(0);
    expect(step(null, 16000, false).size).toBe(0);
  });

  it("eases only the hovered facade from and back to darkness", () => {
    const step = createSpotlight();
    expect(step("edge", 0, false).size).toBe(0);
    for (const [time, weight] of [[80, 0.15625], [160, 0.5], [320, 1]]) {
      expect(step("edge", time, false)).toEqual(new Map([["edge", weight]]));
    }
    expect(step(null, 400, false).get("edge")).toBe(1);
    expect(step(null, 610, false).get("edge")).toBe(0.5);
    expect(step(null, 820, false).size).toBe(0);
  });

  it("crossfades only visited plots and holds shade during an interrupted transfer", () => {
    const step = createSpotlight();
    step("left", 0, true);
    step("right", 10, false);
    const half = new Map([["left", 0.5], ["right", 0.5]]);
    expect(step("right", 170, false)).toEqual(half);
    expect(step("plaza", 175, false)).toEqual(half);
    expect(step("plaza", 335, false)).toEqual(new Map([["left", 0.25], ["right", 0.25], ["plaza", 0.5]]));
    expect(step("plaza", 495, false)).toEqual(new Map([["plaza", 1]]));
  });

  it("snaps to the requested lighting when reduced motion is enabled mid-fade", () => {
    const step = createSpotlight();
    step("tower", 0, false);
    step("tower", 100, false);
    expect(step("tower", 110, true).get("tower")).toBe(1);
    expect(step("tower", 115, false).get("tower")).toBe(1);
    expect(step("plaza", 115, true)).toEqual(new Map([["plaza", 1]]));
    expect(step(null, 115, true).size).toBe(0);
  });

  it("fades local rain and figure lighting without brightening distant streets", () => {
    const pool = { x: 0, y: 0, rx: 75, ry: 80, strength: 1 };
    const half = [{ ...pool, strength: 0.5 }];
    expect(illumination(0, 0, half)).toBe(0.5);
    expect(rainAlpha(0, 0, half)).toBeCloseTo(0.004, 4);
    expect(rainAlpha(75, 0, half)).toBeLessThan(rainAlpha(75, 0, [pool]));
    expect(illumination(120, 0, [pool])).toBe(0);
    expect(rainAlpha(120, 0, [pool])).toBe(rainAlpha(120, 0, []));
  });
});
