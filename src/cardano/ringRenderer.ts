import { createIsoCamera, projectIso, type IsoCamera, type WorldBounds } from "../city/projection";
import type { ScreenPoint } from "../city/types";
import type { ThemeMode } from "../data/types";
import type { CometState } from "./cometSim";
import {
  LANE_RADIUS,
  PLAZA_RADIUS,
  RING_RADIUS,
  RING_SLOTS,
  RING_START_ANGLE,
  slotAngle,
  type RingAccent,
  type RingBuilding,
} from "./ringMapping";
import type { CardanoBlock } from "./types";

export const SLAB_RADIUS = 3.55;
export const RING_BOUNDS: WorldBounds = {
  minX: -2.72,
  maxX: 2.72,
  minY: -2.72,
  maxY: 2.72,
  maxZ: 4.3,
};

/** Construction is deliberately slow: footprint trace, rise with scan ring, facade, then seal. */
export const RING_RISE_DURATION_MS = 5400;

const TAU = Math.PI * 2;
const ADA_BLUE = "#0033AD";
const ADA_BLUE_SOFT = "#3A6FE0";
const COPPER = "#E07A3A";
const ACCENT_HEX: Record<RingAccent, string> = {
  tip: "#76B900",
  teal: "#00C9A7",
  green: "#76B900",
  copper: COPPER,
};

interface RingPalette {
  isNight: boolean;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  glow: string;
  hillFar: string;
  hillNear: string;
  slabTop: string;
  slabSideLeft: string;
  slabSideRight: string;
  rim: string;
  gridLine: string;
  laneFill: string;
  padFill: string;
  padBorder: string;
  roof: string;
  left: string;
  right: string;
  edge: string;
  windowOff: string;
  shadow: string;
  line: string;
}

const NIGHT: RingPalette = {
  isNight: true,
  skyTop: "#07090B",
  skyMid: "#0B0F12",
  skyHorizon: "#0F1B1C",
  glow: "rgba(0, 201, 167, 0.10)",
  hillFar: "#0E1518",
  hillNear: "#0A1013",
  slabTop: "#11161A",
  slabSideLeft: "#0B0E11",
  slabSideRight: "#080A0D",
  rim: "rgba(0, 201, 167, 0.26)",
  gridLine: "rgba(130, 165, 178, 0.07)",
  laneFill: "#0D1216",
  padFill: "#171E24",
  padBorder: "rgba(0, 201, 167, 0.16)",
  roof: "#26323A",
  left: "#1A232A",
  right: "#10171D",
  edge: "rgba(165, 205, 212, 0.17)",
  windowOff: "rgba(7, 11, 15, 0.6)",
  shadow: "rgba(0, 0, 0, 0.5)",
  line: "#00C9A7",
};

const DAY: RingPalette = {
  isNight: false,
  skyTop: "#B3C7D8",
  skyMid: "#D0DFEA",
  skyHorizon: "#E8F0F5",
  glow: "rgba(255, 244, 214, 0.45)",
  hillFar: "rgba(139, 166, 178, 0.55)",
  hillNear: "rgba(112, 143, 150, 0.6)",
  slabTop: "#D2DBE3",
  slabSideLeft: "#98A7B4",
  slabSideRight: "#7E8E9C",
  rim: "rgba(40, 62, 80, 0.32)",
  gridLine: "rgba(38, 54, 70, 0.1)",
  laneFill: "#BCC8D3",
  padFill: "#C3CED8",
  padBorder: "rgba(32, 52, 68, 0.2)",
  roof: "#E2E9EF",
  left: "#AEBBC8",
  right: "#7F8E9D",
  edge: "rgba(255, 255, 255, 0.45)",
  windowOff: "rgba(31, 45, 58, 0.4)",
  shadow: "rgba(27, 40, 56, 0.22)",
  line: "#0E5E57",
};

export interface RingHitRegion {
  height: number;
  block: CardanoBlock;
  polygon: ScreenPoint[];
  anchor: ScreenPoint;
  depth: number;
}

export interface RingRenderInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  nowMs: number;
  theme: ThemeMode;
  buildings: RingBuilding[];
  rotation: number;
  epochProgress: number;
  hoveredHeight: number | null;
  selectedHeight: number | null;
  hoverLifts: Map<number, number>;
  risingBlocks: Record<number, number>;
  comet: CometState | null;
  watchedHeight: number | null;
}

export interface RingRenderResult {
  regions: RingHitRegion[];
  cometAnchor: ScreenPoint | null;
}

export function createRingCamera(width: number, height: number): IsoCamera {
  return createIsoCamera(width, height, RING_BOUNDS);
}

/* ------------------------------ colour utils ------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const mix = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${mix(ar, br)}, ${mix(ag, bg)}, ${mix(ab, bb)})`;
}

function hash01(seed: number, a: number, b: number): number {
  let h = (seed ^ Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

/* ----------------------------- drawing helpers ---------------------------- */

function fillPoly(
  ctx: CanvasRenderingContext2D,
  pts: ScreenPoint[],
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function ground(cam: IsoCamera, radius: number, angle: number, z = 0): ScreenPoint {
  return projectIso(cam, radius * Math.cos(angle), radius * Math.sin(angle), z);
}

function arcPoints(
  cam: IsoCamera,
  radius: number,
  from: number,
  to: number,
  z = 0,
  stepRad = TAU / 120,
): ScreenPoint[] {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / stepRad));
  const out: ScreenPoint[] = [];
  for (let i = 0; i <= steps; i++) out.push(ground(cam, radius, from + ((to - from) * i) / steps, z));
  return out;
}

function strokePath(ctx: CanvasRenderingContext2D, pts: ScreenPoint[], close = false): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
  ctx.stroke();
}

function convexHull(points: ScreenPoint[]): ScreenPoint[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: ScreenPoint, a: ScreenPoint, b: ScreenPoint) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: ScreenPoint[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: ScreenPoint[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/* -------------------------------- backdrop -------------------------------- */

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pal: RingPalette,
  nowMs: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.55, pal.skyMid);
  sky.addColorStop(1, pal.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const horizonY = height * 0.5;
  const glow = ctx.createRadialGradient(width * 0.5, horizonY, width * 0.02, width * 0.5, horizonY, width * 0.7);
  glow.addColorStop(0, pal.glow);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  if (pal.isNight) {
    for (let i = 0; i < 54; i++) {
      const x = hash01(11, i, 1) * width;
      const y = hash01(11, i, 2) * height * 0.46;
      const twinkle = 0.45 + 0.4 * Math.sin(nowMs * 0.0006 + i * 1.7);
      ctx.fillStyle = `rgba(200, 225, 235, ${(0.12 + 0.28 * hash01(11, i, 3)) * twinkle})`;
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    const mx = width * 0.82;
    const my = height * 0.17;
    const halo = ctx.createRadialGradient(mx, my, 2, mx, my, 70);
    halo.addColorStop(0, "rgba(190, 222, 230, 0.2)");
    halo.addColorStop(1, "rgba(190, 222, 230, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(mx - 80, my - 80, 160, 160);
    ctx.fillStyle = "rgba(214, 232, 238, 0.82)";
    ctx.beginPath();
    ctx.arc(mx, my, 11, 0, TAU);
    ctx.fill();
  } else {
    const sx = width * 0.2;
    const sy = height * 0.2;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 120);
    halo.addColorStop(0, "rgba(255, 246, 220, 0.85)");
    halo.addColorStop(1, "rgba(255, 246, 220, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 130, sy - 130, 260, 260);
    ctx.fillStyle = "rgba(255, 252, 240, 0.95)";
    ctx.beginPath();
    ctx.arc(sx, sy, 15, 0, TAU);
    ctx.fill();
  }

  for (let i = 0; i < 3; i++) {
    const span = width + 320;
    const x = ((nowMs * (0.004 + i * 0.0016) + i * span * 0.37) % span) - 160;
    const y = height * (0.16 + i * 0.075);
    ctx.fillStyle = pal.isNight ? "rgba(120, 160, 170, 0.035)" : "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.ellipse(x, y, 90 + i * 30, 12 + i * 3, 0, 0, TAU);
    ctx.ellipse(x + 46, y - 7, 56 + i * 16, 10 + i * 2, 0, 0, TAU);
    ctx.fill();
  }

  const hills = (base: number, amp: number, phase: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 12) {
      const t = x / width;
      const y =
        base -
        amp * (0.55 * Math.sin(t * 5.2 + phase) + 0.3 * Math.sin(t * 11.3 + phase * 2.1) + 0.15 * Math.sin(t * 2.3));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  };
  hills(height * 0.56, height * 0.045, 0.6, pal.hillFar);
  hills(height * 0.62, height * 0.035, 2.4, pal.hillNear);
}

/* ----------------------------------- slab --------------------------------- */

function drawSlab(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  nowMs: number,
  rotation: number,
  epochProgress: number,
): void {
  const thick = 0.24;
  const top = arcPoints(cam, SLAB_RADIUS, 0, TAU, 0, TAU / 144);
  const bottom = arcPoints(cam, SLAB_RADIUS, 0, TAU, -thick, TAU / 144);

  ctx.save();
  ctx.fillStyle = pal.isNight ? "rgba(0, 0, 0, 0.55)" : "rgba(35, 52, 70, 0.16)";
  ctx.beginPath();
  ctx.ellipse(
    projectIso(cam, 0, 0, -thick).x,
    projectIso(cam, 0, 0, -thick).y + cam.tileH * 0.5,
    SLAB_RADIUS * cam.tileW * 1.42,
    SLAB_RADIUS * cam.tileH * 1.42 + 10,
    0,
    0,
    TAU,
  );
  ctx.fill();
  ctx.restore();

  const segs = top.length - 1;
  for (let i = 0; i < segs; i++) {
    const mid = (i + 0.5) * (TAU / segs);
    if (Math.cos(mid) + Math.sin(mid) <= 0) continue;
    const shade = clamp01((mid + Math.PI / 4) / Math.PI);
    fillPoly(
      ctx,
      [top[i], top[i + 1], bottom[i + 1], bottom[i]],
      mixHex(pal.slabSideRight, pal.slabSideLeft, shade),
    );
  }

  fillPoly(ctx, top, pal.slabTop, pal.rim, 1.2);

  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = pal.gridLine;
  for (const r of [0.65, 2.15, 2.9]) strokePath(ctx, arcPoints(cam, r, 0, TAU, 0.004), true);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU + rotation * 0.4;
    ctx.beginPath();
    const p0 = ground(cam, 2.95, a, 0.004);
    const p1 = ground(cam, SLAB_RADIUS - 0.08, a, 0.004);
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();

  const trackR = 3.22;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = pal.isNight ? "rgba(0, 201, 167, 0.16)" : "rgba(14, 94, 87, 0.22)";
  ctx.lineWidth = 3;
  strokePath(ctx, arcPoints(cam, trackR, 0, TAU, 0.008));
  const end = RING_START_ANGLE + TAU * clamp01(epochProgress);
  ctx.strokeStyle = pal.isNight ? "#00C9A7" : "#0A8F7B";
  ctx.lineWidth = 3.2;
  if (pal.isNight) {
    ctx.shadowColor = "#00C9A7";
    ctx.shadowBlur = 8;
  }
  if (epochProgress > 0.002) strokePath(ctx, arcPoints(cam, trackR, RING_START_ANGLE, end, 0.012));
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1;
  ctx.strokeStyle = pal.isNight ? "rgba(165, 205, 212, 0.3)" : "rgba(28, 44, 60, 0.35)";
  for (let i = 0; i < 20; i++) {
    const a = RING_START_ANGLE + (i / 20) * TAU;
    const long = i % 5 === 0;
    const p0 = ground(cam, trackR + 0.1, a, 0.01);
    const p1 = ground(cam, trackR + (long ? 0.24 : 0.17), a, 0.01);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  const marker = ground(cam, trackR, end, 0.05);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.003);
  ctx.fillStyle = "#76B900";
  ctx.shadowColor = "#76B900";
  ctx.shadowBlur = pal.isNight ? 12 : 4;
  ctx.beginPath();
  ctx.arc(marker.x, marker.y, 4.2 + pulse * 1.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPlazaAndLane(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  nowMs: number,
  rotation: number,
): void {
  fillPoly(ctx, arcPoints(cam, LANE_RADIUS + 0.17, 0, TAU, 0.006), pal.laneFill);
  fillPoly(ctx, arcPoints(cam, LANE_RADIUS - 0.17, 0, TAU, 0.007), pal.slabTop);

  ctx.save();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = pal.isNight ? "rgba(0, 201, 167, 0.34)" : "rgba(14, 94, 87, 0.4)";
  ctx.setLineDash([7, 9]);
  ctx.lineDashOffset = -rotation * 150;
  strokePath(ctx, arcPoints(cam, LANE_RADIUS, 0, TAU, 0.01), true);
  ctx.setLineDash([]);

  ctx.strokeStyle = pal.padBorder;
  for (let i = 0; i < RING_SLOTS; i++) {
    const a = slotAngle(i, rotation);
    const p0 = ground(cam, PLAZA_RADIUS + 0.12, a, 0.008);
    const p1 = ground(cam, LANE_RADIUS - 0.2, a, 0.008);
    const p2 = ground(cam, LANE_RADIUS + 0.2, a, 0.008);
    const p3 = ground(cam, RING_RADIUS - 0.62, a, 0.008);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.stroke();
  }
  ctx.restore();

  const plaza = arcPoints(cam, PLAZA_RADIUS, 0, TAU, 0.012);
  fillPoly(ctx, plaza, pal.isNight ? "#0E1317" : "#C9D4DE", pal.padBorder, 1);

  const bodyStart = nowMs * 0.00008;
  const bodySpan = TAU * 0.86;
  const bodyR = PLAZA_RADIUS * 0.74;
  ctx.save();
  ctx.lineCap = "round";
  const slices = 36;
  for (let i = 0; i < slices; i++) {
    const t = i / slices;
    const a0 = bodyStart + bodySpan * t;
    const a1 = bodyStart + bodySpan * (t + 1 / slices) + 0.01;
    ctx.strokeStyle = pal.isNight ? `rgba(0, 201, 167, ${0.06 + 0.5 * t})` : `rgba(14, 94, 87, ${0.08 + 0.5 * t})`;
    ctx.lineWidth = 1 + 3.4 * t;
    strokePath(ctx, arcPoints(cam, bodyR, a0, a1, 0.02, TAU / 160));
  }
  const head = ground(cam, bodyR, bodyStart + bodySpan, 0.04);
  ctx.fillStyle = "#76B900";
  ctx.shadowColor = "#76B900";
  ctx.shadowBlur = pal.isNight ? 10 : 3;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 4.4, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = pal.isNight ? "rgba(0, 201, 167, 0.28)" : "rgba(14, 94, 87, 0.35)";
  ctx.lineWidth = 1;
  strokePath(ctx, arcPoints(cam, 0.42, 0, TAU, 0.02), true);
  ctx.strokeStyle = ADA_BLUE;
  ctx.lineWidth = 1.8;
  if (pal.isNight) {
    ctx.shadowColor = ADA_BLUE_SOFT;
    ctx.shadowBlur = 10;
  }
  const sealPulse = 0.6 + 0.4 * Math.sin(nowMs * 0.0018);
  ctx.globalAlpha = 0.55 + 0.4 * sealPulse;
  strokePath(ctx, arcPoints(cam, 0.24, 0, TAU, 0.025), true);
  ctx.fillStyle = ADA_BLUE;
  const core = projectIso(cam, 0, 0, 0.03);
  ctx.beginPath();
  ctx.arc(core.x, core.y, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* -------------------------------- buildings ------------------------------- */

interface Corner {
  x: number;
  y: number;
}

function prismCorners(cx: number, cy: number, radius: number, sides: number): Corner[] {
  const out: Corner[] = [];
  for (let i = 0; i < sides; i++) {
    const a = Math.PI / sides + (i * TAU) / sides;
    out.push({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
  }
  return out;
}

function drawFacade(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  building: RingBuilding,
  accent: string,
  a: Corner,
  b: Corner,
  z0: number,
  z1: number,
  reveal: number,
  salt: number,
): void {
  if (reveal <= 0.02) return;
  const height = z1 - z0;
  if (height < 0.3) return;
  const at = (u: number, v: number) =>
    projectIso(cam, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, z0 + height * v);
  const rows = Math.max(3, Math.floor(height / 0.2));
  const vmax = clamp01(reveal);
  const lineColor = pal.isNight ? rgba(accent, 0.36) : "rgba(20, 44, 58, 0.34)";
  const litColor = pal.isNight ? accent : mixHex(accent, "#0A1A24", 0.5);
  const node = Math.max(1.3, cam.tileW * 0.017);
  const seed = building.seed + salt * 7919;
  const lit: ScreenPoint[] = [];

  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = lineColor;
  ctx.beginPath();

  const segment = (u0: number, v0: number, u1: number, v1: number) => {
    if (v0 > vmax && v1 > vmax) return;
    const p0 = at(u0, Math.min(v0, vmax));
    const p1 = at(u1, Math.min(v1, vmax));
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
  };
  const maybeLit = (u: number, v: number, key: number) => {
    if (v > vmax) return;
    if (hash01(seed, key, 91) < building.density) lit.push(at(u, v));
  };

  if (building.pattern === "traces") {
    const buses = 3 + (seed % 2);
    const us = Array.from({ length: buses }, (_, i) => (i + 1) / (buses + 1));
    us.forEach((u, i) => {
      const top = 0.7 + 0.24 * hash01(seed, i, 3);
      segment(u, 0.05, u, Math.min(top, vmax));
    });
    for (let r = 0; r < rows; r++) {
      const v = (r + 0.5) / rows;
      const i = Math.floor(hash01(seed, r, 5) * (buses - 1));
      segment(us[i], v, us[i + 1], v);
      maybeLit(us[i], v, r * 2);
      maybeLit(us[i + 1], v, r * 2 + 1);
    }
  } else if (building.pattern === "lattice") {
    segment(0.1, 0.04, 0.9, 0.04);
    for (let r = 0; r < rows; r++) {
      const v0 = r / rows;
      const v1 = (r + 1) / rows;
      segment(0.1, v1 - 0.02, 0.9, v1 - 0.02);
      if (hash01(seed, r, 7) > 0.22) {
        segment(0.1, v0 + 0.03, 0.9, v1 - 0.03);
        segment(0.9, v0 + 0.03, 0.1, v1 - 0.03);
        maybeLit(0.5, (v0 + v1) / 2, r);
      }
    }
    segment(0.1, 0.04, 0.1, 0.96);
    segment(0.9, 0.04, 0.9, 0.96);
  } else {
    for (let r = 0; r < rows; r++) {
      const v = (r + 0.5) / rows;
      const len = 0.38 + 0.52 * hash01(seed, r, 9);
      segment(0.1, v, 0.1 + len * 0.8, v);
      segment(0.1, v - 0.03, 0.1, v + 0.03);
      if (r % 3 === 0) segment(0.1, v + 0.045, 0.1 + len * 0.3, v + 0.045);
      maybeLit(0.1 + len * 0.8, v, r);
    }
  }
  ctx.stroke();

  ctx.fillStyle = litColor;
  if (pal.isNight) {
    ctx.shadowColor = accent;
    ctx.shadowBlur = 5;
  }
  for (const p of lit) {
    ctx.beginPath();
    ctx.rect(p.x - node, p.y - node, node * 2, node * 2);
    ctx.fill();
  }
  ctx.restore();
}

interface PrismStyle {
  roof: string;
  left: string;
  right: string;
  edge: string;
  edgeWidth: number;
}

function drawPrismTier(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  building: RingBuilding,
  cx: number,
  cy: number,
  radius: number,
  z0: number,
  z1: number,
  style: PrismStyle,
  accent: string,
  reveal: number,
  salt: number,
): ScreenPoint[] {
  const corners = prismCorners(cx, cy, radius, building.sides);
  const hull: ScreenPoint[] = [];

  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const normal = Math.PI / building.sides + (i * TAU) / building.sides + Math.PI / building.sides;
    const facing = Math.cos(normal) + Math.sin(normal);
    const quad = [
      projectIso(cam, a.x, a.y, z1),
      projectIso(cam, b.x, b.y, z1),
      projectIso(cam, b.x, b.y, z0),
      projectIso(cam, a.x, a.y, z0),
    ];
    hull.push(...quad);
    if (facing <= 0.0001) continue;
    const t = clamp01((normal + Math.PI / 4) / Math.PI);
    fillPoly(ctx, quad, mixHex(style.right, style.left, t), style.edge, style.edgeWidth);
    drawFacade(ctx, cam, pal, building, accent, a, b, z0, z1, reveal, salt + i);
  }

  const roof = corners.map((c) => projectIso(cam, c.x, c.y, z1));
  fillPoly(ctx, roof, style.roof, style.edge, style.edgeWidth);
  hull.push(...roof);
  return hull;
}

function drawSeal(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  cx: number,
  cy: number,
  z: number,
  nowMs: number,
  phase: number,
  mode: "quiet" | "tip" | "active",
  isNight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const bob = 0.05 * Math.sin(nowMs * 0.0013 + phase);
  const r = mode === "quiet" ? 0.15 : 0.2;
  const color = mode === "active" ? ADA_BLUE : mode === "tip" ? "#76B900" : "#00C9A7";
  const glow = mode === "active" ? ADA_BLUE_SOFT : color;
  ctx.save();
  ctx.globalAlpha = alpha * (mode === "quiet" ? 0.55 : 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = mode === "quiet" ? 1.2 : 2;
  if (isNight) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = mode === "quiet" ? 4 : 12;
  }
  const pts: ScreenPoint[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    pts.push(projectIso(cam, cx + r * Math.cos(a), cy + r * Math.sin(a), z + bob));
  }
  strokePath(ctx, pts, true);
  const c = projectIso(cam, cx, cy, z + bob);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(c.x, c.y, mode === "quiet" ? 1.8 : 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPad(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  slot: number,
  rotation: number,
): void {
  const a = slotAngle(slot, rotation);
  const cx = RING_RADIUS * Math.cos(a);
  const cy = RING_RADIUS * Math.sin(a);
  const pts = prismCorners(cx, cy, 0.7, 8).map((c) => projectIso(cam, c.x, c.y, 0.014));
  fillPoly(ctx, pts, pal.padFill, pal.padBorder, 1);
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  building: RingBuilding,
  rotation: number,
  nowMs: number,
  flags: { hovered: boolean; selected: boolean; watched: boolean; docked: boolean },
  lift: number,
  progress: number,
): RingHitRegion | null {
  const angle = slotAngle(building.slot, rotation);
  const cx = RING_RADIUS * Math.cos(angle);
  const cy = RING_RADIUS * Math.sin(angle);
  const accent = ACCENT_HEX[building.accent];
  const rad = building.radius;
  const active = flags.hovered || flags.selected;

  const footprint = prismCorners(cx, cy, rad + 0.08, building.sides);
  if (progress < 0.2) {
    const trace = progress / 0.2;
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    if (pal.isNight) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 8;
    }
    const pts = footprint.map((c) => projectIso(cam, c.x, c.y, 0.02));
    const count = Math.max(1, Math.round(trace * pts.length * 4) / 4);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= Math.floor(count); i++) ctx.lineTo(pts[i % pts.length].x, pts[i % pts.length].y);
    ctx.stroke();
    ctx.restore();
    return null;
  }

  const rise = easeInOutSine((progress - 0.2) / 0.72);
  const fullHeight = building.heightUnits * Math.max(0.04, rise);
  const liftZ = lift * 0.24;
  const reveal = progress >= 0.99 ? 1 : rise;

  const shadowGrow = 0.05 + lift * 0.08;
  fillPoly(
    ctx,
    prismCorners(cx + 0.06 + lift * 0.06, cy + 0.06 + lift * 0.06, rad + shadowGrow, building.sides).map((c) =>
      projectIso(cam, c.x, c.y, 0.012),
    ),
    pal.shadow,
  );

  if (building.isTip || flags.selected || flags.hovered || flags.watched) {
    const ringColor = flags.watched ? COPPER : flags.selected ? ADA_BLUE : building.isTip ? "#76B900" : accent;
    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = flags.selected || flags.hovered || flags.watched ? 2.2 : 1.5;
    if (pal.isNight) {
      ctx.shadowColor = flags.selected && !flags.watched ? ADA_BLUE_SOFT : ringColor;
      ctx.shadowBlur = active || flags.watched ? 13 : 8;
    }
    strokePath(
      ctx,
      prismCorners(cx, cy, rad + 0.17, 16).map((c) => projectIso(cam, c.x, c.y, 0.018)),
      true,
    );
    ctx.restore();
  }

  const edge = flags.watched ? COPPER : active ? ADA_BLUE : pal.edge;
  const edgeWidth = flags.watched || active ? 1.9 : 0.8;
  const style: PrismStyle = { roof: pal.roof, left: pal.left, right: pal.right, edge, edgeWidth };

  const hull: ScreenPoint[] = [];
  let roofZ: number;
  let roofRadius: number;
  if (building.tiers === 1) {
    roofZ = liftZ + fullHeight;
    roofRadius = rad;
    hull.push(...drawPrismTier(ctx, cam, pal, building, cx, cy, rad, liftZ, roofZ, style, accent, reveal, 0));
  } else {
    const split = fullHeight * 0.68;
    hull.push(...drawPrismTier(ctx, cam, pal, building, cx, cy, rad, liftZ, liftZ + split, style, accent, reveal, 0));
    roofZ = liftZ + fullHeight;
    roofRadius = rad * 0.7;
    hull.push(
      ...drawPrismTier(ctx, cam, pal, building, cx, cy, roofRadius, liftZ + split, roofZ, style, accent, reveal, 3),
    );
  }

  const inlay = prismCorners(cx, cy, roofRadius * 0.62, building.sides).map((c) => projectIso(cam, c.x, c.y, roofZ + 0.004));
  ctx.save();
  ctx.strokeStyle = pal.isNight ? rgba(accent, 0.5) : "rgba(20, 44, 58, 0.4)";
  ctx.lineWidth = 1;
  strokePath(ctx, inlay, true);
  ctx.restore();

  if (progress < 0.99) {
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    if (pal.isNight) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
    }
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(nowMs * 0.008);
    strokePath(
      ctx,
      prismCorners(cx, cy, roofRadius + 0.08, building.sides).map((c) => projectIso(cam, c.x, c.y, roofZ + 0.01)),
      true,
    );
    ctx.restore();
  }

  const sealAlpha = progress >= 0.99 ? 1 : clamp01((progress - 0.88) / 0.12);
  drawSeal(
    ctx,
    cam,
    cx,
    cy,
    roofZ + 0.38,
    nowMs,
    building.seed % 7,
    active ? "active" : building.isTip ? "tip" : "quiet",
    pal.isNight,
    sealAlpha,
  );

  if (flags.docked) {
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.006);
    ctx.save();
    ctx.strokeStyle = COPPER;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.35 + 0.5 * pulse;
    if (pal.isNight) {
      ctx.shadowColor = COPPER;
      ctx.shadowBlur = 16;
    }
    const base = projectIso(cam, cx, cy, roofZ + 0.38);
    const top = projectIso(cam, cx, cy, roofZ + 1.2);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
    ctx.restore();
  }

  const polygon = convexHull(hull);
  return {
    height: building.block.height,
    block: building.block,
    polygon,
    anchor: projectIso(cam, cx, cy, roofZ + 0.5),
    depth: cx + cy,
  };
}

/* ---------------------------------- comet --------------------------------- */

function drawComet(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  comet: CometState,
  nowMs: number,
): ScreenPoint {
  const z = 0.3;
  const head = ground(cam, comet.radius, comet.angle, z);
  const docked = comet.phase === "docked";

  ctx.save();
  if (!docked) {
    for (let k = 14; k >= 1; k--) {
      const p = ground(cam, comet.radius, comet.angle - k * 0.055, z);
      ctx.fillStyle = rgba(COPPER, 0.5 * (1 - k / 15));
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.6 * (1 - k / 17), 0, TAU);
      ctx.fill();
    }
  }
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.007);
  ctx.strokeStyle = rgba(COPPER, 0.35 + 0.35 * pulse);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 11 + pulse * 3, 0, TAU);
  ctx.stroke();

  ctx.fillStyle = COPPER;
  if (pal.isNight) {
    ctx.shadowColor = COPPER;
    ctx.shadowBlur = 20;
  }
  ctx.beginPath();
  ctx.arc(head.x, head.y, 6.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#FFD3B3";
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(head.x - 1.4, head.y - 1.4, 2.1, 0, TAU);
  ctx.fill();

  const markerY = head.y - 22 - 2 * Math.sin(nowMs * 0.005);
  ctx.fillStyle = COPPER;
  ctx.beginPath();
  ctx.moveTo(head.x, markerY + 8);
  ctx.lineTo(head.x - 6, markerY);
  ctx.lineTo(head.x, markerY - 8);
  ctx.lineTo(head.x + 6, markerY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return { x: head.x, y: head.y };
}

/* ------------------------------- entry point ------------------------------ */

export function renderOuroborosCity(input: RingRenderInput): RingRenderResult {
  const {
    ctx,
    width,
    height,
    nowMs,
    theme,
    buildings,
    rotation,
    epochProgress,
    hoveredHeight,
    selectedHeight,
    hoverLifts,
    risingBlocks,
    comet,
    watchedHeight,
  } = input;
  const pal = theme === "night" ? NIGHT : DAY;
  const cam = createRingCamera(width, height);

  drawBackdrop(ctx, width, height, pal, nowMs);
  drawSlab(ctx, cam, pal, nowMs, rotation, epochProgress);
  drawPlazaAndLane(ctx, cam, pal, nowMs, rotation);
  for (let slot = 0; slot < RING_SLOTS; slot++) drawPad(ctx, cam, pal, slot, rotation);

  const sorted = [...buildings].sort((a, b) => {
    const pa = slotAngle(a.slot, rotation);
    const pb = slotAngle(b.slot, rotation);
    return Math.cos(pa) + Math.sin(pa) - (Math.cos(pb) + Math.sin(pb));
  });

  const regions: RingHitRegion[] = [];
  for (const building of sorted) {
    const startedAt = risingBlocks[building.block.height];
    if (startedAt !== undefined && nowMs < startedAt) continue;
    const progress =
      startedAt !== undefined ? clamp01((nowMs - startedAt) / RING_RISE_DURATION_MS) : 1;
    const blockHeight = building.block.height;
    const region = drawBuilding(
      ctx,
      cam,
      pal,
      building,
      rotation,
      nowMs,
      {
        hovered: hoveredHeight === blockHeight,
        selected: selectedHeight === blockHeight,
        watched: watchedHeight === blockHeight,
        docked: watchedHeight === blockHeight && comet?.phase === "docked",
      },
      hoverLifts.get(blockHeight) ?? 0,
      progress,
    );
    if (region) regions.push(region);
  }

  const cometAnchor = comet ? drawComet(ctx, cam, pal, comet, nowMs) : null;

  regions.sort((a, b) => b.depth - a.depth);
  return { regions, cometAnchor };
}
