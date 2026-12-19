/**
 * Night District isometric renderer.
 * Reuses Settlement City projection math for a ~30–45° axonometric view,
 * with a pulled-back / slightly raised camera so the district feels open.
 */

import {
  projectIso,
  type IsoCamera,
  type WorldBounds,
} from "../city/projection";
import { drawIsoPrism, drawPolygon } from "../city/primitives";
import type { ScreenPoint } from "../city/types";
import {
  DISTRICT_COLS,
  DISTRICT_ROWS,
  LOGO_PLAZA_ID,
  PLOT_PITCH,
} from "./demoData";
import { LIFE_PATHS, samplePath } from "./lifeSim";
import type {
  DustParticle,
  NightBuildingHitRegion,
  NightDistrictBuilding,
  NightVehicle,
  NightWalker,
} from "./types";
import { isLogoRevealed, rainClearedFor } from "./uncover";

const BG = "#0D0D0D";
const TEAL = "#00C9A7";
const NVIDIA = "#76B900";

const ISO_SLOPE = 0.45;
const Z_RATIO = 0.78;

/** Expanded pad — surrounding space beyond the building grid. */
export const NIGHT_WORLD_BOUNDS: WorldBounds = {
  minX: -1.55,
  maxX: (DISTRICT_COLS - 1) * PLOT_PITCH + 1.65,
  minY: -1.35,
  maxY: (DISTRICT_ROWS - 1) * PLOT_PITCH + 1.85,
  maxZ: 4.6,
};

export interface MidnightRenderInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  nowMs: number;
  buildings: NightDistrictBuilding[];
  dust: DustParticle[];
  walkers: NightWalker[];
  vehicles: NightVehicle[];
  uncoveredIds: ReadonlySet<string>;
  hoveredId: string | null;
  selectedId: string | null;
  logoImage: CanvasImageSource | null;
}

export interface MidnightRenderResult {
  regions: NightBuildingHitRegion[];
  logoRevealed: boolean;
}

/**
 * Pulled-back, slightly raised night camera: more padding + lower origin
 * so the district reads larger/more open than Settlement City's tight crop.
 */
export function createNightCamera(width: number, height: number): IsoCamera {
  const bounds = NIGHT_WORLD_BOUNDS;
  const safeW = Math.max(320, width);
  const safeH = Math.max(220, height);

  const minIsoX = bounds.minX - bounds.maxY;
  const maxIsoX = bounds.maxX - bounds.minY;
  const isoSpanX = maxIsoX - minIsoX;

  const minIsoY = -bounds.maxZ * Z_RATIO;
  const maxIsoY = (bounds.maxX + bounds.maxY) * ISO_SLOPE + 0.35;
  const isoSpanY = maxIsoY - minIsoY;

  // Extra padding = camera pulled back; slightly more top pad = raised viewpoint.
  const padX = safeW * 0.07;
  const padTop = safeH * 0.1;
  const padBottom = safeH * 0.12;

  const usableW = safeW - padX * 2;
  const usableH = safeH - padTop - padBottom;

  const tileW = Math.min(usableW / isoSpanX, usableH / isoSpanY) * 0.94;
  const tileH = tileW * ISO_SLOPE;
  const zScale = tileW * Z_RATIO;

  const renderedW = isoSpanX * tileW;
  const renderedH = isoSpanY * tileW;

  const originX = padX + (usableW - renderedW) * 0.5 - minIsoX * tileW;
  // Shift composition down a touch so we look slightly down onto the plaza.
  const originY = padTop + (usableH - renderedH) * 0.42 - minIsoY * tileW + safeH * 0.02;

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

function rainSeed(i: number): number {
  let t = (i * 374761393 + 668265263) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  // Distant muted skyline — readable silhouettes, still restrained.
  ctx.save();
  const baseY = height * 0.3;
  // Far row
  for (let i = 0; i < 22; i++) {
    const x = (i / 22) * width + rainSeed(i + 3) * 28 - 14;
    const w = 14 + rainSeed(i + 11) * 36;
    const h = 22 + rainSeed(i + 19) * 55;
    ctx.fillStyle = `rgba(22, 26, 30, ${0.55 + rainSeed(i) * 0.25})`;
    ctx.fillRect(x, baseY - h * 0.72, w, h * 0.72);
  }
  // Nearer skyline band
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * width + rainSeed(i + 41) * 36 - 18;
    const w = 22 + rainSeed(i + 53) * 48;
    const h = 36 + rainSeed(i + 67) * 85;
    ctx.fillStyle = `rgba(28, 32, 36, ${0.65 + rainSeed(i + 5) * 0.2})`;
    ctx.fillRect(x, baseY - h, w, h);
    // Tiny window pinpricks
    if (rainSeed(i + 9) > 0.45) {
      ctx.fillStyle = "rgba(0, 201, 167, 0.12)";
      ctx.fillRect(x + w * 0.35, baseY - h * 0.55, 2, 2);
    }
  }
  ctx.restore();

  const wash = ctx.createRadialGradient(
    width * 0.5,
    height * 0.18,
    10,
    width * 0.5,
    height * 0.42,
    Math.max(width, height) * 0.75,
  );
  wash.addColorStop(0, "rgba(0, 201, 167, 0.05)");
  wash.addColorStop(0.4, "rgba(13, 13, 13, 0)");
  wash.addColorStop(1, "rgba(0, 0, 0, 0.55)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
}

function drawStreetGrid(ctx: CanvasRenderingContext2D, cam: IsoCamera, nowMs: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0006);

  // Horizontal corridors between rows.
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    const y = row * PLOT_PITCH;
    const half = 0.22;
    drawPolygon(
      ctx,
      [
        projectIso(cam, -0.55, y - half, 0.008),
        projectIso(cam, (DISTRICT_COLS - 1) * PLOT_PITCH + 0.55, y - half, 0.008),
        projectIso(cam, (DISTRICT_COLS - 1) * PLOT_PITCH + 0.55, y + half, 0.008),
        projectIso(cam, -0.55, y + half, 0.008),
      ],
      "#101214",
      `rgba(0, 201, 167, ${0.04 + pulse * 0.03})`,
      0.7,
    );
  }

  // Vertical corridors between cols.
  for (let col = 0; col < DISTRICT_COLS; col++) {
    const x = col * PLOT_PITCH;
    const half = 0.2;
    drawPolygon(
      ctx,
      [
        projectIso(cam, x - half, -0.4, 0.006),
        projectIso(cam, x + half, -0.4, 0.006),
        projectIso(cam, x + half, (DISTRICT_ROWS - 1) * PLOT_PITCH + 0.7, 0.006),
        projectIso(cam, x - half, (DISTRICT_ROWS - 1) * PLOT_PITCH + 0.7, 0.006),
      ],
      "#0E1012",
      `rgba(118, 185, 0, ${0.035 + pulse * 0.025})`,
      0.65,
    );
  }
}

function drawSlab(ctx: CanvasRenderingContext2D, cam: IsoCamera, nowMs: number): void {
  const slabThick = 0.26;
  const { minX: x0, maxX: x1, minY: y0, maxY: y1 } = NIGHT_WORLD_BOUNDS;

  const pBack = projectIso(cam, x0, y0, 0);
  const pRight = projectIso(cam, x1, y0, 0);
  const pFront = projectIso(cam, x1, y1, 0);
  const pLeft = projectIso(cam, x0, y1, 0);
  const pRightB = projectIso(cam, x1, y0, -slabThick);
  const pFrontB = projectIso(cam, x1, y1, -slabThick);
  const pLeftB = projectIso(cam, x0, y1, -slabThick);

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.75)";
  ctx.beginPath();
  ctx.moveTo(pLeftB.x - 6, pLeftB.y + 14);
  ctx.lineTo(pFrontB.x, pFrontB.y + 18);
  ctx.lineTo(pRightB.x + 6, pRightB.y + 14);
  ctx.lineTo(pRightB.x, pRightB.y);
  ctx.lineTo(pFrontB.x, pFrontB.y);
  ctx.lineTo(pLeftB.x, pLeftB.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawPolygon(ctx, [pLeft, pFront, pFrontB, pLeftB], "#0A0A0A");
  drawPolygon(ctx, [pFront, pRight, pRightB, pFrontB], "#070707");
  drawPolygon(ctx, [pBack, pRight, pFront, pLeft], "#111111", "rgba(0, 201, 167, 0.12)", 1);

  drawStreetGrid(ctx, cam, nowMs);

  // Wet-road sheen lines (subtle looping reflections).
  const sheen = 0.04 + 0.03 * Math.sin(nowMs * 0.0011);
  ctx.save();
  ctx.strokeStyle = `rgba(180, 200, 210, ${sheen})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = i * 1.15 + 0.2;
    const a = projectIso(cam, x0 + 0.4, y, 0.015);
    const b = projectIso(cam, x1 - 0.4, y, 0.015);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawForegroundSilhouette(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  width: number,
  height: number,
  nowMs: number,
): void {
  ctx.save();
  const y = NIGHT_WORLD_BOUNDS.maxY - 0.08;

  // Near-camera curb band
  drawPolygon(
    ctx,
    [
      projectIso(cam, NIGHT_WORLD_BOUNDS.minX + 0.15, y - 0.18, 0.02),
      projectIso(cam, NIGHT_WORLD_BOUNDS.maxX - 0.15, y - 0.18, 0.02),
      projectIso(cam, NIGHT_WORLD_BOUNDS.maxX - 0.15, y + 0.22, 0.02),
      projectIso(cam, NIGHT_WORLD_BOUNDS.minX + 0.15, y + 0.22, 0.02),
    ],
    "rgba(24, 28, 32, 0.85)",
    "rgba(0, 201, 167, 0.1)",
    1,
  );

  // Corner pylons / gateway silhouettes
  for (const gx of [NIGHT_WORLD_BOUNDS.minX + 0.45, NIGHT_WORLD_BOUNDS.maxX - 0.45]) {
    const base = projectIso(cam, gx, y, 0);
    const top = projectIso(cam, gx, y, 0.85);
    ctx.strokeStyle = "rgba(70, 80, 88, 0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
    ctx.fillStyle = "rgba(55, 62, 70, 0.7)";
    ctx.beginPath();
    ctx.arc(top.x, top.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Static corner figure silhouettes (world-local, non-interactive)
  const pulse = 0.55 + 0.2 * Math.sin(nowMs * 0.001);
  for (const [gx, gy] of [
    [NIGHT_WORLD_BOUNDS.minX + 1.1, y - 0.05],
    [NIGHT_WORLD_BOUNDS.maxX - 1.2, y - 0.08],
  ] as const) {
    const feet = projectIso(cam, gx, gy, 0.02);
    const head = projectIso(cam, gx, gy, 0.38);
    ctx.strokeStyle = `rgba(120, 135, 145, ${0.45 * pulse})`;
    ctx.fillStyle = `rgba(100, 115, 125, ${0.5 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(feet.x, feet.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(head.x, head.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const vig = ctx.createLinearGradient(0, height * 0.78, 0, height);
  vig.addColorStop(0, "rgba(13,13,13,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, height * 0.75, width, height * 0.25);
  ctx.restore();
}

/** Generous hit polygon so pulled-back towers stay clickable. */
function hitPolygonForPlot(
  cam: IsoCamera,
  gx: number,
  gy: number,
  footprint: number,
  heightUnits: number,
): ScreenPoint[] {
  const hx = Math.max(0.55, footprint * 0.72);
  const hy = Math.max(0.52, footprint * 0.7);
  const z1 = Math.max(0.35, heightUnits * 0.95);
  return [
    projectIso(cam, gx - hx, gy - hy, z1),
    projectIso(cam, gx + hx, gy - hy, z1),
    projectIso(cam, gx + hx, gy + hy, z1),
    projectIso(cam, gx + hx, gy + hy, 0),
    projectIso(cam, gx - hx, gy + hy, 0),
    projectIso(cam, gx - hx, gy - hy, 0),
  ];
}

function lightPool(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  gx: number,
  gy: number,
  strength: number,
  radiusScale = 1,
): void {
  const c = projectIso(cam, gx, gy, 0.02);
  const r = cam.tileW * (1.05 + strength * 0.4) * radiusScale;
  const g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, r);
  g.addColorStop(0, `rgba(0, 201, 167, ${0.26 * strength})`);
  g.addColorStop(0.4, `rgba(118, 185, 0, ${0.12 * strength})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r * 1.2, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlaza(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  plaza: NightDistrictBuilding,
  cleared: boolean,
  selected: boolean,
  logoImage: CanvasImageSource | null,
  logoRevealed: boolean,
  nowMs: number,
): { polygon: ScreenPoint[]; anchor: ScreenPoint } {
  const hx = plaza.footprint * 0.52;
  const hy = plaza.footprint * 0.5;
  const z = 0.02;
  const pts = [
    projectIso(cam, plaza.gx - hx, plaza.gy - hy, z),
    projectIso(cam, plaza.gx + hx, plaza.gy - hy, z),
    projectIso(cam, plaza.gx + hx, plaza.gy + hy, z),
    projectIso(cam, plaza.gx - hx, plaza.gy + hy, z),
  ];

  const fill = cleared ? "#1A2228" : "#14181C";
  const edge = cleared ? "rgba(0, 201, 167, 0.45)" : "rgba(120, 140, 150, 0.12)";
  drawPolygon(ctx, pts, fill, edge, cleared ? 1.4 : 0.9);

  // Plaza ring inlay — readable even when covered so the open square reads as a plaza.
  const ring = projectIso(cam, plaza.gx, plaza.gy, 0.03);
  ctx.save();
  ctx.strokeStyle = cleared
    ? `rgba(0, 201, 167, ${0.4 + 0.2 * Math.sin(nowMs * 0.001)})`
    : "rgba(100, 120, 130, 0.45)";
  ctx.lineWidth = cleared ? 1.8 : 1.4;
  ctx.beginPath();
  ctx.ellipse(ring.x, ring.y, cam.tileW * 0.58, cam.tileH * 0.58, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // NIGHT core at plaza centre (always visible, quieter when covered).
  ctx.save();
  ctx.fillStyle = `rgba(0, 201, 167, ${cleared ? 0.55 : 0.28})`;
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, cleared ? 4 : 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawLogoOnPlaza(ctx, cam, plaza, logoImage, logoRevealed && cleared);

  if (selected && cleared) {
    ctx.save();
    ctx.strokeStyle = "rgba(0, 201, 167, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  const anchor = projectIso(cam, plaza.gx, plaza.gy, 0.55);
  // Expanded hit pad for the open plaza.
  const hit = hitPolygonForPlot(cam, plaza.gx, plaza.gy, plaza.footprint * 1.15, 0.45);
  void pts;
  return { polygon: hit, anchor };
}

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

  const sq = size * 0.085;
  const gap = size * 0.035;
  const stackTop = cy - r * 0.62;
  ctx.fillStyle = TEAL;
  for (let i = 0; i < 3; i++) {
    const y = stackTop + i * (sq + gap);
    ctx.fillRect(cx - sq * 0.5, y, sq, sq);
  }
}

function drawLogoOnPlaza(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  plaza: NightDistrictBuilding,
  logoImage: CanvasImageSource | null,
  revealed: boolean,
): void {
  const c = projectIso(cam, plaza.gx, plaza.gy, 0.08);
  const size = cam.tileW * 1.35;

  ctx.save();
  if (!revealed) {
    ctx.globalAlpha = 0.045;
    if (logoImage) ctx.drawImage(logoImage, c.x - size * 0.5, c.y - size * 0.5, size, size);
    else drawNightLogoGeometry(ctx, c.x, c.y, size);
    ctx.restore();
    return;
  }

  const halo = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, size * 0.75);
  halo.addColorStop(0, "rgba(0, 201, 167, 0.2)");
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(c.x, c.y, size * 0.75, 0, Math.PI * 2);
  ctx.fill();

  if (logoImage) ctx.drawImage(logoImage, c.x - size * 0.5, c.y - size * 0.5, size, size);
  else drawNightLogoGeometry(ctx, c.x, c.y, size);
  ctx.restore();
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  b: NightDistrictBuilding,
  cleared: boolean,
  selected: boolean,
  hoverLift: number,
  nowMs: number,
): { polygon: ScreenPoint[]; anchor: ScreenPoint } {
  const dim = cleared ? 1 : 0.4;
  const roof = cleared ? "#2A333A" : "#1A1E22";
  const left = cleared ? "#1C242B" : "#12161A";
  const right = cleared ? "#12171C" : "#0C0F12";
  const edge = cleared
    ? "rgba(0, 201, 167, 0.3)"
    : b.neonEdge
      ? `rgba(0, 201, 167, ${0.1 + 0.06 * Math.sin(nowMs * 0.0008 + b.seed)})`
      : "rgba(120, 140, 150, 0.08)";

  const z0 = hoverLift * 0.1;
  const z1 = z0 + b.heightUnits * (0.85 + dim * 0.15);
  const hx = b.footprint * 0.48;
  const hy = b.footprint * 0.46;

  const faces = drawIsoPrism(ctx, cam, b.gx, b.gy, hx, hy, z0, z1, roof, left, right, edge);

  // Sparse windows
  const winAlpha = cleared ? 0.55 : 0.1;
  ctx.save();
  const winCount = 3 + (b.seed % 4);
  for (let i = 0; i < winCount; i++) {
    const t = (i + 0.45) / (winCount + 0.2);
    const wz = z0 + b.heightUnits * t * 0.88;
    const p = projectIso(cam, b.gx + hx * 0.32, b.gy + hy * 0.12, wz);
    ctx.fillStyle =
      b.block.disclosure === "public"
        ? `rgba(0, 201, 167, ${winAlpha})`
        : `rgba(224, 122, 58, ${winAlpha * 0.65})`;
    ctx.fillRect(p.x - 1.1, p.y - 1.4, 2.2, 2.8);
  }
  ctx.restore();

  // Neon edge accent (restrained)
  if (b.neonEdge) {
    const a = projectIso(cam, b.gx - hx, b.gy + hy, z0 + 0.1);
    const c = projectIso(cam, b.gx - hx, b.gy + hy, z1 - 0.1);
    ctx.save();
    ctx.strokeStyle = `rgba(0, 201, 167, ${cleared ? 0.45 : 0.14})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.restore();
  }

  if (b.hasNightCore) {
    const coreTop = projectIso(cam, b.gx, b.gy, z1 + 0.16);
    const coreGlow = cleared ? 0.7 : 0.32;
    ctx.save();
    ctx.fillStyle = `rgba(0, 201, 167, ${0.55 * coreGlow})`;
    ctx.beginPath();
    ctx.arc(coreTop.x, coreTop.y, cleared ? 4.2 : 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(118, 185, 0, ${0.4 * coreGlow})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  if (b.block.disclosure === "shielded" && !cleared) {
    const seal = projectIso(cam, b.gx, b.gy, z1 * 0.55);
    ctx.save();
    ctx.strokeStyle = `rgba(224, 122, 58, 0.26)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(seal.x, seal.y, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (cleared && b.block.disclosure === "public") {
    const a = projectIso(cam, b.gx - 0.3, b.gy + 0.5, 0.03);
    const c = projectIso(cam, b.gx, b.gy, 0.03);
    ctx.save();
    ctx.strokeStyle = `rgba(0, 201, 167, ${selected ? 0.65 : 0.4})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.restore();
  }

  const polygon = hitPolygonForPlot(cam, b.gx, b.gy, b.footprint, z1);
  const anchor = projectIso(cam, b.gx, b.gy, z1 + 0.22);
  void faces;
  return { polygon, anchor };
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
    const ang = p.phase * Math.PI * 2 + nowMs * 0.0001;
    const gx = b.gx + Math.cos(ang) * p.radius;
    const gy = b.gy + Math.sin(ang) * p.radius * 0.85;
    const baseH = b.isPlaza ? 0.25 : p.height;
    const gz = baseH + Math.sin(nowMs * 0.00035 + p.phase * 6) * 0.06;
    const s = projectIso(cam, gx, gy, gz);
    const alpha = 0.12 + p.life * 0.3;
    ctx.fillStyle = `rgba(118, 185, 0, ${alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWalkers(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  walkers: NightWalker[],
): void {
  ctx.save();
  for (const w of walkers) {
    const path = LIFE_PATHS[w.pathIndex];
    if (!path) continue;
    const pos = samplePath(path, w.t, w.lane);
    const feet = projectIso(cam, pos.x, pos.y, 0.02);
    const mid = projectIso(cam, pos.x, pos.y, 0.22);
    const head = projectIso(cam, pos.x, pos.y, 0.48);
    // Soft contact shadow so silhouettes read on dark asphalt.
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(feet.x, feet.y + 1, 4, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(190, 205, 215, 0.85)";
    ctx.fillStyle = "rgba(175, 190, 200, 0.9)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(feet.x, feet.y);
    ctx.lineTo(mid.x, mid.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(head.x, head.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVehicles(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  vehicles: NightVehicle[],
  nowMs: number,
): void {
  ctx.save();
  for (const v of vehicles) {
    const path = LIFE_PATHS[v.pathIndex];
    if (!path) continue;
    const pos = samplePath(path, v.t, 0);
    const ahead = samplePath(path, (v.t + 0.02) % 1, 0);
    const behind = samplePath(path, (v.t + 0.985) % 1, 0);
    const p = projectIso(cam, pos.x, pos.y, 0.05);
    const q = projectIso(cam, ahead.x, ahead.y, 0.05);
    const r = projectIso(cam, behind.x, behind.y, 0.05);
    const color = v.tint === "teal" ? TEAL : NVIDIA;
    const pulse = 0.55 + 0.35 * Math.sin(nowMs * 0.0035 + v.t * 10);
    ctx.lineCap = "round";
    // Headlights
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55 + pulse * 0.4;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
    // Soft trail / body
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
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
  const count = 480;
  const fall = (nowMs * 0.55) % 1400;
  ctx.save();
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";

  for (let i = 0; i < count; i++) {
    const sx = rainSeed(i) * width;
    const syBase = rainSeed(i + 91) * height;
    const speed = 0.7 + rainSeed(i + 7) * 0.55;
    const sy = (syBase + fall * speed) % (height + 60) - 30;
    const len = 10 + rainSeed(i + 3) * 14;

    let suppress = 0;
    for (const z of clearZones) {
      const dx = sx - z.x;
      const dy = sy - z.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < z.r) suppress = Math.max(suppress, 1 - d / z.r);
    }
    if (suppress > 0.82) continue;

    const alpha = (0.22 + rainSeed(i + 13) * 0.28) * (1 - suppress * 0.95);
    ctx.strokeStyle = `rgba(200, 218, 228, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 1.8, sy + len);
    ctx.stroke();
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
    walkers,
    vehicles,
    uncoveredIds,
    hoveredId,
    selectedId,
    logoImage,
  } = input;

  const cam = createNightCamera(width, height);

  drawBackground(ctx, width, height);
  drawSlab(ctx, cam, nowMs);

  const regions: NightBuildingHitRegion[] = [];
  const clearZones: { x: number; y: number; r: number }[] = [];
  const plaza = buildings.find((b) => b.id === LOGO_PLAZA_ID) ?? buildings.find((b) => b.isPlaza) ?? null;
  const logoRevealed = isLogoRevealed(uncoveredIds, plaza?.id ?? LOGO_PLAZA_ID);

  const ordered = [...buildings].sort((a, b) => a.row - b.row || a.col - b.col);

  // Light pools first (under buildings)
  for (const b of ordered) {
    const cleared = rainClearedFor(uncoveredIds, hoveredId, b.id);
    if (!cleared) continue;
    const strength = selectedId === b.id ? 1 : hoveredId === b.id ? 0.85 : 0.72;
    lightPool(ctx, cam, b.gx, b.gy, strength, b.isPlaza ? 1.35 : 1);
    const c = projectIso(cam, b.gx, b.gy, b.isPlaza ? 0.4 : b.heightUnits * 0.45);
    clearZones.push({
      x: c.x,
      y: c.y - cam.tileH * (b.isPlaza ? 0.4 : 1.1),
      r: cam.tileW * (b.isPlaza ? 2.4 : 1.7),
    });
  }

  for (const b of ordered) {
    const cleared = rainClearedFor(uncoveredIds, hoveredId, b.id);
    const hoverLift = hoveredId === b.id || selectedId === b.id ? 1 : 0;

    if (b.isPlaza) {
      const { polygon, anchor } = drawPlaza(
        ctx,
        cam,
        b,
        cleared,
        selectedId === b.id,
        logoImage,
        logoRevealed,
        nowMs,
      );
      regions.push({ id: b.id, building: b, polygon, anchor, depth: b.gx + b.gy - 0.5 });
      continue;
    }

    const { polygon, anchor } = drawBuilding(
      ctx,
      cam,
      b,
      cleared,
      selectedId === b.id,
      hoverLift,
      nowMs,
    );
    regions.push({ id: b.id, building: b, polygon, anchor, depth: b.gx + b.gy });
  }

  drawDust(ctx, cam, dust, buildings, nowMs);
  drawRain(ctx, width, height, nowMs, clearZones);

  // Wet reflections under cleared pools
  ctx.save();
  for (const b of ordered) {
    if (!rainClearedFor(uncoveredIds, hoveredId, b.id)) continue;
    const c = projectIso(cam, b.gx, b.gy, 0.01);
    ctx.fillStyle = "rgba(0, 201, 167, 0.08)";
    ctx.beginPath();
    ctx.ellipse(
      c.x,
      c.y + 5,
      cam.tileW * (b.isPlaza ? 1.1 : 0.7),
      cam.tileH * (b.isPlaza ? 0.7 : 0.5),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();

  // Life above rain so motion stays readable in the live preview.
  drawVehicles(ctx, cam, vehicles, nowMs);
  drawWalkers(ctx, cam, walkers);
  drawForegroundSilhouette(ctx, cam, width, height, nowMs);

  return { regions, logoRevealed };
}
