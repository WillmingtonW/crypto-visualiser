import { describe, expect, it } from "vitest";
import { buildingScale, copper, green, labs, layout, performanceOf, targetSize, teal, type Point } from "./campus";

describe("Research Campus demo", () => {
  it("allocates a whole emission pool across uniquely identified labs", () => {
    expect(new Set(labs.map(lab => lab.id)).size).toBe(labs.length);
    expect(labs.reduce((total, lab) => total + lab.emissions, 0)).toBe(100);
  });

  it("increases scale with score and assigns the same tiers as the legend", () => {
    const scores = [0, 64, 65, 89, 90, 100];
    const sizes = scores.map(buildingScale);
    expect(sizes.every((size, i) => !i || size > sizes[i - 1])).toBe(true);
    expect(scores.map(score => performanceOf(score).color)).toEqual([
      copper, copper, teal, teal, green, green,
    ]);
  });

  it.each([[1920, 990], [1366, 698], [768, 926], [390, 746], [320, 470], [844, 345]])(
    "keeps the hub and distinct lab targets in the %i×%i stage",
    (width, height) => {
      const { positions, scale, origin } = layout(width, height);
      expect(positions).toHaveLength(labs.length);
      const targets = [...positions, [0, 0] as Point].map(([x, y], i) => {
        const size = targetSize(scale, labs[i]);
        return {
          x: x * scale, y: y * scale - size.top + size.height / 2,
          w: size.width / 2, h: size.height / 2,
        };
      });
      targets.forEach(({ x, y, w, h }, i) => {
        expect(x + origin[0]).toBeGreaterThan(w);
        expect(x + origin[0]).toBeLessThan(width - w);
        expect(y + origin[1]).toBeGreaterThan(h);
        expect(y + origin[1]).toBeLessThan(height - h);
        for (const other of targets.slice(i + 1)) {
          expect(Math.abs(x - other.x) > w + other.w || Math.abs(y - other.y) > h + other.h).toBe(true);
        }
      });
    },
  );
});
