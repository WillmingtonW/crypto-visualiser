import type { ScreenPoint } from "./types";

/**
 * Isometric camera parameters tuned for a ~30° elevation / 45° azimuth axonometric view.
 *
 * The camera computes `tileW`, `tileH`, `zScale`, and `(originX, originY)` directly from
 * the exact bounding box of the 5x3 city slab, tallest towers, and foreground settlement
 * road so the composition fills the 16:9 viewport cleanly without wasted empty ground below.
 */
export interface IsoCamera {
  width: number;
  height: number;
  tileW: number;
  tileH: number;
  zScale: number;
  originX: number;
  originY: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  maxZ: number;
}

/** World extents of the entire Settlement City platform (district + foreground settlement road + gate). */
export const WORLD_BOUNDS = {
  minX: -0.78,
  maxX: 6.18,
  minY: -0.76,
  maxY: 4.38,
  maxZ: 4.55,
} as const satisfies WorldBounds;

/** Road geometry in world coordinates (runs along the foreground side of Row 2 toward the Settlement Gate). */
export const ROAD_WORLD = {
  yCenter: 3.62,
  laneOffsets: [-0.22, 0.22] as const,
  startX: -0.95,
  gateX: 5.36,
  endX: 6.08,
  halfWidth: 0.54,
} as const;

const ISO_SLOPE = 0.45; // Sleek ~25°–27° cinematic widescreen isometric pitch
const Z_RATIO = 0.78;

export function createIsoCamera(
  width: number,
  height: number,
  bounds: WorldBounds = WORLD_BOUNDS,
): IsoCamera {
  const safeW = Math.max(320, width);
  const safeH = Math.max(220, height);

  // Tight world bounds across the platform and tallest realistic back-row tower.
  const minIsoX = bounds.minX - bounds.maxY;
  const maxIsoX = bounds.maxX - bounds.minY;
  const isoSpanX = maxIsoX - minIsoX;

  const minIsoY = -bounds.maxZ * Z_RATIO;
  const maxIsoY = (bounds.maxX + bounds.maxY) * ISO_SLOPE + 0.28;
  const isoSpanY = maxIsoY - minIsoY;

  // Tight cinematic padding: maximize hero skyline presence while keeping HUD clearance below.
  const padX = safeW * 0.032;
  const padTop = safeH * 0.045;
  const padBottom = safeH * 0.085;

  const usableW = safeW - padX * 2;
  const usableH = safeH - padTop - padBottom;

  const tileW = Math.min(usableW / isoSpanX, usableH / isoSpanY);
  const tileH = tileW * ISO_SLOPE;
  const zScale = tileW * Z_RATIO;

  const renderedW = isoSpanX * tileW;
  const renderedH = isoSpanY * tileW;

  const originX = padX + (usableW - renderedW) * 0.5 - minIsoX * tileW;
  const originY = padTop + (usableH - renderedH) * 0.52 - minIsoY * tileW;

  return {
    width: safeW,
    height: safeH,
    tileW,
    tileH,
    zScale,
    originX,
    originY,
  };
}

export function projectIso(cam: IsoCamera, gx: number, gy: number, gz = 0): ScreenPoint {
  return {
    x: cam.originX + (gx - gy) * cam.tileW,
    y: cam.originY + (gx + gy) * cam.tileH - gz * cam.zScale,
  };
}

/**
 * Ray-casting point-in-polygon check for crisp tower hit-testing in screen space.
 */
export function pointInPolygon(px: number, py: number, polygon: ScreenPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
