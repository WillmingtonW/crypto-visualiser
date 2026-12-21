import { between, Paint, type Point } from "../utils/paint";
import { copper, green, ink, teal, type Hub } from "./hub";

const center: Point = [0, 0];
const radius = (point: Point, t: number) => between(center, point, t);
const curb = "#697471";
const glass = "#15211f";

function tree(p: Paint, [x, y]: Point) {
  const w = 4 + p.random() * 5;
  p.oval(x + 2, y, w * 1.5, w * 0.58, ink + "96");
  p.rect(x - 1, y - w, 2, w, curb);
  for (let j = 0; j < 3; j++) {
    const r = w * (1 - j * 0.22), base = y - w * (0.62 + j * 0.65);
    const peak: Point = [x, base - r * 1.8], tip: Point = [x - r / 5, base + r * 0.35];
    p.polygon([[x - r, base], peak, [x + r, base], tip], "#23332d", ink, 0.65);
    p.polygon([[x - r, base], peak, tip], p.random() > 0.65 ? green + "52" : teal + "45");
  }
}

function outskirts(p: Paint, hub: Hub) {
  const w = hub.width / hub.scale, h = hub.height / hub.scale;
  p.rect(-w, -h, w * 2, h * 2, ink);
  p.glow(0, 0, 920, teal + "2A", 0.73);
  for (let i = -h - w / 2; i < h + w / 2; i += 23) {
    for (const sign of [-1, 1]) {
      p.line([[-w, i + sign * w / 2], [w, i - sign * w / 2]], "#ffffff12", 0.7);
    }
  }
  const rx = hub.positions[2][0] + 165, ry = hub.positions[4][1] + 115;
  for (let row = -11; row <= 11; row++) {
    for (let j = -8; j <= 8; j++) {
      const x = j * 184 + row % 2 * 92, y = row * 68;
      if (Math.hypot(x / rx, y / (ry + (y > 0 ? 48 : 0))) < 1.06) continue;
      p.at(x, y, () => {
        const width = 32 + p.random() * 35;
        p.line([[-92, -68], [0, 0], [92, -68]], "#ffffff29", 6);
        p.line([[-92, -68], [0, 0], [92, -68]], ink, 4);
        const floors = 1 + Math.floor(p.random() * 5);
        for (let i = 0; i < floors; i++) {
          p.block(width, width / 2, -i * 14, 13, "#404643", ink, curb, 0.03, teal);
        }
        p.block(width * 0.45, width * 0.21, -floors * 14, 8, curb, ink, curb, 0.03);
      });
    }
  }
  p.rect(-w, -h, w * 2, h * 2, ink + "A6");
}

function road(p: Paint, path: Point[]) {
  for (const [width, color] of [[34, ink], [31, curb], [29, "#39413f"], [21, ink], [19, "#1d2221"]] as const) {
    p.line(path, color, width);
  }
  p.ctx.setLineDash([7, 9]);
  p.line(path, "#cddad677", 1);
  p.ctx.setLineDash([]);
}

function junctions(hub: Hub) {
  return hub.positions.map((pt) => radius(pt, hub.portrait ? 0.68 : 0.72));
}

// Low, landscaped wedges leave the edge of each footpath visible.
function gardens(p: Paint, portrait: boolean) {
  for (const side of [-1, 1]) {
    const corners: Point[] = portrait
      ? [[12, 103], [74, 233], [12, 233]]
      : [[210, 0], [325, -50], [325, 50]];
    const [a, b, c] = corners.map(([x, y]): Point => [side * x, y]);
    p.polygon([a, b, c], "#162923", curb);
    for (let i = 0; i < 15; i++) {
      const inner = between(b, c, 0.15 + p.random() * 0.7);
      tree(p, between(a, inner, 0.25 + p.random() * 0.69));
    }
    for (let i = 0; i <= 5; i++) {
      const [x, y] = between(b, c, i / 5);
      p.oval(x, y, 1.5, 1, teal);
    }
  }
}

export function district(p: Paint, hub: Hub) {
  outskirts(p, hub);
  const { positions } = hub;
  const ring = junctions(hub);
  const outside = positions.map(point => radius(point, hub.portrait ? 1.47 : 1.32));
  p.polygon(outside, teal + "0D", curb, 2);
  road(p, [...outside, outside[0]]);
  for (const point of positions) road(p, [center, radius(point, 1.7)]);
  road(p, [...ring, ring[0]]);
  gardens(p, hub.portrait);

  for (const [i, a] of positions.entries()) {
    const b = positions[(i + 1) % positions.length];
    const edge = (t: number, s: number) => radius(between(a, b, t), s);
    const left = edge(0.28, 0.9), right = edge(0.72, 0.9);
    const garden = [left, right, edge(0.77, 1.14), edge(0.23, 1.14)];
    p.polygon(garden, "#192622", curb, 1.5);
    p.line([left, right], teal + "70", 2);
    for (let j = 0; j < 19; j++) tree(p, edge(0.29 + p.random() * 0.42, 0.92 + p.random() * 0.2));
    for (const t of [0.22, 0.78, 0.5]) {
      const [x, y] = edge(t, t === 0.5 ? (hub.portrait ? 0.79 : 0.84) : 1.2);
      p.glow(x, y, 21, teal + "50", 0.5);
      p.rect(x - 1, y - 16, 2, 16, curb);
      p.beacon(x, y - 16, teal);
    }
    const length = Math.hypot(...a);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const [x, y] = radius(a, 0.41 + j * 0.054);
        p.oval(x + side * 14 * a[1] / length, y - side * 14 * a[0] / length, 1.4, 1, teal);
      }
    }
    p.oval(...ring[i], 15, 8, "#222826", curb);
    p.oval(...ring[i], 9, 4.5, ink, teal);
  }

  const rx = hub.portrait ? 154 : 193, ry = hub.portrait ? 91 : 99;
  p.oval(0, 0, rx, ry, "#28302e", curb, 2);
  p.oval(0, 0, rx - 8, ry - 5, p.gradient(-88, 90, ink, "#293c37"), teal + "9A", 2);
  p.oval(0, 0, rx - 21, ry - 12, "#ffffff08", curb);
  for (let i = 0; i < 144; i++) {
    const angle = i * Math.PI / 72;
    const point: Point = [rx * Math.cos(angle), ry * Math.sin(angle)];
    p.line([radius(point, i % 6 ? 0.97 : 0.91), point], i % 6 ? curb : teal, 1);
  }
  for (const point of positions) {
    const end = radius(point, 1 / Math.hypot(point[0] / rx, point[1] / ry));
    p.line([center, end], ink, 13);
    p.line([center, end], teal, 1.4);
    p.beacon(...end, teal, 2);
  }
}

function car(p: Paint, [x, y]: Point, angle: number) {
  p.at(x, y, () => {
    p.ctx.rotate(angle);
    p.rect(-10, -4, 20, 9, ink);
    p.rect(-9, -4, 18, 7, "#899592");
    p.rect(-6, -3, 12, 5, glass);
    p.rect(-4, -3, 6, 5, curb);
    for (const d of [-3, 2]) {
      p.oval(9, d, 1.5, 1, "#ffffff");
      p.oval(-9, d, 1, 1, copper);
    }
  });
}

export function traffic(p: Paint, hub: Hub, time: number) {
  const ring = junctions(hub);
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
    if (i % 2 === 0) {
      const t = (time * 32 / length + i * 0.38) % 1.85;
      if (t < 1) car(p, between(a, b, t), Math.atan2(dy, dx));
    }
    for (const s of [-1, 1]) {
      const t = 0.1 + Math.abs(((time * 12 / length + i + s * 0.27 + 1) % 1.6) - 0.8);
      const [x, y] = between(a, b, t);
      const step = Math.sin(time * 6 + i) * 2;
      p.at(x + s * dy * 13 / length, y - s * dx * 13 / length, () => {
        p.oval(0, 0, 4, 1.7, ink);
        p.line([[-step, 0], [0, -5], [step, 0]], "#85948f", 1.5);
        p.rect(-1.8, -10, 3.6, 6, s > 0 ? "#c3cecb" : teal);
        p.oval(0, -12, 1.7, 1.8, "#b3bcb6");
      });
    }
  }
}
