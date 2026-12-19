import { projectIso, type IsoCamera } from "./projection";
import type { ScreenPoint } from "./types";

export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: ScreenPoint[],
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function drawIsoPrism(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  z0: number,
  z1: number,
  roofColor: string | CanvasGradient,
  leftColor: string | CanvasGradient,
  rightColor: string | CanvasGradient,
  edgeColor?: string,
): {
  top: [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint];
  left: [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint];
  right: [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint];
} {
  // Isometric corners around (cx, cy):
  // back=(cx-hx, cy-hy), right=(cx+hx, cy-hy), front=(cx+hx, cy+hy), left=(cx-hx, cy+hy)
  const b0 = projectIso(cam, cx - hx, cy - hy, z0);
  const r0 = projectIso(cam, cx + hx, cy - hy, z0);
  const f0 = projectIso(cam, cx + hx, cy + hy, z0);
  const l0 = projectIso(cam, cx - hx, cy + hy, z0);

  const b1 = projectIso(cam, cx - hx, cy - hy, z1);
  const r1 = projectIso(cam, cx + hx, cy - hy, z1);
  const f1 = projectIso(cam, cx + hx, cy + hy, z1);
  const l1 = projectIso(cam, cx - hx, cy + hy, z1);

  void b0;

  // Left visible face (facing +gy / camera-left): l1 -> f1 -> f0 -> l0
  const leftFace: [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint] = [l1, f1, f0, l0];
  // Right visible face (facing +gx / camera-right): f1 -> r1 -> r0 -> f0
  const rightFace: [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint] = [f1, r1, r0, f0];
  // Top roof face: b1 -> r1 -> f1 -> l1
  const topFace: [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint] = [b1, r1, f1, l1];

  drawPolygon(ctx, leftFace, leftColor, edgeColor, 0.8);
  drawPolygon(ctx, rightFace, rightColor, edgeColor, 0.8);
  drawPolygon(ctx, topFace, roofColor, edgeColor, 0.85);

  return { top: topFace, left: leftFace, right: rightFace };
}
