import type { ThemeMode } from "../data/types";
import { DISTRICT_COLS, DISTRICT_ROWS, PLOT_PITCH } from "./mapping";
import {
  createIsoCamera,
  projectIso,
  ROAD_WORLD,
  WORLD_BOUNDS,
  type IsoCamera,
} from "./projection";
import { truckLaneOffset, type CargoTruck } from "./truckSim";
import type {
  MempoolVisualProfile,
  ScreenPoint,
  TowerAccentTier,
  TowerBlueprint,
  TowerHitRegion,
  TruckFeeClass,
} from "./types";

export interface ScenePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  horizonGlow: string;
  skylineFar: string;
  slabTop: string;
  slabEdgeLeft: string;
  slabEdgeRight: string;
  gridLine: string;
  plotBase: string;
  plotBorder: string;
  roadSurface: string;
  roadCurb: string;
  roadMarking: string;
  towerRoof: string;
  towerLeft: string;
  towerRight: string;
  towerEdge: string;
  towerWindowOff: string;
  shadowColor: string;
  gateSteel: string;
  gateSteelLight: string;
  truckBodyLeft: string;
  truckBodyRight: string;
  truckRoof: string;
  truckCab: string;
  labelText: string;
  labelMuted: string;
  isNight: boolean;
}

export const NIGHT_PALETTE: ScenePalette = {
  skyTop: "#090B0D",
  skyMid: "#0D1014",
  skyHorizon: "#10191E",
  horizonGlow: "rgba(0, 201, 167, 0.11)",
  skylineFar: "#10161B",
  slabTop: "#12161B",
  slabEdgeLeft: "#0B0E12",
  slabEdgeRight: "#080A0D",
  gridLine: "rgba(130, 165, 178, 0.085)",
  plotBase: "#161C22",
  plotBorder: "rgba(0, 201, 167, 0.14)",
  roadSurface: "#111519",
  roadCurb: "#232B33",
  roadMarking: "rgba(0, 201, 167, 0.35)",
  towerRoof: "#27303A",
  towerLeft: "#1B222A",
  towerRight: "#12171D",
  towerEdge: "rgba(165, 198, 212, 0.16)",
  towerWindowOff: "rgba(7, 11, 15, 0.65)",
  shadowColor: "rgba(0, 0, 0, 0.52)",
  gateSteel: "#1E262E",
  gateSteelLight: "#313D49",
  truckBodyLeft: "#202A33",
  truckBodyRight: "#151C23",
  truckRoof: "#2F3C47",
  truckCab: "#3C4B58",
  labelText: "#E6EEF3",
  labelMuted: "rgba(195, 214, 224, 0.62)",
  isNight: true,
};

export const DAY_PALETTE: ScenePalette = {
  skyTop: "#B7C8D8",
  skyMid: "#D1DEE9",
  skyHorizon: "#E5EEF5",
  horizonGlow: "rgba(0, 201, 167, 0.08)",
  skylineFar: "rgba(128, 148, 166, 0.35)",
  slabTop: "#CED7E0",
  slabEdgeLeft: "#97A5B3",
  slabEdgeRight: "#7F8E9D",
  gridLine: "rgba(38, 54, 70, 0.11)",
  plotBase: "#C1CCD6",
  plotBorder: "rgba(32, 52, 68, 0.2)",
  roadSurface: "#36404A",
  roadCurb: "#7A8896",
  roadMarking: "rgba(235, 243, 248, 0.55)",
  towerRoof: "#DDE5EC",
  towerLeft: "#A8B6C4",
  towerRight: "#7B8A99",
  towerEdge: "rgba(255, 255, 255, 0.42)",
  towerWindowOff: "rgba(31, 45, 58, 0.48)",
  shadowColor: "rgba(27, 40, 56, 0.24)",
  gateSteel: "#475563",
  gateSteelLight: "#697989",
  truckBodyLeft: "#E2E8EE",
  truckBodyRight: "#B2BECA",
  truckRoof: "#F3F6F9",
  truckCab: "#2F3A45",
  labelText: "#16212C",
  labelMuted: "rgba(28, 42, 56, 0.68)",
  isNight: false,
};

const ACCENT_HEX: Record<TowerAccentTier, string> = {
  tip: "#F7931A",
  copper: "#E07A3A",
  teal: "#00C9A7",
  green: "#76B900",
};

const TRUCK_ACCENT_HEX: Record<TruckFeeClass, string> = {
  express: "#F7931A",
  standard: "#00C9A7",
  economy: "#76B900",
};

const WATCHED_ACCENT_HEX = "#E07A3A";

const RISE_DURATION_MS = 1850;

export interface RenderSceneInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  nowMs: number;
  theme: ThemeMode;
  towers: TowerBlueprint[];
  trucks: CargoTruck[];
  mempoolProfile: MempoolVisualProfile;
  hoveredHeight: number | null;
  selectedHeight: number | null;
  hoverLifts: Map<number, number>;
  risingBlocks: Record<number, number>;
  gateFlash: number;
}

export function easeOutCubic(t: number): number {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv;
}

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

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: IsoCamera,
  pal: ScenePalette,
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.55, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle atmospheric horizon glow behind the city silhouette.
  const glowY = height * 0.46;
  const glow = ctx.createRadialGradient(
    width * 0.52,
    glowY,
    width * 0.04,
    width * 0.52,
    glowY,
    width * 0.62,
  );
  glow.addColorStop(0, pal.horizonGlow);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural horizon band & distant industrial silhouette.
  const horizonBaseY = projectIso(cam, 0, 0, 0).y - cam.tileH * 0.6;
  ctx.save();
  ctx.fillStyle = pal.skylineFar;
  const bars = [
    [0.04, 0.05, 34],
    [0.11, 0.03, 52],
    [0.16, 0.045, 28],
    [0.24, 0.032, 46],
    [0.32, 0.055, 62],
    [0.42, 0.036, 40],
    [0.56, 0.04, 58],
    [0.64, 0.05, 34],
    [0.73, 0.035, 66],
    [0.81, 0.045, 44],
    [0.89, 0.05, 30],
  ] as const;

  for (const [fx, fw, h] of bars) {
    ctx.fillRect(width * fx, horizonBaseY - h, width * fw, h + 160);
  }
  ctx.restore();
}

function drawPlatformSlab(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: ScenePalette,
  nowMs: number,
): void {
  const slabThick = 0.24;
  const x0 = WORLD_BOUNDS.minX;
  const x1 = WORLD_BOUNDS.maxX;
  const y0 = WORLD_BOUNDS.minY;
  const y1 = WORLD_BOUNDS.maxY;

  const pBack = projectIso(cam, x0, y0, 0);
  const pRight = projectIso(cam, x1, y0, 0);
  const pFront = projectIso(cam, x1, y1, 0);
  const pLeft = projectIso(cam, x0, y1, 0);

  const pRightB = projectIso(cam, x1, y0, -slabThick);
  const pFrontB = projectIso(cam, x1, y1, -slabThick);
  const pLeftB = projectIso(cam, x0, y1, -slabThick);

  // Drop shadow under slab
  ctx.save();
  ctx.fillStyle = pal.isNight ? "rgba(0,0,0,0.65)" : "rgba(35,52,70,0.18)";
  ctx.beginPath();
  ctx.moveTo(pLeftB.x - 6, pLeftB.y + 10);
  ctx.lineTo(pFrontB.x, pFrontB.y + 14);
  ctx.lineTo(pRightB.x + 6, pRightB.y + 10);
  ctx.lineTo(pRightB.x, pRightB.y);
  ctx.lineTo(pFrontB.x, pFrontB.y);
  ctx.lineTo(pLeftB.x, pLeftB.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Left & Right chamfered foundation edges
  drawPolygon(ctx, [pLeft, pFront, pFrontB, pLeftB], pal.slabEdgeLeft);
  drawPolygon(ctx, [pFront, pRight, pRightB, pFrontB], pal.slabEdgeRight);
  drawPolygon(
    ctx,
    [pBack, pRight, pFront, pLeft],
    pal.slabTop,
    pal.isNight ? "rgba(0, 201, 167, 0.22)" : "rgba(42, 62, 82, 0.28)",
    1.1,
  );

  // Crisp subtle isometric city grid across the top deck.
  ctx.save();
  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = 1;
  for (let gx = Math.ceil(x0); gx <= Math.floor(x1); gx += 0.62) {
    const a = projectIso(cam, gx, y0 + 0.06, 0);
    const b = projectIso(cam, gx, y1 - 0.06, 0);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let gy = Math.ceil(y0); gy <= Math.floor(y1); gy += 0.62) {
    const a = projectIso(cam, x0 + 0.06, gy, 0);
    const b = projectIso(cam, x1 - 0.06, gy, 0);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();

  // Plot foundations for the 5×3 district grid so every tower sits on an architectural plinth.
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      const gx = col * PLOT_PITCH;
      const gy = row * PLOT_PITCH;
      const half = 0.49;
      const pts = [
        projectIso(cam, gx - half, gy - half, 0.005),
        projectIso(cam, gx + half, gy - half, 0.005),
        projectIso(cam, gx + half, gy + half, 0.005),
        projectIso(cam, gx - half, gy + half, 0.005),
      ];
      drawPolygon(ctx, pts, pal.plotBase, pal.plotBorder, 0.85);
    }
  }

  // Settlement conduit line connecting the Settlement Gate directly to the Chain Tip plot (col 4, row 2).
  const gateConnect = projectIso(cam, ROAD_WORLD.gateX, ROAD_WORLD.yCenter - ROAD_WORLD.halfWidth, 0.01);
  const tipPlot = projectIso(cam, 4 * PLOT_PITCH, 2 * PLOT_PITCH + 0.5, 0.01);
  const pulse = 0.55 + 0.45 * Math.sin(nowMs * 0.004);
  ctx.save();
  ctx.strokeStyle = pal.isNight
    ? `rgba(0, 201, 167, ${0.35 + pulse * 0.35})`
    : `rgba(0, 145, 122, ${0.35 + pulse * 0.25})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(gateConnect.x, gateConnect.y);
  ctx.lineTo(tipPlot.x, tipPlot.y);
  ctx.stroke();
  ctx.restore();
}

function drawSettlementRoad(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: ScenePalette,
  nowMs: number,
): void {
  const yTop = ROAD_WORLD.yCenter - ROAD_WORLD.halfWidth;
  const yBot = ROAD_WORLD.yCenter + ROAD_WORLD.halfWidth;
  const xStart = WORLD_BOUNDS.minX + 0.02;
  const xEnd = WORLD_BOUNDS.maxX - 0.02;

  // Outer raised curbs
  const curbPad = 0.08;
  drawPolygon(
    ctx,
    [
      projectIso(cam, xStart, yTop - curbPad, 0.01),
      projectIso(cam, xEnd, yTop - curbPad, 0.01),
      projectIso(cam, xEnd, yBot + curbPad, 0.01),
      projectIso(cam, xStart, yBot + curbPad, 0.01),
    ],
    pal.roadCurb,
  );

  // Asphalt roadway
  drawPolygon(
    ctx,
    [
      projectIso(cam, xStart, yTop, 0.015),
      projectIso(cam, xEnd, yTop, 0.015),
      projectIso(cam, xEnd, yBot, 0.015),
      projectIso(cam, xStart, yBot, 0.015),
    ],
    pal.roadSurface,
  );

  // Center dashed lane divider
  const midStart = projectIso(cam, xStart + 0.15, ROAD_WORLD.yCenter, 0.02);
  const midEnd = projectIso(cam, ROAD_WORLD.gateX - 0.12, ROAD_WORLD.yCenter, 0.02);
  ctx.save();
  ctx.strokeStyle = pal.roadMarking;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = -((nowMs * 0.018) % 14);
  ctx.beginPath();
  ctx.moveTo(midStart.x, midStart.y);
  ctx.lineTo(midEnd.x, midEnd.y);
  ctx.stroke();
  ctx.restore();

  // Settlement stop-line bar in front of the gate
  const stopA = projectIso(cam, ROAD_WORLD.gateX - 0.22, yTop + 0.07, 0.02);
  const stopB = projectIso(cam, ROAD_WORLD.gateX - 0.22, yBot - 0.07, 0.02);
  ctx.save();
  ctx.strokeStyle = "rgba(247, 147, 26, 0.72)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(stopA.x, stopA.y);
  ctx.lineTo(stopB.x, stopB.y);
  ctx.stroke();
  ctx.restore();
}

function drawWatchedHalo(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  truck: CargoTruck,
  gy: number,
  nowMs: number,
  isNight: boolean,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0045);
  const center = projectIso(cam, truck.x, gy, 0.02);
  const rx = cam.tileW * (0.62 + pulse * 0.08);
  const ry = rx * 0.5;

  ctx.save();
  const glow = ctx.createRadialGradient(center.x, center.y, 2, center.x, center.y, rx);
  glow.addColorStop(0, `rgba(224, 122, 58, ${(isNight ? 0.42 : 0.3) + pulse * 0.12})`);
  glow.addColorStop(1, "rgba(224, 122, 58, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(224, 122, 58, ${0.55 + pulse * 0.3})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();

  const markerBase = projectIso(cam, truck.x, gy, 0.4);
  const bob = Math.sin(nowMs * 0.004) * cam.tileW * 0.035;
  const size = Math.max(4.5, cam.tileW * 0.07);
  const my = markerBase.y - cam.tileW * 0.2 + bob;
  ctx.strokeStyle = "rgba(224, 122, 58, 0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(markerBase.x, markerBase.y);
  ctx.lineTo(markerBase.x, my + size);
  ctx.stroke();
  ctx.fillStyle = WATCHED_ACCENT_HEX;
  ctx.beginPath();
  ctx.moveTo(markerBase.x, my + size);
  ctx.lineTo(markerBase.x + size, my);
  ctx.lineTo(markerBase.x, my - size);
  ctx.lineTo(markerBase.x - size, my);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTruck(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  truck: CargoTruck,
  pal: ScenePalette,
  nowMs: number,
): void {
  if (truck.alpha <= 0.02) return;
  const gy = ROAD_WORLD.yCenter + truckLaneOffset(truck);
  const halfLen = truck.length * 0.5;
  const halfWid = 0.125;
  const bodyH = 0.19;
  const accent = truck.watched ? WATCHED_ACCENT_HEX : TRUCK_ACCENT_HEX[truck.feeClass];

  ctx.save();
  ctx.globalAlpha = truck.alpha;

  if (truck.watched) {
    drawWatchedHalo(ctx, cam, truck, gy, nowMs, pal.isNight);
  }

  // Soft isometric ground shadow under truck
  drawPolygon(
    ctx,
    [
      projectIso(cam, truck.x - halfLen - 0.02, gy - halfWid - 0.01, 0.018),
      projectIso(cam, truck.x + halfLen + 0.04, gy - halfWid - 0.01, 0.018),
      projectIso(cam, truck.x + halfLen + 0.04, gy + halfWid + 0.04, 0.018),
      projectIso(cam, truck.x - halfLen - 0.02, gy + halfWid + 0.04, 0.018),
    ],
    pal.shadowColor,
  );

  // Night headlights cone ahead of the cab (+gx direction)
  if (pal.isNight) {
    const headBase = projectIso(cam, truck.x + halfLen, gy, 0.06);
    const beamLeft = projectIso(cam, truck.x + halfLen + 0.42, gy - 0.14, 0.02);
    const beamRight = projectIso(cam, truck.x + halfLen + 0.42, gy + 0.14, 0.02);
    const beamGrad = ctx.createLinearGradient(
      headBase.x,
      headBase.y,
      (beamLeft.x + beamRight.x) * 0.5,
      (beamLeft.y + beamRight.y) * 0.5,
    );
    beamGrad.addColorStop(0, "rgba(218, 252, 245, 0.32)");
    beamGrad.addColorStop(1, "rgba(218, 252, 245, 0)");
    drawPolygon(ctx, [headBase, beamLeft, beamRight], beamGrad);
  }

  // Cargo container (rear 72% of truck)
  const cargoStart = truck.x - halfLen;
  const cargoEnd = truck.x + halfLen * 0.46;
  const cargoCx = (cargoStart + cargoEnd) * 0.5;
  const cargoHx = (cargoEnd - cargoStart) * 0.5;

  drawIsoPrism(
    ctx,
    cam,
    cargoCx,
    gy,
    cargoHx,
    halfWid,
    0.04,
    0.04 + bodyH,
    truck.watched ? "#F0904F" : pal.truckRoof,
    truck.watched ? "#C2652B" : pal.truckBodyLeft,
    truck.watched ? "#93491F" : pal.truckBodyRight,
    pal.isNight ? "rgba(255,255,255,0.08)" : "rgba(18,28,38,0.18)",
  );

  // Glowing fee-tier stripe along the cargo container side & roof edge
  const stripeL0 = projectIso(cam, cargoStart + 0.03, gy + halfWid, 0.04 + bodyH * 0.62);
  const stripeL1 = projectIso(cam, cargoEnd - 0.02, gy + halfWid, 0.04 + bodyH * 0.62);
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1.8, cam.tileW * 0.034);
  ctx.beginPath();
  ctx.moveTo(stripeL0.x, stripeL0.y);
  ctx.lineTo(stripeL1.x, stripeL1.y);
  ctx.stroke();

  // Tractor cab (front 26%)
  const cabStart = cargoEnd + 0.015;
  const cabEnd = truck.x + halfLen;
  const cabCx = (cabStart + cabEnd) * 0.5;
  const cabHx = (cabEnd - cabStart) * 0.5;

  drawIsoPrism(
    ctx,
    cam,
    cabCx,
    gy,
    cabHx,
    halfWid * 0.9,
    0.04,
    0.04 + bodyH * 0.82,
    pal.truckCab,
    pal.truckBodyLeft,
    pal.truckCab,
  );

  // Brake glow on queued trucks
  if (truck.queued) {
    const tailPt = projectIso(cam, cargoStart, gy, 0.08);
    ctx.fillStyle = "rgba(224, 92, 58, 0.9)";
    ctx.beginPath();
    ctx.arc(tailPt.x, tailPt.y, Math.max(1.6, cam.tileW * 0.025), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSettlementGateBackPylon(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: ScenePalette,
): void {
  const gx = ROAD_WORLD.gateX;
  const yBack = ROAD_WORLD.yCenter - ROAD_WORLD.halfWidth - 0.14;
  drawIsoPrism(
    ctx,
    cam,
    gx,
    yBack,
    0.13,
    0.11,
    0.01,
    1.12,
    pal.gateSteelLight,
    pal.gateSteel,
    pal.slabEdgeLeft,
    pal.towerEdge,
  );
}

function drawSettlementGateFrontAndBridge(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: ScenePalette,
  nowMs: number,
  gateFlash: number,
  mempoolProfile: MempoolVisualProfile,
): void {
  const gx = ROAD_WORLD.gateX;
  const yBack = ROAD_WORLD.yCenter - ROAD_WORLD.halfWidth - 0.14;
  const yFront = ROAD_WORLD.yCenter + ROAD_WORLD.halfWidth + 0.14;

  // Translucent vertical scan curtain across the roadway
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.005);
  const curtainAlpha = (pal.isNight ? 0.14 : 0.11) + pulse * 0.07 + gateFlash * 0.34;
  const curtainColor =
    gateFlash > 0.25
      ? `rgba(247, 147, 26, ${curtainAlpha.toFixed(3)})`
      : `rgba(0, 201, 167, ${curtainAlpha.toFixed(3)})`;
  drawPolygon(
    ctx,
    [
      projectIso(cam, gx, yBack + 0.08, 0.02),
      projectIso(cam, gx, yFront - 0.08, 0.02),
      projectIso(cam, gx, yFront - 0.08, 0.96),
      projectIso(cam, gx, yBack + 0.08, 0.96),
    ],
    curtainColor,
  );

  // Front steel pylon
  drawIsoPrism(
    ctx,
    cam,
    gx,
    yFront,
    0.13,
    0.11,
    0.01,
    1.12,
    pal.gateSteelLight,
    pal.gateSteel,
    pal.slabEdgeLeft,
    pal.towerEdge,
  );

  // Overhead gantry span connecting back & front pylons
  const bridgeCy = (yBack + yFront) * 0.5;
  const bridgeHy = (yFront - yBack) * 0.5 + 0.1;
  drawIsoPrism(
    ctx,
    cam,
    gx,
    bridgeCy,
    0.16,
    bridgeHy,
    0.96,
    1.22,
    pal.gateSteelLight,
    pal.gateSteel,
    pal.slabEdgeLeft,
    pal.towerEdge,
  );

  // Glowing LED status strip along gantry fascia
  const stripA = projectIso(cam, gx - 0.16, yBack + 0.12, 1.07);
  const stripB = projectIso(cam, gx - 0.16, yFront - 0.12, 1.07);
  const statusColor =
    mempoolProfile.pressureLevel === "congested"
      ? "#E07A3A"
      : mempoolProfile.pressureLevel === "elevated"
        ? "#F7931A"
        : "#00C9A7";

  ctx.save();
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = Math.max(2.2, cam.tileW * 0.036);
  ctx.shadowColor = statusColor;
  ctx.shadowBlur = pal.isNight ? 10 + gateFlash * 10 : 3;
  ctx.beginPath();
  ctx.moveTo(stripA.x, stripA.y);
  ctx.lineTo(stripB.x, stripB.y);
  ctx.stroke();

  // Bitcoin orange crest badge mounted at top-center of Settlement Gate
  const badgeCenter = projectIso(cam, gx, bridgeCy, 1.5);
  const badgeR = Math.max(11, cam.tileW * 0.175);
  ctx.shadowColor = "rgba(247, 147, 26, 0.78)";
  ctx.shadowBlur = pal.isNight ? 16 + gateFlash * 12 : 5;
  ctx.fillStyle = "#16120E";
  ctx.strokeStyle = "#F7931A";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(badgeCenter.x, badgeCenter.y, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = "#F7931A";
  ctx.font = `700 ${Math.round(badgeR * 1.18)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("₿", badgeCenter.x, badgeCenter.y + 0.5);
  ctx.restore();
}

function drawTowerWindows(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  z0: number,
  z1: number,
  density: number,
  seed: number,
  accentHex: string,
  pal: ScenePalette,
  riseProgress: number,
): void {
  const tierH = z1 - z0;
  if (tierH < 0.35) return;

  const floors = Math.max(2, Math.floor(tierH / 0.27));
  const cols = 4;

  // Deterministic pseudo-random helper per window cell
  const cellOn = (face: number, floor: number, col: number) => {
    const h = ((seed ^ (face * 374761393) ^ (floor * 668265263) ^ (col * 2147483647)) >>> 0) % 1000;
    return h / 1000 < density;
  };

  const litLeft = pal.isNight ? accentHex : "rgba(18, 34, 48, 0.62)";
  const litRight = pal.isNight ? accentHex : "rgba(14, 28, 40, 0.72)";

  for (let f = 0; f < floors; f++) {
    // Sequential floor illumination during the construction rise animation
    const floorFrac = (f + 0.5) / floors;
    const floorLitAllowed = riseProgress >= 0.99 || floorFrac <= riseProgress * 1.05;

    const wz0 = z0 + 0.1 + f * ((tierH - 0.18) / floors);
    const wz1 = wz0 + Math.min(0.12, (tierH - 0.18) / floors * 0.52);

    // Left facade (+gy)
    for (let c = 0; c < cols; c++) {
      const u0 = -hx + 0.08 + (c / cols) * (hx * 2 - 0.16);
      const u1 = u0 + ((hx * 2 - 0.16) / cols) * 0.62;
      const isLit = floorLitAllowed && cellOn(1, f, c);
      const pts = [
        projectIso(cam, cx + u0, cy + hy + 0.002, wz1),
        projectIso(cam, cx + u1, cy + hy + 0.002, wz1),
        projectIso(cam, cx + u1, cy + hy + 0.002, wz0),
        projectIso(cam, cx + u0, cy + hy + 0.002, wz0),
      ];
      ctx.save();
      if (isLit && pal.isNight) {
        ctx.globalAlpha = 0.78;
      }
      drawPolygon(ctx, pts, isLit ? litLeft : pal.towerWindowOff);
      ctx.restore();
    }

    // Right facade (+gx)
    for (let c = 0; c < cols; c++) {
      const v0 = -hy + 0.08 + (c / cols) * (hy * 2 - 0.16);
      const v1 = v0 + ((hy * 2 - 0.16) / cols) * 0.62;
      const isLit = floorLitAllowed && cellOn(2, f, c);
      const pts = [
        projectIso(cam, cx + hx + 0.002, cy + v0, wz1),
        projectIso(cam, cx + hx + 0.002, cy + v1, wz1),
        projectIso(cam, cx + hx + 0.002, cy + v1, wz0),
        projectIso(cam, cx + hx + 0.002, cy + v0, wz0),
      ];
      ctx.save();
      if (isLit && pal.isNight) {
        ctx.globalAlpha = 0.56;
      }
      drawPolygon(ctx, pts, isLit ? litRight : pal.towerWindowOff);
      ctx.restore();
    }
  }
}

function drawTower(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  tower: TowerBlueprint,
  pal: ScenePalette,
  nowMs: number,
  isHovered: boolean,
  isSelected: boolean,
  hoverLift: number,
  riseProgress: number,
): TowerHitRegion {
  const accent = ACCENT_HEX[tower.accentTier];
  const liftZ = hoverLift * 0.26;
  const fullHeight = tower.heightUnits * Math.max(0.06, riseProgress);
  const hx = tower.footprint * 0.5;
  const hy = tower.footprint * 0.5;

  // Ground shadow (expands subtly as building lifts on hover)
  const shadowGrow = 0.04 + hoverLift * 0.09;
  const shadowOffset = 0.05 + hoverLift * 0.08;
  drawPolygon(
    ctx,
    [
      projectIso(cam, tower.gx - hx - shadowGrow, tower.gy - hy - shadowGrow, 0.012),
      projectIso(cam, tower.gx + hx + shadowOffset, tower.gy - hy - shadowGrow, 0.012),
      projectIso(cam, tower.gx + hx + shadowOffset, tower.gy + hy + shadowOffset, 0.012),
      projectIso(cam, tower.gx - hx - shadowGrow, tower.gy + hy + shadowOffset, 0.012),
    ],
    pal.shadowColor,
  );

  // Highlight ground ring for Chain Tip, Selected, or Hovered tower
  if (tower.isTip || isSelected || isHovered) {
    const ringHalf = hx + 0.09;
    const ringPts = [
      projectIso(cam, tower.gx - ringHalf, tower.gy - ringHalf, 0.016),
      projectIso(cam, tower.gx + ringHalf, tower.gy - ringHalf, 0.016),
      projectIso(cam, tower.gx + ringHalf, tower.gy + ringHalf, 0.016),
      projectIso(cam, tower.gx - ringHalf, tower.gy + ringHalf, 0.016),
    ];
    ctx.save();
    ctx.strokeStyle = tower.isTip ? "#F7931A" : isSelected ? "#00C9A7" : accent;
    ctx.lineWidth = isSelected || isHovered ? 2.1 : 1.5;
    if (pal.isNight) {
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = isHovered || isSelected ? 12 : 7;
    }
    ctx.beginPath();
    ctx.moveTo(ringPts[0].x, ringPts[0].y);
    for (let i = 1; i < ringPts.length; i++) ctx.lineTo(ringPts[i].x, ringPts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Tier geometry breakdown (industrial monolithic setbacks)
  const tiers: Array<{ z0: number; z1: number; sx: number; sy: number }> = [];
  if (tower.setbackTiers === 1) {
    tiers.push({ z0: liftZ, z1: liftZ + fullHeight, sx: hx, sy: hy });
  } else if (tower.setbackTiers === 2) {
    const split = fullHeight * 0.66;
    tiers.push({ z0: liftZ, z1: liftZ + split, sx: hx, sy: hy });
    tiers.push({ z0: liftZ + split, z1: liftZ + fullHeight, sx: hx * 0.74, sy: hy * 0.74 });
  } else {
    const s1 = fullHeight * 0.5;
    const s2 = fullHeight * 0.82;
    tiers.push({ z0: liftZ, z1: liftZ + s1, sx: hx, sy: hy });
    tiers.push({ z0: liftZ + s1, z1: liftZ + s2, sx: hx * 0.78, sy: hy * 0.78 });
    tiers.push({ z0: liftZ + s2, z1: liftZ + fullHeight, sx: hx * 0.56, sy: hy * 0.56 });
  }

  const edgeStroke =
    isHovered || isSelected
      ? accent
      : pal.towerEdge;

  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    drawIsoPrism(
      ctx,
      cam,
      tower.gx,
      tower.gy,
      t.sx,
      t.sy,
      t.z0,
      t.z1,
      pal.towerRoof,
      pal.towerLeft,
      pal.towerRight,
      edgeStroke,
    );

    drawTowerWindows(
      ctx,
      cam,
      tower.gx,
      tower.gy,
      t.sx,
      t.sy,
      t.z0,
      t.z1,
      tower.windowDensity,
      tower.seed + i * 97,
      accent,
      pal,
      riseProgress,
    );

    // Signature vertical accent conduit strip on the front corner spine of the base tier
    if (i === 0) {
      const spineTop = projectIso(cam, tower.gx + t.sx, tower.gy + t.sy, t.z1 - 0.06);
      const spineBot = projectIso(cam, tower.gx + t.sx, tower.gy + t.sy, t.z0 + 0.06);
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = isHovered || isSelected || tower.isTip ? 2.2 : 1.3;
      ctx.globalAlpha = pal.isNight ? (isHovered || tower.isTip ? 0.95 : 0.55) : 0.7;
      ctx.beginPath();
      ctx.moveTo(spineTop.x, spineTop.y);
      ctx.lineTo(spineBot.x, spineBot.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Rooftop industrial detail on top tier
  const topTier = tiers[tiers.length - 1];
  const roofZ = topTier.z1;

  if (riseProgress > 0.78) {
    const detailAlpha = Math.min(1, (riseProgress - 0.78) / 0.22);
    ctx.save();
    ctx.globalAlpha = detailAlpha;

    if (tower.roofFeature === "beacon") {
      // Chain Tip crown ring + glowing Bitcoin orange spire beacon
      const crownHx = topTier.sx * 0.65;
      const crownHy = topTier.sy * 0.65;
      drawIsoPrism(
        ctx,
        cam,
        tower.gx,
        tower.gy,
        crownHx,
        crownHy,
        roofZ,
        roofZ + 0.14,
        "#F7931A",
        "#B96A0E",
        "#8C4D07",
      );
      const mastBase = projectIso(cam, tower.gx, tower.gy, roofZ + 0.14);
      const mastTip = projectIso(cam, tower.gx, tower.gy, roofZ + 0.72);
      ctx.strokeStyle = "#F7931A";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mastBase.x, mastBase.y);
      ctx.lineTo(mastTip.x, mastTip.y);
      ctx.stroke();

      const pulseR = 3.5 + 2.2 * Math.sin(nowMs * 0.0055);
      ctx.fillStyle = "#F7931A";
      ctx.shadowColor = "#F7931A";
      ctx.shadowBlur = pal.isNight ? 14 : 4;
      ctx.beginPath();
      ctx.arc(mastTip.x, mastTip.y, pulseR, 0, Math.PI * 2);
      ctx.fill();
    } else if (tower.roofFeature === "spire") {
      const mastBase = projectIso(cam, tower.gx, tower.gy, roofZ);
      const mastTip = projectIso(cam, tower.gx, tower.gy, roofZ + 0.56);
      ctx.strokeStyle = pal.isNight ? "#7A94A6" : "#4A5A6A";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mastBase.x, mastBase.y);
      ctx.lineTo(mastTip.x, mastTip.y);
      ctx.stroke();

      const blink = 0.55 + 0.45 * Math.sin(nowMs * 0.004 + tower.recencyIndex);
      ctx.fillStyle = accent;
      ctx.globalAlpha = detailAlpha * blink;
      ctx.beginPath();
      ctx.arc(mastTip.x, mastTip.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (tower.roofFeature === "cooling") {
      // Twin industrial HVAC / cooling modules
      const modSize = topTier.sx * 0.28;
      drawIsoPrism(
        ctx,
        cam,
        tower.gx - modSize * 0.9,
        tower.gy,
        modSize,
        modSize * 0.85,
        roofZ,
        roofZ + 0.14,
        pal.towerRoof,
        pal.towerLeft,
        pal.towerRight,
        pal.towerEdge,
      );
      drawIsoPrism(
        ctx,
        cam,
        tower.gx + modSize * 0.9,
        tower.gy,
        modSize,
        modSize * 0.85,
        roofZ,
        roofZ + 0.11,
        pal.towerRoof,
        pal.towerLeft,
        pal.towerRight,
        pal.towerEdge,
      );
    } else if (tower.roofFeature === "helipad") {
      const padPts = [
        projectIso(cam, tower.gx - topTier.sx * 0.62, tower.gy - topTier.sy * 0.62, roofZ + 0.01),
        projectIso(cam, tower.gx + topTier.sx * 0.62, tower.gy - topTier.sy * 0.62, roofZ + 0.01),
        projectIso(cam, tower.gx + topTier.sx * 0.62, tower.gy + topTier.sy * 0.62, roofZ + 0.01),
        projectIso(cam, tower.gx - topTier.sx * 0.62, tower.gy + topTier.sy * 0.62, roofZ + 0.01),
      ];
      drawPolygon(ctx, padPts, "rgba(0, 0, 0, 0.18)", accent, 1.1);
    }

    ctx.restore();
  }

  // Construction scan-ring glow while a newly mined block is rising (progress < 0.99)
  if (riseProgress < 0.99) {
    const ringPts = [
      projectIso(cam, tower.gx - hx - 0.06, tower.gy - hy - 0.06, roofZ),
      projectIso(cam, tower.gx + hx + 0.06, tower.gy - hy - 0.06, roofZ),
      projectIso(cam, tower.gx + hx + 0.06, tower.gy + hy + 0.06, roofZ),
      projectIso(cam, tower.gx - hx - 0.06, tower.gy + hy + 0.06, roofZ),
    ];
    ctx.save();
    ctx.strokeStyle = tower.isTip ? "#F7931A" : "#00C9A7";
    ctx.lineWidth = 2.4;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(ringPts[0].x, ringPts[0].y);
    for (let i = 1; i < ringPts.length; i++) ctx.lineTo(ringPts[i].x, ringPts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Build crisp 6-vertex screen-space silhouette polygon for accurate pointer hit-testing.
  const bTop = projectIso(cam, tower.gx - hx, tower.gy - hy, liftZ + fullHeight);
  const rTop = projectIso(cam, tower.gx + hx, tower.gy - hy, liftZ + fullHeight);
  const rBot = projectIso(cam, tower.gx + hx, tower.gy - hy, liftZ);
  const fBot = projectIso(cam, tower.gx + hx, tower.gy + hy, liftZ);
  const lBot = projectIso(cam, tower.gx - hx, tower.gy + hy, liftZ);
  const lTop = projectIso(cam, tower.gx - hx, tower.gy + hy, liftZ + fullHeight);

  const anchor = projectIso(cam, tower.gx, tower.gy, liftZ + fullHeight + 0.35);

  return {
    height: tower.block.height,
    block: tower.block,
    polygon: [bTop, rTop, rBot, fBot, lBot, lTop],
    anchor,
    depth: tower.gx + tower.gy,
  };
}

/**
 * Render the complete Bitcoin Settlement City isometric scene and return
 * front-to-back hit regions for hovered/clicked tower detection.
 */
export function renderSettlementCity(input: RenderSceneInput): TowerHitRegion[] {
  const {
    ctx,
    width,
    height,
    nowMs,
    theme,
    towers,
    trucks,
    mempoolProfile,
    hoveredHeight,
    selectedHeight,
    hoverLifts,
    risingBlocks,
    gateFlash,
  } = input;

  const pal = theme === "night" ? NIGHT_PALETTE : DAY_PALETTE;
  const cam = createIsoCamera(width, height);

  // 1. Atmospheric sky + distant horizon silhouette
  drawBackdrop(ctx, width, height, cam, pal);

  // 2. Isometric platform slab, street grid, district plinths & settlement conduit
  drawPlatformSlab(ctx, cam, pal, nowMs);

  // 3. Foreground dual-lane Settlement Road
  drawSettlementRoad(ctx, cam, pal, nowMs);

  // 4. Confirmed Block Industrial Towers (sorted back-to-front by gx + gy)
  const sortedTowers = [...towers].sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
  const hitRegions: TowerHitRegion[] = [];

  for (const tower of sortedTowers) {
    const riseStart = risingBlocks[tower.block.height];
    const riseProgress =
      riseStart !== undefined
        ? easeOutCubic((nowMs - riseStart) / RISE_DURATION_MS)
        : 1;

    const lift = hoverLifts.get(tower.block.height) ?? 0;
    const isHovered = hoveredHeight === tower.block.height;
    const isSelected = selectedHeight === tower.block.height;

    const region = drawTower(
      ctx,
      cam,
      tower,
      pal,
      nowMs,
      isHovered,
      isSelected,
      lift,
      riseProgress,
    );
    hitRegions.push(region);
  }

  // 5. Settlement Gate back pylon (behind passing trucks)
  drawSettlementGateBackPylon(ctx, cam, pal);

  // 6. Mempool Cargo Trucks (sorted back-to-front by lane then x)
  const sortedTrucks = [...trucks].sort((a, b) => {
    const da = a.x + ROAD_WORLD.yCenter + truckLaneOffset(a);
    const db = b.x + ROAD_WORLD.yCenter + truckLaneOffset(b);
    return da - db;
  });
  for (const truck of sortedTrucks) {
    if (!truck.watched) drawTruck(ctx, cam, truck, pal, nowMs);
  }
  for (const truck of sortedTrucks) {
    if (truck.watched) drawTruck(ctx, cam, truck, pal, nowMs);
  }

  // 7. Settlement Gate scan curtain, front pylon, overhead gantry & Bitcoin crest
  drawSettlementGateFrontAndBridge(ctx, cam, pal, nowMs, gateFlash, mempoolProfile);

  // 8. Crisp in-world road callout pill placed cleanly along the foreground approach edge
  const roadLabelPt = projectIso(cam, 1.55, WORLD_BOUNDS.maxY + 0.22, -0.05);
  const labelText = "MEMPOOL APPROACH  →  SETTLEMENT GATE";
  ctx.save();
  ctx.font = `700 ${Math.max(10, Math.round(cam.tileW * 0.145))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const textW = ctx.measureText(labelText).width;
  const pillX = Math.max(14, roadLabelPt.x - textW * 0.55);
  const pillY = Math.min(height - 54, roadLabelPt.y);
  ctx.fillStyle = pal.isNight ? "rgba(11, 15, 20, 0.78)" : "rgba(242, 247, 251, 0.88)";
  ctx.strokeStyle = pal.isNight ? "rgba(0, 201, 167, 0.28)" : "rgba(28, 44, 60, 0.24)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(pillX - 9, pillY - 10, textW + 18, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.isNight ? "#B8D6DE" : "#1D2F40";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(labelText, pillX, pillY + 0.5);
  ctx.restore();

  // Return hit regions front-to-back so pointer hit-testing picks foreground towers first.
  return hitRegions.sort((a, b) => b.depth - a.depth);
}
