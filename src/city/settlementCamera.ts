import { WORLD_BOUNDS, type IsoCamera } from "./projection";

/** One framing for the Bitcoin canvas, street SVG, hit targets and watched truck. */
export function settlementCamera(width: number, height: number): IsoCamera {
  const { minX, maxX, minY, maxY } = WORLD_BOUNDS;
  const span = maxX - minX + maxY - minY;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const compact = width < 500;
  // Leave part of the ring road visible at both sides. On narrow displays
  // pitch up further so the back row remains reachable between the roofs.
  const pitch = Math.min(0.72, Math.max(0.48, 0.82 - 0.17 * width / height));
  const tileW = Math.min(width / (span + (compact ? 1.25 : 2.9)), height * 0.59 / (span * pitch));
  const tileH = tileW * pitch;
  return {
    width,
    height,
    tileW,
    tileH,
    zScale: tileH * 0.67,
    originX: width / 2 - (centerX - centerY) * tileW,
    originY: height * (compact ? 0.505 : 0.54) - (centerX + centerY) * tileH,
  };
}
