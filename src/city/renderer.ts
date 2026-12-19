import type { ThemeMode } from "../data/types";
import { DISTRICT_COLS, DISTRICT_ROWS, PLOT_PITCH } from "./mapping";
import { settlementCamera } from "./settlementCamera";
import {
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
  slabTop: "#15232D",
  slabEdgeLeft: "#0D171E",
  slabEdgeRight: "#0D0D0D",
  gridLine: "#7F949E",
  plotBase: "#2C414A",
  plotBorder: "#516B75",
  roadSurface: "#101A22",
  roadCurb: "#486169",
  roadMarking: "#A2BDC4",
  towerRoof: "#334954",
  towerLeft: "#1D313C",
  towerRight: "#0D1921",
  towerEdge: "#72909D99",
  towerWindowOff: "rgba(7, 11, 15, 0.65)",
  shadowColor: "rgba(0, 0, 0, 0.52)",
  gateSteel: "#314654",
  gateSteelLight: "#617E89",
  truckBodyLeft: "#364B58",
  truckBodyRight: "#151C23",
  truckRoof: "#657F8D",
  truckCab: "#9CB0B8",
  labelText: "#E6EEF3",
  labelMuted: "rgba(195, 214, 224, 0.62)",
  isNight: true,
};

export const DAY_PALETTE: ScenePalette = {
  slabTop: "#65747E",
  slabEdgeLeft: "#465763",
  slabEdgeRight: "#293D4C",
  gridLine: "#E5DABF",
  plotBase: "#C6C6BA",
  plotBorder: "#EBE9D8",
  roadSurface: "#364450",
  roadCurb: "#A7B3AF",
  roadMarking: "#FAECD6",
  towerRoof: "#E9E4D6",
  towerLeft: "#A4B3B8",
  towerRight: "#657D8B",
  towerEdge: "#F8F2E2",
  towerWindowOff: "#39515E",
  shadowColor: "#15252F66",
  gateSteel: "#4C6472",
  gateSteelLight: "#B4C3C8",
  truckBodyLeft: "#EFD9C8",
  truckBodyRight: "#C4A090",
  truckRoof: "#FAEBDD",
  truckCab: "#7895A2",
  labelText: "#2A1820",
  labelMuted: "rgba(50, 26, 32, 0.72)",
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

function drawPlatformSlab(
  ctx: CanvasRenderingContext2D,
  cam: IsoCamera,
  pal: ScenePalette,
  nowMs: number,
): void {
  const slabThick = 0.42;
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

  // The exposed asphalt between plots is a grid of local access streets.
  ctx.save();
  ctx.setLineDash([cam.tileW * 0.11, cam.tileW * 0.13]);
  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = Math.max(0.65, cam.tileW * 0.014);
  ctx.beginPath();
  for (let col = 0; col <= DISTRICT_COLS; col++) {
    const gx = (col - 0.5) * PLOT_PITCH;
    const a = projectIso(cam, gx, y0);
    const b = projectIso(cam, gx, ROAD_WORLD.yCenter - ROAD_WORLD.halfWidth);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    const gy = (row - 0.5) * PLOT_PITCH;
    const a = projectIso(cam, x0, gy);
    const b = projectIso(cam, x1, gy);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  ctx.restore();

  // Plot foundations for the 5×3 district grid so every tower sits on an architectural plinth.
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      const gx = col * PLOT_PITCH;
      const gy = row * PLOT_PITCH;
      drawIsoPrism(ctx, cam, gx, gy, 0.48, 0.48, 0, 0.06,
        pal.plotBase, pal.roadCurb, pal.slabEdgeRight, pal.plotBorder);
    }
  }

  // Recessed guide lights in the foundation, clear of the traffic lanes.
  ctx.fillStyle = pal.isNight ? "#8DDCCF" : "#E4EBDA";
  for (let i = 0; i < 16; i++) {
    const t = (i + 0.5) / 16;
    for (const lamp of [
      projectIso(cam, x0 + t * (x1 - x0), y1, -slabThick / 2),
      projectIso(cam, x1, y0 + t * (y1 - y0), -slabThick / 2),
    ]) {
      ctx.fillRect(lamp.x - 1.5, lamp.y - 0.8, 3, 1.6);
    }
  }

  // Pocket gardens and path lights on the strip beside the service street.
  const gardenX = x1 - 0.20;
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    const y = row * PLOT_PITCH;
    drawIsoPrism(ctx, cam, gardenX, y, 0.145, 0.48, 0, 0.09,
      pal.isNight ? "#163531" : "#61866E", pal.towerLeft, pal.towerRight, pal.towerEdge);
    for (let i = -1; i <= 1; i++) {
      const tree = projectIso(cam, gardenX, y + i * 0.28, 0.15);
      const r = cam.tileW * (i === 0 ? 0.135 : 0.107);
      ctx.fillStyle = pal.towerRight;
      ctx.fillRect(tree.x - 1, tree.y - r, 2, r);
      ctx.beginPath();
      ctx.ellipse(tree.x, tree.y - r * 1.52, r, r * 1.25, 0, 0, 2 * Math.PI);
      ctx.fillStyle = pal.isNight ? "#165046" : "#2D6958";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tree.x - r * 0.25, tree.y - r * 2, r * 0.69, 0, 2 * Math.PI);
      ctx.fillStyle = pal.isNight ? "#367568" : "#659C77";
      ctx.fill();
    }
    const light = projectIso(cam, gardenX, y + 0.46, 0.11);
    ctx.fillStyle = "#C6FFEF";
    ctx.fillRect(light.x - 1.4, light.y - 1.4, 2.8, 2.8);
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

  // Stationary paint keeps the speed of the trucks legible.
  ctx.save();
  ctx.strokeStyle = pal.roadMarking;
  ctx.lineWidth = Math.max(0.8, cam.tileW * 0.018);
  for (const y of [yTop + 0.05, yBot - 0.05, ROAD_WORLD.yCenter]) {
    const a = projectIso(cam, xStart, y, 0.02);
    const b = projectIso(cam, xEnd, y, 0.02);
    if (y === ROAD_WORLD.yCenter) ctx.setLineDash([cam.tileW * 0.14, cam.tileW * 0.12]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
  // An inset nameplate follows the angle of the approach instead of masking it.
  if (cam.tileW > 40) {
    const label = projectIso(cam, 2.2, WORLD_BOUNDS.maxY, -0.21);
    ctx.save();
    ctx.transform(1, cam.tileH / cam.tileW, 0, 1, label.x, label.y);
    ctx.font = `600 ${Math.max(9, cam.tileW * 0.153)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = "MEMPOOL APPROACH   →   SETTLEMENT GATE";
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = pal.slabEdgeLeft;
    ctx.fillRect(-w / 2, -cam.tileW * 0.105, w, cam.tileW * 0.21);
    ctx.fillStyle = "#C4E5EB";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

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

  // Windscreen, tyres and running lights distinguish the cab from its container.
  const screen = (side: number, z: number) => projectIso(cam, cabEnd, gy + side * halfWid * 0.74, z);
  drawPolygon(ctx, [screen(-1, 0.17), screen(1, 0.17), screen(1, 0.1), screen(-1, 0.1)], "#132630");
  for (const x of [cargoStart + 0.055, cabCx]) {
    const wheel = projectIso(cam, x, gy + halfWid, 0.04);
    ctx.fillStyle = "#070F14";
    ctx.beginPath();
    ctx.arc(wheel.x, wheel.y, cam.tileW * 0.034, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const side of [-1, 1]) {
    const light = screen(side, 0.08);
    ctx.fillStyle = "#EEFFFC";
    ctx.fillRect(light.x - 1, light.y - 0.6, 2, 1.2);
  }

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

// Unmodified https://github.com/bitcoin-dot-org/Bitcoin.org/blob/0b95b598d37fe7daf9f33dc06765e6c66d1ff482/img/icons/logo_rss.png
let bitcoinLogo: HTMLImageElement | undefined;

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
  const stripA = projectIso(cam, gx + 0.16, yBack + 0.12, 1.07);
  const stripB = projectIso(cam, gx + 0.16, yFront - 0.12, 1.07);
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

  if (!bitcoinLogo) {
    bitcoinLogo = new Image();
    bitcoinLogo.src = `${import.meta.env.BASE_URL}bitcoin.png`;
  }
  if (bitcoinLogo.complete && bitcoinLogo.naturalWidth) {
    const mount = projectIso(cam, gx, bridgeCy, 1.22);
    const r = Math.max(10, cam.tileW * 0.235);
    const y = mount.y - r;
    ctx.shadowColor = "#031015";
    ctx.shadowBlur = 4;
    ctx.fillStyle = pal.slabEdgeLeft;
    ctx.strokeStyle = pal.gateSteelLight;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mount.x, y, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.drawImage(bitcoinLogo, mount.x - r, y - r, 2 * r, 2 * r);
  }
  ctx.restore();
}

// Each lot has its own architectural envelope. Height, number of setbacks,
// occupancy, accent and roof equipment still come from the confirmed block.
const LOT_FORMS = [
  ["deco", "terrace", "glass", "drum", "loft"],
  ["loft", "glass", "deco", "terrace", "glass"],
  ["drum", "terrace", "loft", "glass", "deco"],
] as const;
type Form = (typeof LOT_FORMS)[number][number];
interface Tier {
  z0: number;
  z1: number;
  sx: number;
  sy: number;
}

function tierGeometry(form: Form, tower: TowerBlueprint, base: number, height: number): Tier[] {
  const half = tower.footprint * 0.43;
  const split = form === "deco" ? 0.37 : form === "loft" ? 0.78 : 0.57;
  const levels = tower.setbackTiers === 1 ? [1] : tower.setbackTiers === 2 ? [split, 1] : [split, (split + 1) / 2, 1];
  return levels.map((level, i) => {
    const setback = i * (form === "deco" ? 0.3 : form === "glass" ? 0.09 : 0.21);
    return {
      z0: base + (levels[i - 1] ?? 0) * height,
      z1: base + level * height,
      sx: half * (form === "terrace" ? 1 - setback * 0.35 : 1 - setback),
      sy: half * (form === "glass" ? 0.73 - setback : 1 - setback),
    };
  });
}

function drawFacade(
  ctx: CanvasRenderingContext2D, cam: IsoCamera, pal: ScenePalette,
  tower: TowerBlueprint, tier: Tier, form: Form, rise: number, accent: string,
): void {
  const { gx, gy, seed, windowDensity } = tower;
  const { sx, sy, z0, z1 } = tier;
  const height = (z1 - z0) * cam.zScale;
  if (height < 3) return;
  const levels = Math.max(1, Math.round((z1 - z0) / (form === "terrace" ? 0.48 : 0.33)));
  const floorH = height / levels;
  const columns = form === "glass" ? 3 : form === "deco" ? 6 : 5;
  for (const side of [-1, 1]) {
    // Shear local facade coordinates along the two projected roof edges.
    const origin = projectIso(cam, gx + (side < 0 ? -sx : sx), gy + sy, z1);
    const width = (side < 0 ? sx : sy) * 2 * cam.tileW;
    const bay = (width * 0.86) / columns;
    ctx.save();
    ctx.transform(1, -side * cam.tileH / cam.tileW, 0, 1, origin.x, origin.y);
    ctx.fillStyle = pal.towerWindowOff;
    ctx.fillRect(width * 0.06, 1, width * 0.88, height - 2);
    for (let i = 0; i < levels; i++) {
      const y = height - (i + 1) * floorH;
      for (let j = 0; j < columns; j++) {
        const n = ((seed ^ (side * 374761393) ^ (i * 668265263) ^ (j * 2654435761)) >>> 0) % 1000;
        if (n >= windowDensity * 1000 || (i + 0.5) / levels > rise) continue;
        const lit = pal.isNight ? (n % 5 === 0 ? "#BDE4DF" : accent) : "#C8EAEC";
        ctx.fillStyle = lit + (side < 0 ? "94" : "64");
        const fill = form === "loft" ? 0.55 : 0.82;
        ctx.fillRect(width * 0.07 + bay * j, y + floorH * 0.26, bay * fill, floorH * 0.46);
      }
      if (form === "terrace" || form === "loft") {
        ctx.fillStyle = pal.towerRoof;
        ctx.fillRect(-0.7, y, width + 1.4, floorH * 0.2);
        ctx.fillStyle = pal.towerEdge;
        ctx.fillRect(-0.7, y, width + 1.4, 0.7);
      }
    }
    if (form === "deco" || form === "glass") {
      for (let j = 0; j <= columns; j++) {
        const x = width * 0.07 + bay * j - 0.85;
        ctx.fillStyle = pal.towerRoof;
        ctx.fillRect(x, 0, 1.7, height);
        ctx.fillStyle = pal.towerEdge;
        ctx.fillRect(x, 0, 0.7, height);
      }
    }
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0.09 * cam.zScale, width, Math.max(1.1, cam.tileW * 0.024));
    ctx.restore();
  }
}

/** Curved glass facades with illuminated floors, metal mullions and a recessed crown. */
function drawDrum(
  ctx: CanvasRenderingContext2D, cam: IsoCamera, pal: ScenePalette,
  tower: TowerBlueprint, tier: Tier, rise: number, accent: string, edge: string,
): void {
  const top = projectIso(cam, tower.gx, tower.gy, tier.z1);
  const rx = tier.sx * cam.tileW * Math.SQRT2;
  const ry = tier.sy * cam.tileH * Math.SQRT2;
  const h = (tier.z1 - tier.z0) * cam.zScale;
  const glass = ctx.createLinearGradient(top.x - rx, 0, top.x + rx, 0);
  glass.addColorStop(0, pal.towerRight);
  glass.addColorStop(0.28, pal.towerRoof);
  glass.addColorStop(0.7, pal.towerLeft);
  glass.addColorStop(1, pal.towerRight);
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(top.x, top.y + h, rx, ry, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillRect(top.x - rx, top.y, 2 * rx, h);
  const floors = Math.max(1, Math.round((tier.z1 - tier.z0) / 0.35));
  ctx.lineWidth = h / floors * 0.52;
  for (let i = 0; i < floors; i++) {
    const y = top.y + h - (i + 0.5) * h / floors;
    ctx.beginPath();
    ctx.ellipse(top.x, y, rx, ry, 0, 0, Math.PI);
    ctx.strokeStyle = pal.towerWindowOff;
    ctx.stroke();
    if ((i + 0.5) / floors > rise) continue;
    ctx.beginPath();
    const offset = ((tower.seed + i * 73) % 100) / 100;
    const start = offset * (1 - tower.windowDensity) * Math.PI;
    ctx.ellipse(top.x, y, rx, ry, 0, start, start + tower.windowDensity * Math.PI);
    ctx.strokeStyle = accent + "89";
    ctx.stroke();
  }
  ctx.fillStyle = pal.towerLeft;
  for (let n = 1; n < 14; n++) {
    const a = Math.PI * n / 14;
    ctx.fillRect(top.x + rx * Math.cos(a), top.y + ry * Math.sin(a), 1.4, h);
  }
  ctx.lineWidth = 1;
  for (const scale of [1, 0.82]) {
    ctx.beginPath();
    ctx.ellipse(top.x, top.y, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = scale === 1 ? pal.towerRoof : pal.towerLeft;
    ctx.fill();
    ctx.strokeStyle = scale === 1 ? edge : accent;
    ctx.stroke();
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
  const form = LOT_FORMS[tower.row][tower.col];
  const tiers = tierGeometry(form, tower, liftZ + 0.06, fullHeight);
  const { sx: hx, sy: hy } = tiers[0];

  // Ground shadow (expands subtly as building lifts on hover)
  const shadowGrow = 0.02 + hoverLift * 0.09;
  const shadowOffset = 0.09 + hoverLift * 0.08;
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

  const edge = isHovered || isSelected ? accent : pal.towerEdge;
  // Two illuminated plinth steps carry the fee/density colour down to the street.
  const step = Math.min(0.08, fullHeight * 0.1);
  const base = tiers[0].z0;
  drawIsoPrism(ctx, cam, tower.gx, tower.gy, hx + 0.073, hy + 0.073, base, base + step,
    pal.towerLeft, pal.towerRight, pal.towerRight, accent + "99");
  drawIsoPrism(ctx, cam, tower.gx, tower.gy, hx + 0.04, hy + 0.04, base + step, base + step * 2,
    pal.towerRoof, pal.towerLeft, pal.towerRight, edge);
  tiers[0].z0 += step * 2;
  for (const t of tiers) {
    if (form === "drum") {
      drawDrum(ctx, cam, pal, tower, t, riseProgress, accent, edge);
      continue;
    }
    drawIsoPrism(ctx, cam, tower.gx, tower.gy, t.sx, t.sy, t.z0, t.z1,
      pal.towerRoof, pal.towerLeft, pal.towerRight, edge);
    drawFacade(ctx, cam, pal, tower, t, form, riseProgress, accent);
    // Metal parapet and a darker mechanical well on the roof.
    drawIsoPrism(ctx, cam, tower.gx, tower.gy, t.sx * 1.03, t.sy * 1.03, t.z1 - 0.06, t.z1,
      pal.towerRoof, pal.towerLeft, pal.towerRight, edge);
    drawIsoPrism(ctx, cam, tower.gx, tower.gy, t.sx * 0.82, t.sy * 0.82, t.z1, t.z1 + 0.005,
      pal.towerLeft, pal.towerRight, pal.towerRight);
  }

  // Rooftop industrial detail on top tier
  const topTier = tiers[tiers.length - 1];
  const roofZ = topTier.z1;

  if (riseProgress > 0.78) {
    const detailAlpha = Math.min(1, (riseProgress - 0.78) / 0.22);
    ctx.save();
    ctx.globalAlpha = detailAlpha;

    if (tower.roofFeature === "beacon") {
      // A stepped, illuminated Art Deco crown singles out the latest block.
      for (let i = 0; i < 3; i++) {
        const r = topTier.sx * (0.72 - i * 0.19);
        const z = roofZ + i * 0.18;
        drawIsoPrism(ctx, cam, tower.gx, tower.gy, r, r, z, z + 0.18,
          pal.gateSteelLight, pal.towerLeft, pal.towerRight, accent);
      }
      const mastBase = projectIso(cam, tower.gx, tower.gy, roofZ + 0.54);
      const mastTip = projectIso(cam, tower.gx, tower.gy, roofZ + 1.24);
      ctx.strokeStyle = "#F7931A";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mastBase.x, mastBase.y);
      ctx.lineTo(mastTip.x, mastTip.y);
      ctx.stroke();

      const pulseR = Math.max(1.8, cam.tileW * (0.046 + 0.014 * Math.sin(nowMs * 0.0055)));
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
      for (const side of [-1, 1]) {
        const x = tower.gx + side * topTier.sx * 0.35;
        const y = tower.gy - side * topTier.sy * 0.22;
        const z = roofZ + (side < 0 && form === "deco" ? 0.53 : 0.17);
        const r = Math.min(topTier.sx, topTier.sy) * 0.29;
        drawIsoPrism(ctx, cam, x, y, r, r, roofZ, z, pal.gateSteelLight,
          pal.towerLeft, pal.towerRight, pal.towerEdge);
        const fan = projectIso(cam, x, y, z);
        ctx.beginPath();
        ctx.ellipse(fan.x, fan.y, cam.tileW * r, cam.tileH * r, 0, 0, 2 * Math.PI);
        ctx.fillStyle = pal.towerRight;
        ctx.fill();
        ctx.strokeStyle = pal.towerEdge;
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    } else if (tower.roofFeature === "helipad") {
      const center = projectIso(cam, tower.gx, tower.gy, roofZ + 0.02);
      const r = Math.min(topTier.sx, topTier.sy) * cam.tileW;
      ctx.translate(center.x, center.y);
      ctx.scale(1, cam.tileH / cam.tileW);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, 2 * Math.PI);
      ctx.fillStyle = pal.towerRight;
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, 2 * Math.PI);
      ctx.setLineDash([r * 0.2, r * 0.16]);
      ctx.strokeStyle = pal.towerEdge;
      ctx.stroke();
      if (form === "drum") {
        ctx.fillStyle = pal.isNight ? "#ACCDD8" : "#F6F7F5";
        ctx.font = `bold ${r}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("H", 0, 0);
      }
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

  // Trace the actual stepped silhouette. A full-width hit box at roof height
  // would steal clicks from the narrower buildings in the row behind it.
  const factor = form === "drum" ? Math.SQRT1_2 : 1;
  const edgePoint = (t: Tier, sign: number, z: number) =>
    projectIso(cam, tower.gx + sign * t.sx * factor, tower.gy - sign * t.sy * factor, z);
  const right = tiers.slice().reverse().flatMap(t => [edgePoint(t, 1, t.z1), edgePoint(t, 1, t.z0)]);
  const left = tiers.flatMap(t => [edgePoint(t, -1, t.z0), edgePoint(t, -1, t.z1)]);
  const bTop = projectIso(cam, tower.gx - topTier.sx * factor, tower.gy - topTier.sy * factor, roofZ);
  const fBot = projectIso(cam, tower.gx + tiers[0].sx, tower.gy + tiers[0].sy, 0);
  const anchor = projectIso(cam, tower.gx, tower.gy, liftZ + fullHeight + 0.35);

  return {
    height: tower.block.height,
    block: tower.block,
    polygon: [bTop, ...right, fBot, ...left],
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
  const cam = settlementCamera(width, height);

  // 1. Scenery (sky, skyline, water) is an SVG layer behind this transparent canvas.
  ctx.clearRect(0, 0, width, height);

  // 2. Isometric platform slab, street grid, district plinths & settlement conduit
  drawPlatformSlab(ctx, cam, pal, nowMs);

  // 3. Foreground dual-lane Settlement Road
  drawSettlementRoad(ctx, cam, pal);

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

  // Return hit regions front-to-back so pointer hit-testing picks foreground towers first.
  return hitRegions.sort((a, b) => b.depth - a.depth);
}
