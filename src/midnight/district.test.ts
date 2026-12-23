import { describe, expect, it } from "vitest";
import { pointInPolygon } from "../city/projection";
import { buildNightDistrict, LOGO_PLAZA_ID } from "./demoData";
import { districtLayout, plotFor } from "./district";
import { illumination, poolFor, rainAlpha } from "./weather";

const buildings = buildNightDistrict(1_842_190, 0);

describe("Night District composition", () => {
  it.each([[290, 398], [360, 521], [738, 558], [904, 576], [1064, 756], [1600, 520]])(
    "keeps every plot reachable at %d × %d",
    (width, height) => {
      const camera = districtLayout(width, height);
      const hits = buildings.map(b => plotFor(camera, b).hit).sort((a, b) => b.depth - a.depth);
      for (const { anchor, id, polygon } of hits) {
        for (const pt of polygon) {
          expect(pt.x).toBeGreaterThanOrEqual(0);
          expect(pt.x).toBeLessThanOrEqual(width);
          expect(pt.y).toBeGreaterThanOrEqual(0);
          expect(pt.y).toBeLessThan(height - 38);
        }
        const hit = hits.find(b => pointInPolygon(anchor.x, anchor.y, b.polygon));
        expect(hit?.id).toBe(id);
      }
    },
  );

  it("lights the edges of rain but clears the centre even with overlapping pools", () => {
    const camera = districtLayout(1000, 750);
    const plaza = buildings.find(b => b.id === LOGO_PLAZA_ID)!;
    const pool = poolFor(plotFor(camera, plaza), 1);
    const { x, y, rx } = pool;
    const rim = x + 1.2 * rx;
    expect(rainAlpha(x, y, [pool])).toBe(0);
    expect(rainAlpha(rim, y, [pool])).toBeGreaterThan(10 * rainAlpha(rim, y, []));
    expect(rainAlpha(rim, y, [pool, { ...pool, x: rim }])).toBe(0);
    expect(illumination(x, y, [pool])).toBe(1);
    expect(illumination(rim, y, [pool])).toBeGreaterThan(0);
    expect(illumination(x + 2 * rx, y, [pool])).toBe(0);
  });
});
