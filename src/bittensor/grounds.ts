import { between, buildingScale, type Campus, copper, labs, type Lab, type Point, performanceOf, teal } from "./campus";
import { dark, footprint, glass, Paint, roof, steel } from "../utils/paint";
import { drawHub, drawLab } from "./architecture";
import type { LabPose } from "./swap";

const center: Point = [0, 0];

function tree(p: Paint, x: number, y: number, size: number) {
  const h = size * 2.65;
  p.oval(x + size * 0.4, y, size * 1.4, size * 0.56, "#030B0F8C");
  p.rect(x - 0.85, y - h * 0.55, 1.7, h * 0.55, "#5B655B");
  const color = p.random() < 0.6 ? "#155148" : "#315343";
  if (p.random() < 0.42) {
    // Broad, faceted crowns between the conifers.
    const middle = y - h * 0.65;
    p.polygon([[x - size, middle], [x - size * 0.6, y - h], [x + size * 0.5, y - h],
      [x + size, middle], [x + size * 0.66, middle + size], [x - size * 0.52, middle + size]], color);
    p.polygon([[x - size, middle], [x - size * 0.6, y - h], [x + size * 0.5, y - h],
      [x, middle]], "#79CFA641");
    p.polygon([[x, middle], [x + size * 0.5, y - h], [x + size, middle],
      [x + size * 0.66, middle + size], [x - size * 0.52, middle + size]], "#0215207A");
    return;
  }
  for (let i = 0; i < 3; i++) {
    const w = size * (1 - i * 0.19);
    const base = y - h * (0.16 + i * 0.19);
    const top = base - w * 1.55;
    p.polygon([[x - w, base], [x, top], [x + w, base], [x, base + 0.34 * w]], color);
    p.polygon([[x, top], [x + w, base], [x, base + 0.34 * w]], "#05182096");
    p.line([[x - w, base], [x, base + 0.34 * w], [x + w, base]], "#000A0E99", 0.8);
    p.line([[x - w, base], [x, top]], "#5CAC9580", 0.75);
  }
}

function lamp(p: Paint, x: number, y: number) {
  p.glow(x, y, 23, "#91F5DD44", 0.5);
  p.rect(x - 1, y - 13, 2, 13, dark);
  p.rect(x, y - 13, 0.7, 13, "#7F949A");
  p.beacon(x, y - 13, "#A1F6E4", 1.45);
}

function outpost(p: Paint) {
  const size = 32 + p.random() * 38;
  const floors = 1 + Math.floor(p.random() * 4);
  p.block(size + 9, size * 0.52, 0, 6, steel, dark, "#334957", 0.04);
  for (let i = 0; i < floors; i++) {
    p.block(size, size * 0.47, -6 - i * 12, 11, steel, glass, "#4C616A", 0.04, "#458788");
  }
  const top = -6 - floors * 12;
  p.block(size * 0.53, size * 0.23, top, 5, roof, dark, "#4C616A", 0.06);
  p.line([[-13, top - 6], [1, top + 1], [14, top - 5]], dark, 4);
  if (p.random() > 0.52) {
    p.rect(0, top - 32, 1.4, 25, "#718D99");
    p.beacon(0, top - 32, copper, 1.7);
  }
}

function district(p: Paint, campus: Campus, w: number, h: number) {
  p.rect(-w, -h, w * 2, h * 2, "#0D1318");
  for (let i = -h - w / 2; i <= h + w / 2; i += 20) {
    for (const sign of [-1, 1]) {
      p.line([[-w, i + sign * w / 2], [w, i - sign * w / 2]], "#26353E66", 0.7);
    }
  }
  const rx = campus.positions[2][0] * 1.28, ry = campus.positions[4][1] * 1.28;
  for (let i = -11; i <= 11; i++) {
    for (let j = -7; j <= 7; j++) {
      const x = j * 208 + (i % 2) * 104, y = i * 65;
      if (Math.abs(x) > w + 100 || Math.abs(y) > h + 90) continue;
      if (Math.hypot(x / rx, y / ry) < 1.04) continue;
      const point: Point = [x, y];
      const end: Point = [x + 104, y + 65];
      p.line([point, end], "#223642", 7);
      p.line([point, end], "#375C64", 1);
      p.line([point, [x - 104, y + 65]], "#28434A", 1.25);
      p.line([[x - 104, y - 65], point, [x + 104, y - 65]], "#28434A", 1.25);
      p.oval(x, y, 8, 4, dark, "#49B4A3");
      p.beacon(x, y, "#49B4A3", 2);
      if (Math.hypot(x / (rx + 80), y / (ry + (y > 0 ? 85 : 26))) < 1.04) continue;
      if (p.random() > 0.22) p.at(x, y, () => outpost(p));
      else for (let k = -2; k <= 2; k++) tree(p, x + 18 * k, y + k * 7, 6 + p.random() * 7);
    }
  }
  p.rect(-w, -h, 2 * w, 2 * h, "#080E145C");
  p.glow(0, 0, rx * 1.35, "#283F4EAB", ry / rx);
}

function bridge(p: Paint, a: Point, b: Point) {
  const shift = (pt: Point, y: number): Point => [pt[0], pt[1] + y];
  p.line([shift(a, 9), shift(b, 9)], "#060C1199", 15);
  for (const t of [0.27, 0.5, 0.73]) {
    const [x, y] = between(a, b, t);
    p.rect(x - 3, y, 6, 14, "#172831");
    p.rect(x - 3, y, 2, 14, "#425A63");
  }
  p.line([a, b], "#526871", 13);
  p.line([a, b], "#1E323B", 11);
  p.line([a, b], "#56B5B886", 1.2);
  p.line([shift(a, -6), shift(b, -6)], "#6B949D", 1);
  for (let i = 2; i <= 8; i++) {
    const [x, y] = between(a, b, i / 10);
    p.rect(x, y - 6, 1, 5, "#58747E");
  }
  for (const t of [0.28, 0.72]) {
    const [x, y] = between(a, b, t);
    p.beacon(x, y - 6, "#9ADCCA", 1.3);
  }
}

function grounds(p: Paint, { positions, portrait }: Campus) {
  const rx = positions[2][0], ry = positions[4][1];
  // The outer service road recedes past the elevated validator links.
  const loop = positions.map((pt) => between(center, pt, 1.28));
  loop.push(loop[0]);
  p.line(loop, "#384D59", 24);
  p.line(loop, "#14212B", 22);
  p.ctx.setLineDash([8, 12]);
  p.line(loop, "#637783", 1);
  p.ctx.setLineDash([]);
  for (let i = 0; i < positions.length; i++) {
    const a = positions[i], b = positions[(i + 1) % positions.length];
    const offsite = between(center, a, 4);
    p.line([a, offsite], "#1C323D", 18);
    p.line([a, offsite], "#327B7A", 1.2);
    p.line([center, a], "#080F13", 37);
    p.line([center, a], "#526B72", 33);
    p.line([center, a], "#243941", 31);
    p.ctx.setLineDash([1, 15]);
    p.line([center, a], "#0D182173", 31);
    p.ctx.setLineDash([]);
    p.line([center, a], "#0E242D", 8);
    p.line([center, a], "#00C9A788", 1.7);

    for (let j = 0; j < 7; j++) {
      const along = 0.29 + j * 0.07;
      const [x, y] = between(a, b, along);
      tree(p, x * 1.16, y * 1.16, 6 + p.random() * 6);
      if (j % 3 === 0) lamp(p, x * 1.36, y * 1.36);
    }
    // Planted islands between the paths, with small nodes and path lighting.
    const island = [
      between(a, b, 0.26), between(a, b, 0.74),
      between(center, between(a, b, 0.63), 0.59),
      between(center, between(a, b, 0.37), 0.59),
    ].map(pt => between(center, pt, 0.86));
    p.polygon(island, "#142C2C", "#374E53", 1.3);
    p.line([island[0], island[1]], "#526D75", 2);
    const inner = [island[0], island[1]].map(pt => between(center, pt, 0.95));
    p.line(inner, "#395251", 3);
    for (let j = 0; j < 8; j++) {
      const [x, y] = between(inner[0], inner[1], (j + 0.5) / 8);
      p.oval(x, y, 2, 1, "#83B8A9");
    }
    const trees: Point[] = [];
    for (let j = 0; j < 17; j++) {
      const t = (j + p.random()) / 17;
      trees.push(between(between(island[0], island[1], t), between(island[3], island[2], t), 0.17 + 0.8 * p.random()));
    }
    for (const [x, y] of trees.sort((a, b) => a[1] - b[1])) tree(p, x, y, 4 + p.random() * 6);
    const normal = Math.hypot(...a);
    for (const t of [0.43, 0.67]) {
      for (const sign of [-1, 1]) {
        lamp(p, a[0] * t + sign * 19 * a[1] / normal, a[1] * t - sign * 19 * a[0] / normal);
      }
    }
    bridge(p, a, b);
  }
  // Concentric paths and fine etched calibration marks around the central plaza.
  const px = portrait ? 170 : rx * 0.41;
  const py = portrait ? 104 : ry * 0.43;
  p.oval(0, 0, px, py, "#14232BC4", "#52676D", 1);
  p.oval(0, 0, px - 7, py - 4, "transparent", "#28414C", 6);
  p.oval(0, 0, px - 14, py - 8, "#162932", teal + "9A", 1.5);
  p.oval(0, 0, px - 25, py - 14, "transparent", "#3B555F");
  p.oval(0, 0, px - 31, py - 18, "transparent", "#2E4752");
  for (const pt of positions) {
    const end = between(center, pt, 1 / Math.hypot(pt[0] / px, pt[1] / py));
    p.line([center, end], "#2C3E48", 16);
    p.line([center, end], "#119585", 1.6);
    p.beacon(...end, teal, 2);
  }
  for (const side of [-1, 1]) {
    lamp(p, side * 115, 55);
    lamp(p, side * 151, 32);
  }
  for (let i = 0; i < 120; i++) {
    const a = i * Math.PI / 60;
    const length = i % 5 === 0 ? 9 : 4;
    p.line([[px * Math.cos(a), py * Math.sin(a)],
      [(px + length) * Math.cos(a), (py + length / 2) * Math.sin(a)]], "#679395", 0.9);
  }
}

export function drawCampusLabs(
  ctx: CanvasRenderingContext2D,
  campus: Campus,
  campusLabs: readonly Lab[],
  poses?: readonly LabPose[],
) {
  const p = new Paint(ctx);
  const drawn = campus.positions
    .map((point, index) => ({ point, index, lab: campusLabs[index], pose: poses?.[index] }))
    .filter((row) => row.lab)
    .sort((a, b) => {
      const ay = a.point[1] * (a.pose?.along ?? 1);
      const by = b.point[1] * (b.pose?.along ?? 1);
      return ay - by;
    });
  for (const { point, lab, pose } of drawn) {
    const along = pose?.along ?? 1;
    const lift = pose?.lift ?? 0;
    const rise = pose?.rise ?? 1;
    const alpha = pose?.alpha ?? 1;
    if (alpha <= 0.02 || !lab) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(point[0] * along, point[1] * along - lift);
    drawLabConstruction(ctx, p, lab, rise);
    ctx.restore();
  }
}

/** Reveal the lab from the plot upward, with a work-front and scaffold while it builds. */
function drawLabConstruction(
  ctx: CanvasRenderingContext2D,
  p: Paint,
  lab: Lab,
  rise: number,
) {
  if (rise >= 0.995) {
    drawLab(p, lab);
    return;
  }
  const { color } = performanceOf(lab.score);
  const scale = buildingScale(lab.score);
  const height = 132 * scale;
  const built = Math.max(11 * scale, rise * height);

  p.at(0, 0, () => {
    p.polygon(footprint(99, 48, 4), "#040A0F96");
    p.block(93, 44, 2, 8, steel, dark, "#58747D");
  }, scale);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-120 * scale, -built, 240 * scale, built + 52 * scale);
  ctx.clip();
  drawLab(p, lab);
  ctx.restore();

  const mast = built + 6 * scale;
  for (const side of [-1, 1]) {
    const x = side * 56 * scale;
    p.line([[x, 8 * scale], [x, -mast]], "#8AA4AC", 1.15);
    p.line([[x, -mast], [side * 16 * scale, -mast]], "#8AA4AC", 1);
    for (let y = 4 * scale; y > -built; y -= 14 * scale) {
      p.line([[x, y], [side * 42 * scale, y]], "#6D868E88", 0.8);
    }
  }
  const front = -built;
  p.line([[-74 * scale, front], [74 * scale, front]], color, 1.7);
  p.glow(0, front, 34 * scale, color + "66", 0.32);
}

export function drawCampus(
  ctx: CanvasRenderingContext2D,
  campus: Campus,
  logo: HTMLImageElement | null,
  campusLabs: readonly Lab[] = labs,
  includeLabs = true,
) {
  const p = new Paint(ctx);
  const w = campus.width / campus.scale, h = campus.height / campus.scale;
  district(p, campus, w, h);
  grounds(p, campus);
  if (includeLabs) drawCampusLabs(ctx, campus, campusLabs);
  drawHub(p, logo);
}
