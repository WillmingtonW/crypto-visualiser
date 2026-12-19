import { describe, expect, it } from "vitest";
import { PLOT_PITCH } from "./mapping";
import { projectIso, ROAD_WORLD, WORLD_BOUNDS } from "./projection";
import { settlementCamera } from "./settlementCamera";

describe("Bitcoin settlement framing", () => {
  it.each([[290, 378], [360, 378], [738, 556], [1036, 756], [1276, 616]])(
    "keeps the district, raised roofs and watched route in frame at %i × %i",
    (width, height) => {
      const camera = settlementCamera(width, height);
      const { minX, minY, maxX, maxY } = WORLD_BOUNDS;
      const left = projectIso(camera, minX, maxY);
      const right = projectIso(camera, maxX, minY);
      expect(left.x).toBeGreaterThan(0);
      expect(width - right.x).toBeCloseTo(left.x);
      expect(projectIso(camera, maxX, maxY, -0.42).y).toBeLessThan(height - 44);
      expect(projectIso(camera, 0, 0, 4.75 + 0.26 + 0.56).y).toBeGreaterThan(0);
      for (const x of [ROAD_WORLD.startX, ROAD_WORLD.gateX, ROAD_WORLD.endX]) {
        const point = projectIso(camera, x, ROAD_WORLD.yCenter);
        expect(point.x).toBeGreaterThan(left.x);
        expect(point.x).toBeLessThan(right.x);
        expect(point.y).toBeLessThan(height - 56);
      }
      // Along the viewing diagonal a tall neighbour must not hide a low roof.
      const low = projectIso(camera, 0, 0, 1.35);
      const tall = projectIso(camera, PLOT_PITCH, PLOT_PITCH, 4.75);
      expect(tall.y).toBeGreaterThan(low.y);
    },
  );
});
