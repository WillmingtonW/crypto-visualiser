import { projectIso, type IsoCamera } from "../city/projection";
import type { ScreenPoint } from "../city/types";
import type { ThemeMode } from "../data/types";
import type { CometState } from "./cometSim";
import { drawCardanoCityLight, drawCardanoSanctuaryLogo, drawGrounds } from "./ringGrounds";
import {
  RING_RADIUS,
  RING_SLOTS,
  RING_START_ANGLE,
  slotAngle,
  type RingAccent,
  type RingBuilding,
} from "./ringMapping";
import type { CardanoBlock } from "./types";

export const SLAB_RADIUS = 3.55;

/** Construction is deliberately slow: footprint trace, rise with scan ring, facade, then seal. */
export const RING_RISE_DURATION_MS = 5400;

const TAU = Math.PI * 2;
const ADA_BLUE = "#0033AD";
const ADA_BLUE_SOFT = "#3A6FE0";
const COPPER = "#E07A3A";
const DONATION_NAVY = "#001F6B";
const DONATION_NAVY_RIM = "#4A6FBF";
const ACCENT_HEX: Record<RingAccent, string> = {
  tip: "#76B900",
  teal: "#00C9A7",
  green: "#76B900",
  copper: COPPER,
};

interface RingPalette {
  isNight: boolean;
  slabTop: string;
  slabSideLeft: string;
  slabSideRight: string;
  rim: string;
  gridLine: string;
  padFill: string;
  padBorder: string;
  roof: string;
  left: string;
  right: string;
  edge: string;
  windowOff: string;
  shadow: string;
}

const NIGHT: RingPalette = {
  isNight: true,
  slabTop: "#203139",
  slabSideLeft: "#24363E",
  slabSideRight: "#0D151B",
  rim: "#57737B",
  gridLine: "rgba(130, 165, 178, 0.07)",
  padFill: "#2F444E",
  padBorder: "#617B86",
  roof: "#3A505C",
  left: "#2A414D",
  right: "#0D1B24",
  edge: "#748E96",
  windowOff: "rgba(7, 11, 15, 0.6)",
  shadow: "rgba(0, 0, 0, 0.5)",
};

const DAY: RingPalette = {
  isNight: false,
  slabTop: "#BCC9C0",
  slabSideLeft: "#5F7F78",
  slabSideRight: "#3C5A5B",
  rim: "rgba(0, 70, 62, 0.4)",
  gridLine: "rgba(0, 60, 55, 0.13)",
  padFill: "#A9BBB2",
  padBorder: "rgba(0, 70, 60, 0.26)",
  roof: "#E8DFCB",
  left: "#CDB594",
  right: "#4F7B79",
  edge: "rgba(255, 236, 200, 0.5)",
  windowOff: "rgba(8, 50, 52, 0.45)",
  shadow: "rgba(4, 34, 38, 0.32)",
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
  logo: CanvasImageSource | null;
  reducedMotion: boolean;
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
  donationComet?: CometState | null;
  donationHeight?: number | null;
}

export interface RingRenderResult {
  regions: RingHitRegion[];
  cometAnchor: ScreenPoint | null;
}

export function createRingCamera(width: number, height: number): IsoCamera {
  // Tilt the circular plan up on narrow screens. Keep the portal above the
  // highest roof, and the entire epoch track clear of the wrapping legend.
  const top = height * 0.255;
  const bottom = width <= 445 ? 62 : 46;
  const room = Math.max(1, height - top - bottom);
  const depth = Math.min(0.76, Math.max(0.46, room / (width * 0.9) - 0.075));
  const radius = Math.min(width * 0.46, room / (depth * 1.86 + 0.31));
  const tileW = radius / (SLAB_RADIUS * Math.SQRT2);
  return {
    width, height, tileW, tileH: tileW * depth, zScale: tileW * 0.43,
    originX: width / 2, originY: top + room / 2 + radius * (0.1 - depth * 0.07),
  };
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

/* ----------------------------------- slab --------------------------------- */

function drawSlab(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  nowMs: number,
  rotation: number,
  epochProgress: number,
): void {
  const thick = 0.36;
  const top = arcPoints(cam, SLAB_RADIUS, 0, TAU, 0, TAU / 144);
  const bottom = arcPoints(cam, SLAB_RADIUS, 0, TAU, -thick, TAU / 144);

  ctx.save();
  ctx.fillStyle = pal.isNight ? "rgba(0, 0, 0, 0.55)" : "rgba(35, 52, 70, 0.16)";
  ctx.beginPath();
  ctx.ellipse(
    projectIso(cam, 0, 0, -thick).x,
    projectIso(cam, 0, 0, -thick).y + cam.tileH * 0.16,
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
  const front = -Math.PI / 4;
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 0.7;
  strokePath(ctx, arcPoints(cam, SLAB_RADIUS, front, front + Math.PI, -thick));
  ctx.setLineDash([cam.tileW * 0.46, cam.tileW * 0.12]);
  ctx.strokeStyle = pal.isNight ? "#33867D" : "#256160";
  ctx.lineWidth = Math.max(0.8, cam.tileW * 0.02);
  strokePath(ctx, arcPoints(cam, SLAB_RADIUS, front, front + Math.PI, -thick * 0.55));
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = pal.gridLine;
  for (let i = 0; i < 80; i++) {
    const a = (i / 80) * TAU + rotation;
    ctx.beginPath();
    const p0 = ground(cam, 2.95, a, 0.004);
    const p1 = ground(cam, SLAB_RADIUS - 0.08, a, 0.004);
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();

  const trackR = 3.32;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = pal.isNight ? "rgba(0, 201, 167, 0.16)" : "rgba(14, 94, 87, 0.22)";
  ctx.lineWidth = 3;
  strokePath(ctx, arcPoints(cam, trackR, 0, TAU, 0.008));
  const end = RING_START_ANGLE + TAU * clamp01(epochProgress);
  ctx.strokeStyle = pal.isNight ? "#00C9A7" : "#0A8F7B";
  ctx.lineWidth = Math.min(3.2, cam.tileW * 0.044);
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
    const p1 = ground(cam, trackR + (long ? 0.2 : 0.15), a, 0.01);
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
  ctx.arc(marker.x, marker.y, Math.min(4.2, cam.tileW * 0.075) + pulse, 0, TAU);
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
  if (height < 0.16) return;
  const at = (u: number, v: number) =>
    projectIso(cam, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, z0 + height * v);
  const panel = (u0: number, u1: number, v0: number, v1: number, color: string) =>
    fillPoly(ctx, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], color);
  const rows = Math.max(1, Math.round(height / 0.31));
  const cols = Math.max(2, Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 10));
  const lit = pal.isNight ? accent : mixHex(accent, "#043841", 0.46);
  const reflection = pal.isNight ? "#A9F6EA" : "#CDF1E6";
  const seed = building.seed + salt * 7919;
  for (let row = 0; row < rows; row++) {
    const bottom = (row + 0.12) / rows;
    const top = (row + 0.8) / rows;
    panel(0.02, 0.98, bottom, top, pal.windowOff);
    if (bottom > reveal) continue;
    for (let col = 0; col < cols; col++) {
      const n = hash01(seed, row, col);
      if (n > building.density) continue;
      const left = (col + 0.19) / cols;
      const right = (col + 0.86) / cols;
      panel(left, right, bottom + 0.09 / rows, top - 0.08 / rows, n < 0.08 ? reflection : lit);
    }
    panel(0, 1, top, top + 0.07 / rows, pal.edge);
    if (building.pattern === "ledger") panel(0.03, 0.97, bottom, bottom + 0.065 / rows, lit);
  }
  ctx.strokeStyle = pal.edge;
  ctx.lineWidth = Math.max(0.5, cam.tileW * 0.016);
  if (building.pattern === "lattice" && rows > 1) {
    strokePath(ctx, [at(0.04, 0), at(0.5, 1), at(0.96, 0)]);
  } else if (building.pattern === "traces") {
    for (const u of [0.14, 0.84]) {
      panel(u - 0.04, u + 0.04, 0, 1, pal.right);
      strokePath(ctx, [at(u, 0), at(u, 1)]);
    }
  }
}

interface PrismStyle {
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
  sides = building.sides,
): ScreenPoint[] {
  const corners = prismCorners(cx, cy, radius, sides);
  const hull: ScreenPoint[] = [];

  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const normal = ((i + 1) * TAU) / sides;
    const facing = Math.cos(normal) + Math.sin(normal);
    const quad = [
      projectIso(cam, a.x, a.y, z1),
      projectIso(cam, b.x, b.y, z1),
      projectIso(cam, b.x, b.y, z0),
      projectIso(cam, a.x, a.y, z0),
    ];
    hull.push(...quad);
    if (facing <= 0.0001) continue;
    const t = clamp01(0.5 + (Math.sin(normal) - Math.cos(normal)) * 0.5);
    fillPoly(ctx, quad, mixHex(pal.right, pal.left, t), style.edge, style.edgeWidth);
    drawFacade(ctx, cam, pal, building, accent, a, b, z0, z1, reveal, salt + i);
  }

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
  ctx.lineWidth = Math.min(1, cam.tileW / 65) * (mode === "quiet" ? 1.2 : 2);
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
  ctx.arc(c.x, c.y, Math.min(1, cam.tileW / 65) * (mode === "quiet" ? 1.8 : 2.6), 0, TAU);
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
  for (const r of [0.56, 0.51]) {
    const pts = prismCorners(cx, cy, r, 8).map((c) => projectIso(cam, c.x, c.y, 0.014));
    fillPoly(ctx, pts, r > 0.51 ? pal.padFill : pal.right, pal.padBorder, 0.8);
  }
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: RingPalette,
  building: RingBuilding,
  rotation: number,
  nowMs: number,
  flags: { hovered: boolean; selected: boolean; watched: boolean; docked: boolean; donated: boolean },
  lift: number,
  progress: number,
): RingHitRegion | null {
  const angle = slotAngle(building.slot, rotation);
  const cx = RING_RADIUS * Math.cos(angle);
  const cy = RING_RADIUS * Math.sin(angle);
  const accent = ACCENT_HEX[building.accent];
  const rad = building.radius * 0.84;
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
  const fullHeight = building.heightUnits * Math.max(0.04, rise) * 0.92;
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

  if (building.isTip || flags.selected || flags.hovered || flags.watched || flags.donated) {
    const ringColor = flags.donated ? DONATION_NAVY_RIM : flags.watched ? COPPER : accent;
    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = flags.selected || flags.hovered || flags.watched ? 2.2 : 1.5;
    if (pal.isNight) {
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = active || flags.watched ? 13 : 8;
    }
    strokePath(
      ctx,
      prismCorners(cx, cy, rad + 0.12, 16).map((c) => projectIso(cam, c.x, c.y, 0.018)),
      true,
    );
    ctx.restore();
  }

  const edge = flags.donated ? DONATION_NAVY_RIM : flags.watched ? COPPER : active ? accent : pal.edge;
  const edgeWidth = Math.min(1, cam.tileW / 85) * (flags.donated || flags.watched || active ? 1.25 : 0.75);
  const style: PrismStyle = { edge, edgeWidth };

  // Keep the footprint in the hit region as the building lifts away from it.
  const hull = footprint.map((p) => projectIso(cam, p.x, p.y));
  const roofZ = liftZ + fullHeight;
  let roofRadius = rad;
  const tier = (from: number, to: number, width: number, sides = building.sides, offset = 0) => {
    roofRadius = rad * width;
    const x = cx + offset * rad;
    const y = cy - offset * rad;
    const z = liftZ + to * fullHeight;
    const salt = Math.round(100 * (to + 1 + offset));
    hull.push(...drawPrismTier(ctx, cam, pal, building, x, y, roofRadius, liftZ + from * fullHeight, z,
      style, accent, reveal, salt, sides));
    // Projecting eaves and recessed roof lights.
    const rim = (size: number) => prismCorners(x, y, roofRadius * size, sides)
      .map((c) => projectIso(cam, c.x, c.y, z));
    fillPoly(ctx, rim(1.035), pal.roof, edge, edgeWidth);
    fillPoly(ctx, rim(0.79), pal.right, pal.edge, edgeWidth);
    fillPoly(ctx, rim(0.58), pal.left, rgba(accent, 0.8), edgeWidth);
    if (to >= 0.9) {
      const center = projectIso(cam, x, y, z);
      const w = cam.tileW * roofRadius;
      const d = w * cam.tileH / cam.tileW;
      if (building.slot % 5 === 4) {
        // Twin banks of louvres across the wider hall roofs.
        for (const dir of [-1, 1]) {
          const left = center.x + (dir * 0.22 - 0.16) * w;
          ctx.fillStyle = pal.right;
          ctx.fillRect(left, center.y - d * 0.21, w * 0.32, d * 0.42);
          ctx.fillStyle = pal.edge;
          for (let i = 1; i < 5; i++) {
            ctx.fillRect(left + w * i * 0.063, center.y - d * 0.17, w * 0.03, d * 0.34);
          }
        }
      } else {
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, w * 0.35, d * 0.35, 0, 0, TAU);
        ctx.fillStyle = pal.right;
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = edgeWidth;
        ctx.stroke();
      }
    }
  };
  // Lots have distinct silhouettes; block height, plan, density and glazing
  // still come from the mapped block. Every tier rises with its parent.
  tier(0, 0.22, 1.08, 8);
  switch (building.slot % 5) {
    case 0: { // Stepped ziggurat.
      const levels = building.tiers + 2;
      for (let i = 0; i < levels; i++) {
        tier(0.22 + i * 0.78 / levels, 0.22 + (i + 1) * 0.78 / levels, 1 - i * 0.15);
      }
      break;
    }
    case 1: // Paired gate towers.
      tier(0.22, 0.48, 0.95, 8);
      tier(0.48, 1, 0.47, building.sides, -0.33);
      tier(0.48, 0.9, 0.47, building.sides, 0.33);
      break;
    case 2: // Octagonal drum and ribbed glass observatory.
      tier(0.22, 0.62, 0.95, 8);
      tier(0.62, 0.77, 0.83, 8);
      {
        const base = projectIso(cam, cx, cy, liftZ + fullHeight * 0.77);
        const w = cam.tileW * rad * 0.88;
        const h = fullHeight * 0.23 * cam.zScale;
        const glass = ctx.createLinearGradient(base.x - w, base.y - h, base.x + w, base.y);
        glass.addColorStop(0, pal.edge);
        glass.addColorStop(0.55, pal.left);
        glass.addColorStop(1, pal.right);
        for (const fraction of [1, 0.66, 0.33]) {
          ctx.beginPath();
          ctx.ellipse(base.x, base.y, w * fraction, h, 0, Math.PI, TAU);
          ctx.ellipse(base.x, base.y, w * fraction, w * cam.tileH / cam.tileW, 0, 0, Math.PI);
          if (fraction === 1) {
            ctx.fillStyle = glass;
            ctx.fill();
          }
          ctx.strokeStyle = fraction === 1 ? accent : pal.edge;
          ctx.lineWidth = edgeWidth;
          ctx.stroke();
        }
        hull.push(projectIso(cam, cx, cy, roofZ));
      }
      break;
    case 3: // Lantern spire.
      tier(0.22, 0.62, 0.92, 4);
      tier(0.62, 0.87, 0.69);
      tier(0.87, 1, 0.48, 8);
      break;
    default:
      tier(0.22, 0.9, 0.9);
      tier(0.9, 1, 0.72);
  }
  const entrance = projectIso(cam, cx + rad * 0.62, cy + rad * 0.62, liftZ);
  const step = cam.tileW * 0.032;
  ctx.fillStyle = pal.right;
  ctx.fillRect(entrance.x - step * 4, entrance.y - step * 4 * rise, step * 8, step * 4 * rise);
  for (let i = 0; i < 5; i++) {
    const w = step * (4 + i * 0.4);
    ctx.fillStyle = i === 0 ? accent : pal.edge;
    ctx.fillRect(entrance.x - w, entrance.y + step * (i - 2), w * 2, step * 0.56);
  }
  if (progress >= 0.99) {
    ctx.save();
    ctx.fillStyle = pal.isNight ? "#BAFFF4" : accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = pal.isNight ? step * 3 : 0;
    for (const side of [-1, 1]) {
      ctx.fillRect(entrance.x + step * (7 * side - 0.65), entrance.y, step * 1.3, step * 1.3);
    }
    ctx.restore();
  }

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

  if (flags.donated) {
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.006);
    ctx.save();
    ctx.strokeStyle = DONATION_NAVY_RIM;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.45 + 0.45 * pulse;
    if (pal.isNight) {
      ctx.shadowColor = DONATION_NAVY_RIM;
      ctx.shadowBlur = 18;
    }
    const glow = projectIso(cam, cx, cy, roofZ * 0.45);
    ctx.beginPath();
    ctx.ellipse(glow.x, glow.y, cam.tileW * 0.42, cam.tileW * 0.22, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = rgba(DONATION_NAVY, 0.28 + 0.18 * pulse);
    ctx.fill();
    ctx.restore();
  }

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
  color = COPPER,
  highlight = "#FFD3B3",
): ScreenPoint {
  const z = 0.3;
  const head = ground(cam, comet.radius, comet.angle, z);
  const docked = comet.phase === "docked";

  ctx.save();
  if (!docked) {
    for (let k = 14; k >= 1; k--) {
      const p = ground(cam, comet.radius, comet.angle - k * 0.055, z);
      ctx.fillStyle = rgba(color, 0.5 * (1 - k / 15));
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.6 * (1 - k / 17), 0, TAU);
      ctx.fill();
    }
  }
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.007);
  ctx.strokeStyle = rgba(color === COPPER ? COPPER : DONATION_NAVY_RIM, 0.35 + 0.35 * pulse);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 11 + pulse * 3, 0, TAU);
  ctx.stroke();

  ctx.fillStyle = color === COPPER ? COPPER : DONATION_NAVY_RIM;
  if (pal.isNight) {
    ctx.shadowColor = color === COPPER ? COPPER : DONATION_NAVY_RIM;
    ctx.shadowBlur = 20;
  }
  ctx.beginPath();
  ctx.arc(head.x, head.y, 6.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = highlight;
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(head.x - 1.4, head.y - 1.4, 2.1, 0, TAU);
  ctx.fill();

  const markerY = head.y - 22 - 2 * Math.sin(nowMs * 0.005);
  ctx.fillStyle = color === COPPER ? COPPER : DONATION_NAVY_RIM;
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
    donationComet = null,
    donationHeight = null,
  } = input;
  const pal = theme === "night" ? NIGHT : DAY;
  const cam = createRingCamera(width, height);

  ctx.clearRect(0, 0, width, height);
  const sceneTime = input.reducedMotion ? 0 : nowMs;
  drawSlab(ctx, cam, pal, sceneTime, rotation, epochProgress);
  drawGrounds(ctx, cam, pal.isNight, rotation, sceneTime / 1000, input.logo, SLAB_RADIUS, input.reducedMotion);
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
      sceneTime,
      {
        hovered: hoveredHeight === blockHeight,
        selected: selectedHeight === blockHeight,
        watched: watchedHeight === blockHeight,
        donated: donationHeight === blockHeight,
        docked: watchedHeight === blockHeight && comet?.phase === "docked",
      },
      hoverLifts.get(blockHeight) ?? 0,
      progress,
    );
    if (region) regions.push(region);
  }

  const cometAnchor = comet ? drawComet(ctx, cam, pal, comet, nowMs) : null;
  if (donationComet) drawComet(ctx, cam, pal, donationComet, nowMs, DONATION_NAVY, "#9BB4E8");
  drawCardanoCityLight(ctx, cam, sceneTime / 1000, input.reducedMotion);
  drawCardanoSanctuaryLogo(ctx, cam, sceneTime / 1000, input.logo, input.reducedMotion);

  regions.sort((a, b) => b.depth - a.depth);
  return { regions, cometAnchor };
}
