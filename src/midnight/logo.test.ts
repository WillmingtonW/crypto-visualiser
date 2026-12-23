import { describe, expect, it } from "vitest";
import { MIDNIGHT_LOGO_DARK_INK, MIDNIGHT_LOGO_SRC, remapNightLogoPixels } from "./logo";

describe("Night official logo adaptation", () => {
  it("points MIDNIGHT_LOGO_SRC at the official public asset", () => {
    expect(MIDNIGHT_LOGO_SRC).toBe("/night-logo.png");
  });

  it("turns black ink into teal and white into transparent (geometry preserved)", () => {
    // 2 pixels: black mark, white background
    const data = new Uint8ClampedArray([
      0, 0, 0, 255,
      255, 255, 255, 255,
    ]);
    remapNightLogoPixels(data);

    expect(data[0]).toBe(MIDNIGHT_LOGO_DARK_INK.r);
    expect(data[1]).toBe(MIDNIGHT_LOGO_DARK_INK.g);
    expect(data[2]).toBe(MIDNIGHT_LOGO_DARK_INK.b);
    expect(data[3]).toBe(255);

    expect(data[7]).toBe(0);
  });
});
