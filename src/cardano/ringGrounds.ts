import type { IsoCamera } from "../city/projection";
import { cardanoMarkSize } from "./logo";
import { cardanoLogoSpotlight } from "./logoSpotlight";
import { LANE_RADIUS, PLAZA_RADIUS, RING_SLOTS, SLOT_ARC } from "./ringMapping";

const TAU = Math.PI * 2;
const TEAL = "#00C9A7";
const ICE = "#B0F4E5";
type Point = [number, number];

// A local drawing unit is 1/140 of a world unit. Project the ground first;
// upright objects (trees, pedestrians, the logo) keep their natural proportions.
const UNIT = 140;
const LANE = LANE_RADIUS * UNIT;
const PLAZA = PLAZA_RADIUS * UNIT;
const ROAD = 436;

const LOGO_INK = "#0D0D0D";
const UNIT_SCALE = (cam: IsoCamera) => Math.SQRT2 * cam.tileW / UNIT;

export function drawCardanoCityLight(
  ctx: CanvasRenderingContext2D, cam: IsoCamera, seconds: number, reducedMotion: boolean,
) {
  const pose = cardanoLogoSpotlight(seconds, reducedMotion);
  const scale = UNIT_SCALE(cam);
  const x = cam.originX + pose.x * scale;
  const y = cam.originY + pose.y * scale;
  const reach = Math.max(cam.width, cam.height) * 0.42;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const wash = ctx.createRadialGradient(x, y, 8, x + pose.aim * reach * 0.34, y + reach * 0.28, reach);
  wash.addColorStop(0, "rgba(255, 255, 255, 0.14)");
  wash.addColorStop(0.35, "rgba(255, 255, 255, 0.05)");
  wash.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, cam.width, cam.height);
  ctx.restore();
}

export function drawGrounds(
  ctx: CanvasRenderingContext2D, cam: IsoCamera, night: boolean, rotation: number,
  seconds: number, logo: CanvasImageSource | null, slabRadius: number, reducedMotion = false,
) {
  const depth = cam.tileH / cam.tileW;
  const scale = Math.SQRT2 * cam.tileW / UNIT;
  const asphalt = night ? "#101E27" : "#536974";
  const curb = night ? "#50656E" : "#D4DBCE";
  const paving = night ? "#2C424C" : "#B2C1BA";
  const metal = night ? "#39505D" : "#C3D0C8";
  const dark = night ? "#081318" : "#293F49";
  const light = night ? TEAL : "#007F72";
  ctx.save();
  ctx.translate(cam.originX, cam.originY);
  ctx.scale(scale, scale);

  function point(r: number, a: number): Point {
    return [r * Math.cos(a), r * Math.sin(a) * depth];
  }
  function line(points: Point[], color: string, width = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function poly(points: Point[], fill: string) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function oval(x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, edge?: string, width = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function glow(x: number, y: number, r: number, color: string) {
    if (!night) return;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color + "69");
    gradient.addColorStop(1, color + "00");
    oval(x, y, r, r, gradient);
  }
  function lamp([x, y]: Point) {
    oval(x, y, 11, 5, night ? "#ADEDD619" : "#20304030");
    line([[x, y], [x, y - 13]], dark, 3);
    line([[x - 0.6, y], [x - 0.6, y - 13]], curb);
    glow(x, y - 13, 18, ICE);
    oval(x, y - 13, 2.5, 1.8, ICE);
  }
  function cypress([x, y]: Point, size: number) {
    oval(x + 3, y, size, size * 0.4, "#04192062");
    line([[x, y], [x, y - size]], dark, 2);
    const top: Point = [x, y - size * 3.5];
    const foot: Point = [x, y - size * 0.28];
    poly([top, [x - size, y - size], foot], night ? "#347061" : "#50896D");
    poly([top, [x + size, y - size], foot], night ? "#103C38" : "#21554D");
    line([[x - size, y - size], top], night ? "#54927D" : "#A7C28D");
  }

  // The static approaches meet the rotating deck at its outer edge. Mask the
  // deck and the skyline so wide screens can show more of the outer district.
  ctx.save();
  const edge = slabRadius * UNIT;
  const horizon = (cam.height * 0.33 - cam.originY) / scale;
  const extent = cam.width / scale / 2;
  ctx.beginPath();
  ctx.rect(-extent, horizon, extent * 2, cam.height / scale);
  ctx.moveTo(edge + 2, 0);
  ctx.ellipse(0, 0, edge + 2, edge * depth + 4, 0, 0, TAU);
  ctx.clip("evenodd");
  ctx.globalAlpha = 0.65;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    for (const dir of [-1, 1]) {
      const route: Point[] = [[310, dir * 280 * depth], [600, dir * 280 * depth],
        [755, dir * 125 * depth], [Math.max(755, extent + 20), dir * 125 * depth]];
      line(route, dark, 24);
      line(route, curb, 20);
      line(route, asphalt, 18);
      ctx.setLineDash([9, 12]);
      line(route, curb, 1.5);
      ctx.setLineDash([]);
      const path: Point[] = [[260, dir * 70 * depth], [590, dir * 400 * depth], [Math.max(590, extent), dir * 400 * depth]];
      line(path, paving, 12);
      line(path, light, 1);
      for (let x = 480; x < extent + 80; x += 110) {
        const y = dir * Math.max(125, Math.min(280, 880 - x)) * depth;
        lamp([x, y - 13]);
        for (let i = 0; i < 4; i++) {
          cypress([x + i * 18, y + dir * 39], 7 + 3 * Math.cos(x + i * 2));
        }
      }
    }
    ctx.restore();
  }
  ctx.restore();

  // Continuous perimeter boulevard, then promenades between the ten lots.
  for (const [radius, fill] of [
    [ROAD + 16, asphalt], [ROAD - 16, night ? "#1B2B34" : "#96ABA7"],
    [LANE + 18, asphalt], [LANE - 18, paving],
  ] as const) oval(0, 0, radius, radius * depth, fill, curb, 1.4);
  ctx.setLineDash([8, 10]);
  oval(0, 0, ROAD, ROAD * depth, "transparent", "#DAEAF08A", 1.4);
  ctx.setLineDash([]);
  oval(0, 0, LANE, LANE * depth, "transparent", light, 1.5);
  const walks: number[] = [];
  for (let i = 0; i < RING_SLOTS; i++) {
    const a = rotation - Math.PI / 2 + (i + 0.5) * SLOT_ARC;
    walks.push(a);
    const path = [point(PLAZA - 12, a), point(ROAD - 16, a)];
    line(path, dark, 30);
    line(path, curb, 27);
    line(path, paving, 24);
    line(path, dark, 6);
    line(path, light, 1.6);
    for (const dir of [-1, 1]) {
      const bank = [point(265, a + dir * 0.07), point(274, a + dir * 0.15),
        point(409, a + dir * 0.108), point(414, a + dir * 0.05)];
      poly(bank, night ? "#112D2B" : "#628D71");
      line([...bank, bank[0]], curb, 1.3);
      for (let j = 0; j < 6; j++) {
        cypress(point(284 + 23 * j, a + dir * (0.095 + Math.sin(i * 3 + j) * 0.016)), 7 + (i + j * 4) % 7);
      }
      lamp(point(265, a + dir * 0.058));
      lamp(point(414, a + dir * 0.04));
    }
    line([point(PLAZA - 10, a + SLOT_ARC / 2), point(LANE - 20, a + SLOT_ARC / 2)], curb, 2);
  }

  // Small vehicles follow the tangent in the same projected plane as the road.
  for (const dir of [-1, 1]) {
    const a = dir * seconds * 0.17 + (dir === 1 ? 0.8 : 4.3);
    const [x, y] = point(ROAD + dir * 8, a);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, depth);
    ctx.rotate(a + dir * Math.PI / 2);
    ctx.fillStyle = dark;
    ctx.fillRect(-12, -5, 24, 12);
    ctx.fillStyle = dir > 0 ? "#91B6B7" : "#599293";
    ctx.fillRect(-11, -6, 22, 10);
    ctx.fillStyle = "#152731";
    ctx.fillRect(-7, -5, 14, 8);
    ctx.fillStyle = "#C4D8D6";
    ctx.fillRect(-5, -5, 9, 8);
    for (const side of [-1, 1]) {
      oval(10, -1 + side * 3, 1.6, 1.5, "#FFFECD");
      oval(-10, -1 + side * 3, 1.2, 1.5, "#E07A3A");
    }
    if (night) poly([[11, -5], [36, -12], [36, 10], [11, 3]], "#E6FFE518");
    ctx.restore();
  }

  for (const [i, a] of walks.entries()) {
    const phase = seconds * 0.2 + i * 4;
    const [x, y] = point(302 + 98 * Math.sin(phase), a + 0.024);
    const stride = 2.8 * Math.sin(seconds * 7 + i) * Math.cos(a);
    oval(x, y, 4, 1.7, "#07101588");
    line([[x - stride, y], [x, y - 6], [x + stride, y]], dark, 2.5);
    line([[x, y - 5], [x, y - 12]], i % 3 ? ICE : "#A5CC53", 5);
    oval(x, y - 14, 2.4, 2.5, "#DEC4A2");
  }

  // Stepped central sanctuary: the white mark faces the viewer, never the ground.
  oval(0, 0, PLAZA, PLAZA * depth, asphalt, curb, 2);
  for (let i = 0; i < 100; i++) {
    const a = i * TAU / 100;
    line([point(PLAZA - 3, a), point(PLAZA - (i % 5 ? 9 : 15), a)], curb, 1.7);
  }
  const arc = seconds * 0.08;
  ctx.beginPath();
  ctx.ellipse(0, 0, 162, 162 * depth, 0, arc, arc + TAU * 0.86);
  ctx.strokeStyle = light;
  ctx.lineWidth = 3;
  ctx.stroke();
  oval(...point(162, arc + TAU * 0.86), 4, 4, "#76B900");
  for (let i = 0; i < 4; i++) {
    const w = 145 - i * 12;
    oval(0, -i * 5, w, w * depth * 0.75, i % 2 ? metal : dark, i === 2 ? light : curb, 1.8);
  }
  for (const dir of [-1, 1]) {
    const x = dir * 82;
    const peak: Point = [x, -121];
    poly([[x - 18, 0], [x - 10, -103], peak, [x, 7]], metal);
    poly([[x, 7], peak, [x + 10, -103], [x + 18, 0]], dark);
    line([[x, -3], [x, -103]], light, 2.4);
    line([[x - 18, 0], [x - 10, -103], peak], curb, 1.6);
    for (let i = 0; i < 5; i++) {
      line([[x + 3, -19 - i * 13], [x + 11, -23 - i * 13]], curb, 2);
    }
    glow(x, -104, 20, TEAL);
    lamp([x, 29]);
  }
  for (let i = 0; i < 9; i++) {
    const y = 13 + i * 5;
    const w = 26 + 1.9 * i;
    line([[-w, y], [w, y]], dark, 5);
    line([[-w, y], [w, y]], curb, 2);
  }
  paintCardanoSanctuaryLogo(ctx, seconds, logo, reducedMotion);
  ctx.restore();
}

export function drawCardanoSanctuaryLogo(
  ctx: CanvasRenderingContext2D, cam: IsoCamera, seconds: number,
  logo: CanvasImageSource | null, reducedMotion: boolean,
) {
  const scale = UNIT_SCALE(cam);
  ctx.save();
  ctx.translate(cam.originX, cam.originY);
  ctx.scale(scale, scale);
  paintCardanoSanctuaryLogo(ctx, seconds, logo, reducedMotion);
  ctx.restore();
}

function paintCardanoSanctuaryLogo(
  ctx: CanvasRenderingContext2D, seconds: number,
  logo: CanvasImageSource | null, reducedMotion: boolean,
) {
  const pose = cardanoLogoSpotlight(seconds, reducedMotion);
  drawLogoSpotlightBeam(ctx, pose.x, pose.y, pose.aim);
  const halo = ctx.createRadialGradient(pose.x, pose.y, 62, pose.x, pose.y, 150);
  halo.addColorStop(0, "rgba(255, 255, 255, 0.38)");
  halo.addColorStop(0.42, "rgba(255, 255, 255, 0.12)");
  halo.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.beginPath();
  ctx.ellipse(pose.x, pose.y, 150, 150, 0, 0, TAU);
  ctx.fillStyle = halo;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(pose.x + 3, pose.y + 8, 58, 18, 0, 0, TAU);
  ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(pose.x, pose.y, 64, 64, 0, 0, TAU);
  ctx.fillStyle = LOGO_INK;
  ctx.fill();
  ctx.save();
  ctx.shadowColor = "rgba(255, 255, 255, 0.85)";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(pose.x, pose.y, 58, 58, 0, 0, TAU);
  ctx.fillStyle = LOGO_INK;
  ctx.fill();
  if (logo) {
    const size = cardanoMarkSize(logo);
    if (size.width && size.height) {
      const h = 84 * size.height / size.width;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(pose.x, pose.y, 58, 58, 0, 0, TAU);
      ctx.clip();
      ctx.fillStyle = LOGO_INK;
      ctx.fillRect(pose.x - 64, pose.y - 64, 128, 128);
      ctx.shadowColor = "rgba(255, 255, 255, 0.95)";
      ctx.shadowBlur = 14;
      ctx.drawImage(logo, pose.x - 42, pose.y - h / 2, 84, h);
      ctx.restore();
      ctx.drawImage(logo, pose.x - 42, pose.y - h / 2, 84, h);
    }
  }
}

function drawLogoSpotlightBeam(
  ctx: CanvasRenderingContext2D, x: number, y: number, aim: number,
) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const tipX = x + aim * 92;
  const beam = ctx.createLinearGradient(x, y, tipX, 120);
  beam.addColorStop(0, "rgba(255, 255, 255, 0.28)");
  beam.addColorStop(0.4, "rgba(255, 255, 255, 0.1)");
  beam.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 26);
  ctx.lineTo(tipX - 150, 128);
  ctx.lineTo(tipX + 150, 128);
  ctx.closePath();
  ctx.fillStyle = beam;
  ctx.fill();
  const pool = ctx.createRadialGradient(tipX, 78, 8, tipX, 78, 150);
  pool.addColorStop(0, "rgba(255, 255, 255, 0.12)");
  pool.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.beginPath();
  ctx.ellipse(tipX, 78, 150, 54, 0, 0, TAU);
  ctx.fillStyle = pool;
  ctx.fill();
  ctx.restore();
}
