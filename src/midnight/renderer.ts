/**
 * Night District isometric renderer.
 * Reuses Settlement City camera / prism helpers for the same ~30–45° axonometric view.
 */

import {
  createIsoCamera,
  projectIso,
  type IsoCamera,
  type WorldBounds,
} from "../city/projection";
import { drawIsoPrism, drawPolygon } from "../city/renderer";
import type { ScreenPoint } from "../city/types";
import type {
  DustParticle,
  NightBuildingHitRegion,
  NightDistrictBuilding,
} from "./types";
import { isLogoRevealed, rainClearedFor } from "./uncover";

const BG = "#0D0D0D";
const TEAL = "#00C9A7";

export const NIGHT_WORLD_BOUNDS: WorldBounds = {
  minX: -0.85,
  maxX: 5.55,
  minY: -0.7,
  maxY: 3.55,
  maxZ: 4.2,
};

export interface MidnightRenderInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  nowMs: number;
  buildings: NightDistrictBuilding[];
  dust: DustParticle[];
  uncoveredIds: ReadonlySet<string>;
  hoveredId: string | null;
  selectedId: string | null;
  logoImage: CanvasImageSource | null;
}

export interface MidnightRenderResult {
  regions: NightBuildingHitRegion[];
  logoRevealed: boolean;
}

function rainSeed(i: number): number {
  let t = (i * 374761393 + 668265263) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  const wash = ctx.createRadialGradient(
    width * 0.55,
    height * 0.2,
    20,
    width * 0.5,
    height * 0.45,
    Math.max(width, height) * 0.72,
  );
  wash.addColorStop(0, "rgba(0, 201, 167, 0.035)");
  wash.addColorStop(0.45, "rgba(13, 13, 13, 0)");
  wash.addColorStop(1, "rgba(0, 0, 0, 0.55)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
}

function drawSlab(ctx: CanvasRenderingContext2D, cam: IsoCamera): void {
  const slabThick = 0.22;
  const { minX: x0, maxX: x1, minY: y0, maxY: y1 } = NIGHT_WORLD_BOUNDS;

  const pBack = projectIso(cam, x0, y0, 0);
  const pRight = projectIso(cam, x1, y0, 0);
  const pFront = projectIso(cam, x1, y1, 0);
  const pLeft = projectIso(cam, x0, y1, 0);
  const pRightB = projectIso(cam, x1, y0, -slabThick);
  const pFrontB = projectIso(cam, x1, y1, -slabThick);
  const pLeftB = projectIso(cam, x0, y1, -slabThick);

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  ctx.beginPath();
  ctx.moveTo(pLeftB.x - 4, pLeftB.y + 12);
  ctx.lineTo(pFrontB.x, pFrontB.y + 16);
  ctx.lineTo(pRightB.x + 4, pRightB.y + 12);
  ctx.lineTo(pRightB.x, pRightB.y);
  ctx.lineTo(pFrontB.x, pFrontB.y);
  ctx.lineTo(pLeftB.x, pLeftB.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawPolygon(ctx, [pLeft, pFront, pFrontB, pLeftB], "#0A0A0A");
  drawPolygon(ctx, [pFront, pRight, pRightB, pFrontB], "#070707");
  drawPolygon(ctx, [pBack, pRight, pFront, pLeft], "#121212", "rgba(0, 201, 167, 0.14)", 1);

  // Subtle road ribbon through the district (muted reflections).
  const roadY = 2.55;
  drawPolygon(
    ctx,
    [
      projectIso(cam, x0 + 0.1, roadY - 0.28, 0.01),
      projectIso(cam, x1 - 0.1, roadY - 0.28, 0.01),
      projectIso(cam, x1 - 0.1, roadY + 0.28, 0.01),
      projectIso(cam, x0 + 0.1, roadY + 0.28, 0.01),
    ],
    "#101010",
    "rgba(118, 185, 0, 0.08)",
    0.8,
  );
}

function lightPool(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  gx: number,
  gy: number,
  strength: number,
): void {
  const c = projectIso(cam, gx, gy, 0.02);
  const r = cam.tileW * (0.95 + strength * 0.35);
  const g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, r);
  g.addColorStop(0, `rgba(0, 201, 167, ${0.22 * strength})`);
  g.addColorStop(0.45, `rgba(118, 185, 0, ${0.1 * strength})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r * 1.15, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  b: NightDistrictBuilding,
  cleared: boolean,
  selected: boolean,
  hoverLift: number,
): { polygon: ScreenPoint[]; anchor: ScreenPoint } {
  const dim = cleared ? 1 : 0.42;
  const roof = cleared ? "#2A333A" : "#1A1E22";
  const left = cleared ? "#1C242B" : "#12161A";
  const right = cleared ? "#12171C" : "#0C0F12";
  const edge = cleared ? "rgba(0, 201, 167, 0.28)" : "rgba(120, 140, 150, 0.08)";

  const z0 = hoverLift * 0.12;
  const z1 = z0 + b.heightUnits * (0.85 + dim * 0.15);
  const hx = b.footprint * 0.48;
  const hy = b.footprint * 0.46;

  const faces = drawIsoPrism(ctx, cam, b.gx, b.gy, hx, hy, z0, z1, roof, left, right, edge);

  // Sparse windows — muted unless uncovered.
  const winAlpha = cleared ? 0.55 : 0.12;
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5;
    const wz = z0 + b.heightUnits * t * 0.85;
    const p = projectIso(cam, b.gx + hx * 0.35, b.gy + hy * 0.15, wz);
    ctx.fillStyle =
      b.block.disclosure === "public"
        ? `rgba(0, 201, 167, ${winAlpha})`
        : `rgba(224, 122, 58, ${winAlpha * 0.7})`;
    ctx.fillRect(p.x - 1.2, p.y - 1.5, 2.4, 3);
  }
  ctx.restore();

  // NIGHT core — always-visible public structure (unshielded).
  if (b.hasNightCore) {
    const coreTop = projectIso(cam, b.gx, b.gy, z1 + 0.18);
    const coreGlow = cleared ? 0.7 : 0.35;
    ctx.save();
    ctx.fillStyle = `rgba(0, 201, 167, ${0.55 * coreGlow})`;
    ctx.beginPath();
    ctx.arc(coreTop.x, coreTop.y, cleared ? 4.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(118, 185, 0, ${0.45 * coreGlow})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // Shielded activity: muted seal only (stays under rain).
  if (b.block.disclosure === "shielded" && !cleared) {
    const seal = projectIso(cam, b.gx, b.gy, z1 * 0.55);
    ctx.save();
    ctx.strokeStyle = "rgba(224, 122, 58, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(seal.x, seal.y, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Public activity light path / proof seal when uncovered.
  if (cleared && b.block.disclosure === "public") {
    const a = projectIso(cam, b.gx - 0.35, b.gy + 0.55, 0.03);
    const c = projectIso(cam, b.gx, b.gy, 0.03);
    ctx.save();
    ctx.strokeStyle = `rgba(0, 201, 167, ${selected ? 0.7 : 0.45})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.restore();
  }

  const silhouette: ScreenPoint[] = [
    faces.left[0],
    faces.left[1],
    faces.right[1],
    faces.right[2],
    faces.left[3],
  ];
  const anchor = projectIso(cam, b.gx, b.gy, z1 + 0.25);
  return { polygon: silhouette, anchor };
}

function drawDust(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  dust: DustParticle[],
  buildings: NightDistrictBuilding[],
  nowMs: number,
): void {
  const byId = new Map(buildings.map((b) => [b.id, b]));
  ctx.save();
  for (const p of dust) {
    const b = byId.get(p.buildingId);
    if (!b) continue;
    const ang = p.phase * Math.PI * 2 + nowMs * 0.00012;
    const gx = b.gx + Math.cos(ang) * p.radius;
    const gy = b.gy + Math.sin(ang) * p.radius * 0.85;
    const gz = p.height + Math.sin(nowMs * 0.0004 + p.phase * 6) * 0.08;
    const s = projectIso(cam, gx, gy, gz);
    const alpha = 0.15 + p.life * 0.35;
    ctx.fillStyle = `rgba(118, 185, 0, ${alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nowMs: number,
  clearZones: { x: number; y: number; r: number }[],
): void {
  const count = 220;
  const fall = (nowMs * 0.42) % 1000;
  ctx.save();
  ctx.strokeStyle = "rgba(180, 200, 210, 0.22)";
  ctx.lineWidth = 1;

  for (let i = 0; i < count; i++) {
    const sx = rainSeed(i) * width;
    const syBase = rainSeed(i + 91) * height;
    const sy = (syBase + fall * (0.7 + rainSeed(i + 7) * 0.6)) % (height + 40) - 20;
    const len = 7 + rainSeed(i + 3) * 10;

    let suppress = 0;
    for (const z of clearZones) {
      const dx = sx - z.x;
      const dy = sy - z.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < z.r) suppress = Math.max(suppress, 1 - d / z.r);
    }
    if (suppress > 0.72) continue;

    ctx.globalAlpha = 0.22 * (1 - suppress * 0.95);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 1.2, sy + len);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw the official Night mark (ring + three stacked squares).
 * Fallback only if the PNG has not loaded yet — same geometry, teal stroke.
 */
function drawNightLogoGeometry(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const r = size * 0.46;
  const stroke = Math.max(2, size * 0.085);
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = stroke;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Three squares stacked toward 12 o'clock (exact official layout proportions).
  const sq = size * 0.085;
  const gap = size * 0.035;
  const stackTop = cy - r * 0.62;
  ctx.fillStyle = TEAL;
  for (let i = 0; i < 3; i++) {
    const y = stackTop + i * (sq + gap);
    ctx.fillRect(cx - sq * 0.5, y, sq, sq);
  }
}

function drawLogoMark(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  building: NightDistrictBuilding,
  logoImage: CanvasImageSource | null,
  revealed: boolean,
): void {
  const roof = projectIso(cam, building.gx, building.gy, building.heightUnits + 0.42);
  const size = cam.tileW * 1.05;

  ctx.save();
  if (!revealed) {
    // Heavily obscured until selective disclosure — geometry present but drowned in rain/shadow.
    ctx.globalAlpha = 0.05;
    if (logoImage) {
      ctx.drawImage(logoImage, roof.x - size * 0.5, roof.y - size * 0.5, size, size);
    } else {
      drawNightLogoGeometry(ctx, roof.x, roof.y, size);
    }
    ctx.restore();
    return;
  }

  ctx.globalAlpha = 1;

  // Soft halo so the mark reads clearly in the lit pool.
  const halo = ctx.createRadialGradient(roof.x, roof.y, 4, roof.x, roof.y, size * 0.72);
  halo.addColorStop(0, "rgba(0, 201, 167, 0.16)");
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(roof.x, roof.y, size * 0.72, 0, Math.PI * 2);
  ctx.fill();

  if (logoImage) {
    ctx.drawImage(logoImage, roof.x - size * 0.5, roof.y - size * 0.5, size, size);
  } else {
    drawNightLogoGeometry(ctx, roof.x, roof.y, size);
  }
  ctx.restore();
}

/**
 * Render the Night District scene. Returns hit regions for hover / click.
 */
export function renderNightDistrict(input: MidnightRenderInput): MidnightRenderResult {
  const {
    ctx,
    width,
    height,
    nowMs,
    buildings,
    dust,
    uncoveredIds,
    hoveredId,
    selectedId,
    logoImage,
  } = input;

  // Same isometric camera math as Settlement City; district extents only differ.
  const cam = createIsoCamera(width, height, NIGHT_WORLD_BOUNDS);

  drawBackground(ctx, width, height);
  drawSlab(ctx, cam);

  const regions: NightBuildingHitRegion[] = [];
  const clearZones: { x: number; y: number; r: number }[] = [];
  const logoBuilding = buildings.find((b) => b.holdsLogo) ?? null;
  const logoRevealed = isLogoRevealed(uncoveredIds, logoBuilding?.id);

  // Painter's algorithm: back rows first.
  const ordered = [...buildings].sort((a, b) => a.row - b.row || a.col - b.col);

  for (const b of ordered) {
    const cleared = rainClearedFor(uncoveredIds, hoveredId, b.id);
    if (cleared) {
      lightPool(ctx, cam, b.gx, b.gy, selectedId === b.id ? 1 : hoveredId === b.id ? 0.85 : 0.7);
      const c = projectIso(cam, b.gx, b.gy, b.heightUnits * 0.5);
      clearZones.push({ x: c.x, y: c.y - cam.tileH * 1.2, r: cam.tileW * 1.8 });
    }

    const hoverLift = hoveredId === b.id || selectedId === b.id ? 1 : 0;
    const { polygon, anchor } = drawBuilding(ctx, cam, b, cleared, selectedId === b.id, hoverLift);
    regions.push({
      id: b.id,
      building: b,
      polygon,
      anchor,
      depth: b.gx + b.gy,
    });

    if (b.holdsLogo) {
      drawLogoMark(ctx, cam, b, logoImage, logoRevealed && cleared);
    }
  }

  drawDust(ctx, cam, dust, buildings, nowMs);
  drawRain(ctx, width, height, nowMs, clearZones);

  // Soft wet-ground reflections under cleared pools.
  ctx.save();
  for (const b of ordered) {
    if (!rainClearedFor(uncoveredIds, hoveredId, b.id)) continue;
    const c = projectIso(cam, b.gx, b.gy, 0.01);
    ctx.fillStyle = "rgba(0, 201, 167, 0.05)";
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 6, cam.tileW * 0.7, cam.tileH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return { regions, logoRevealed };
}
