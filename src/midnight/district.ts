import type { Point } from "../bittensor/campus";
import { PLAZA_COL, PLAZA_ROW, PLOT_PITCH } from "./demoData";
import type { NightBuildingHitRegion, NightDistrictBuilding } from "./types";

// Drawing units: a one-plot move advances 100 horizontally and `rise`
// vertically. Steepen the view on narrow screens to keep streets accessible.
export function districtLayout(width: number, height: number) {
  const bottom = width < 640 ? 50 : width < 810 ? 86 : 52;
  const room = height - bottom - 12;
  const rise = Math.max(53, Math.min(94, (room * 1160 / width - 142) / 10));
  const scale = Math.min(width / 1160, room / (10 * rise + 142));
  const origin: Point = [width / 2, 12 + room / 2 + 35 * scale];

  function project(col: number, row: number): Point {
    return [(col - PLAZA_COL - row + PLAZA_ROW) * 100, (col - PLAZA_COL + row - PLAZA_ROW) * rise];
  }

  return { width, height, scale, rise, origin, project };
}

export type Layout = ReturnType<typeof districtLayout>;

export function plotFor(camera: Layout, building: NightDistrictBuilding) {
  const { scale, origin, project } = camera;
  const { gx, gy, isPlaza, id } = building;
  const [x, y] = project(gx / PLOT_PITCH, gy / PLOT_PITCH);
  const w = isPlaza ? 73 : building.footprint * 67;
  const h = isPlaza ? 62 : 14 + building.heightUnits * 15;
  const point = (dx: number, dy: number) => ({
    x: origin[0] + (x + dx) * scale,
    y: origin[1] + (y + dy) * scale,
  });
  const half = Math.max(w + 6, 14 / scale);
  const polygon = [
    point(-half * 0.4, -h - 20), point(half * 0.4, -h - 20),
    point(half, -h + 2), point(half + 8, 4),
    point(0, 37), point(-half - 8, 4), point(-half, -h + 2),
  ];
  const hit: NightBuildingHitRegion = {
    building, id, depth: y, anchor: point(0, -h / 2), polygon,
  };
  return { hit, x, y, w, h, building };
}

export type Plot = ReturnType<typeof plotFor>;
