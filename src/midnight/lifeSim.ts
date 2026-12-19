/**
 * Quiet night-district life: slow walkers and traffic.
 * Paths sit on street corridors around the central plaza.
 */

import { DISTRICT_COLS, DISTRICT_ROWS, PLOT_PITCH, PLAZA_COL, PLAZA_ROW } from "./demoData";
import type { NightVehicle, NightWalker } from "./types";

export type WorldPath = readonly { x: number; y: number }[];

/** Continue into the surrounding blocks; fade out before returning to the start. */
function street(horizontal: boolean, index: number, reverse = false): WorldPath {
  const point = (t: number) => {
    const across = (index + 0.5) * PLOT_PITCH;
    const along = t * PLOT_PITCH;
    return horizontal ? { x: along, y: across } : { x: across, y: along };
  };
  const path = [point(-1), point(horizontal ? DISTRICT_COLS : DISTRICT_ROWS)];
  return reverse ? path.reverse() : path;
}

export const LIFE_PATHS: WorldPath[] = [
  street(true, PLAZA_ROW),
  street(true, PLAZA_ROW - 1, true),
  street(false, PLAZA_COL - 1),
  street(false, PLAZA_COL, true),
  street(true, DISTRICT_ROWS - 1),
  street(false, DISTRICT_COLS - 1, true),
  street(true, 0),
  street(false, 0, true),
  street(true, DISTRICT_ROWS - 2, true),
  street(false, DISTRICT_COLS - 2),
];

export function seedWalkers(): NightWalker[] {
  return LIFE_PATHS.flatMap((_, pathIndex) => [0, 1, 2].map(i => ({
    id: `w${pathIndex}-${i}`,
    t: (0.17 + pathIndex * 0.217 + i * 0.31) % 1,
    speed: 0.013 + (pathIndex % 4) * 0.002,
    pathIndex,
    lane: i === 1 ? -0.19 : 0.19,
  })));
}

export function seedVehicles(): NightVehicle[] {
  return [
    { id: "v0", t: 0.15, speed: 0.07, pathIndex: 4, tint: "teal" },
    { id: "v1", t: 0.72, speed: 0.058, pathIndex: 0, tint: "green" },
    { id: "v2", t: 0.4, speed: 0.065, pathIndex: 1, tint: "teal" },
    { id: "v3", t: 0.08, speed: 0.06, pathIndex: 2, tint: "green" },
    { id: "v4", t: 0.52, speed: 0.067, pathIndex: 5, tint: "teal" },
    { id: "v5", t: 0.34, speed: 0.053, pathIndex: 7, tint: "teal" },
    { id: "v6", t: 0.68, speed: 0.08, pathIndex: 8, tint: "green" },
    { id: "v7", t: 0.84, speed: 0.072, pathIndex: 9, tint: "teal" },
  ];
}

export function stepWalkers(walkers: NightWalker[], dtMs: number): NightWalker[] {
  const dt = dtMs / 1000;
  return walkers.map((w) => ({
    ...w,
    t: (w.t + w.speed * dt) % 1,
  }));
}

export function stepVehicles(vehicles: NightVehicle[], dtMs: number): NightVehicle[] {
  const dt = dtMs / 1000;
  return vehicles.map((v) => ({
    ...v,
    t: (v.t + v.speed * dt) % 1,
  }));
}

export function samplePath(
  path: WorldPath,
  t: number,
  lane = 0,
): { x: number; y: number } {
  const clamped = ((t % 1) + 1) % 1;
  if (path.length < 2) return { x: path[0]?.x ?? 0, y: (path[0]?.y ?? 0) + lane };

  const segCount = path.length - 1;
  const f = clamped * segCount;
  const i = Math.min(segCount - 1, Math.floor(f));
  const u = f - i;
  const a = path[i];
  const b = path[i + 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // Perpendicular lane offset in world XY.
  const nx = -dy / len;
  const ny = dx / len;
  return {
    x: a.x + dx * u + nx * lane,
    y: a.y + dy * u + ny * lane,
  };
}
