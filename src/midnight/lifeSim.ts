/**
 * Quiet night-district life: slow walkers + distant vehicle light paths.
 * Paths sit on street corridors around the central plaza.
 */

import { DISTRICT_COLS, DISTRICT_ROWS, PLOT_PITCH, PLAZA_COL, PLAZA_ROW } from "./demoData";
import type { NightVehicle, NightWalker } from "./types";

export type WorldPath = readonly { x: number; y: number }[];

/** Street loops / corridors used by walkers and vehicles. */
export const LIFE_PATHS: WorldPath[] = [
  // Horizontal street south of plaza
  [
    { x: -0.35, y: (PLAZA_ROW + 0.55) * PLOT_PITCH },
    { x: (DISTRICT_COLS - 0.65) * PLOT_PITCH, y: (PLAZA_ROW + 0.55) * PLOT_PITCH },
  ],
  // Horizontal street north of plaza
  [
    { x: (DISTRICT_COLS - 0.65) * PLOT_PITCH, y: (PLAZA_ROW - 0.55) * PLOT_PITCH },
    { x: -0.35, y: (PLAZA_ROW - 0.55) * PLOT_PITCH },
  ],
  // Vertical street west of plaza
  [
    { x: (PLAZA_COL - 0.55) * PLOT_PITCH, y: -0.25 },
    { x: (PLAZA_COL - 0.55) * PLOT_PITCH, y: (DISTRICT_ROWS - 0.7) * PLOT_PITCH },
  ],
  // Vertical street east of plaza
  [
    { x: (PLAZA_COL + 0.55) * PLOT_PITCH, y: (DISTRICT_ROWS - 0.7) * PLOT_PITCH },
    { x: (PLAZA_COL + 0.55) * PLOT_PITCH, y: -0.25 },
  ],
  // Outer front boulevard (closest to camera)
  [
    { x: -0.5, y: (DISTRICT_ROWS - 0.35) * PLOT_PITCH },
    { x: (DISTRICT_COLS - 0.5) * PLOT_PITCH, y: (DISTRICT_ROWS - 0.35) * PLOT_PITCH },
  ],
];

export function seedWalkers(): NightWalker[] {
  return [
    { id: "w0", t: 0.05, speed: 0.028, pathIndex: 0, lane: -0.06 },
    { id: "w1", t: 0.55, speed: 0.024, pathIndex: 0, lane: 0.07 },
    { id: "w2", t: 0.2, speed: 0.022, pathIndex: 1, lane: -0.05 },
    { id: "w3", t: 0.7, speed: 0.026, pathIndex: 2, lane: 0.04 },
    { id: "w4", t: 0.35, speed: 0.021, pathIndex: 3, lane: -0.08 },
    { id: "w5", t: 0.1, speed: 0.02, pathIndex: 4, lane: 0.05 },
    { id: "w6", t: 0.82, speed: 0.023, pathIndex: 4, lane: -0.04 },
  ];
}

export function seedVehicles(): NightVehicle[] {
  return [
    { id: "v0", t: 0.15, speed: 0.07, pathIndex: 4, tint: "teal" },
    { id: "v1", t: 0.72, speed: 0.058, pathIndex: 0, tint: "green" },
    { id: "v2", t: 0.4, speed: 0.065, pathIndex: 1, tint: "teal" },
    { id: "v3", t: 0.08, speed: 0.06, pathIndex: 2, tint: "green" },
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
