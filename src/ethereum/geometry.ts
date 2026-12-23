import { between, type Paint, type Point } from "../utils/paint";
import { green, teal, type Hub } from "./hub";

// Inset each triangular plot by the road half-width plus a narrow kerb.
// Scaling about the incentre keeps all three setbacks equal.
function plots({ ring, plaza }: Hub) {
  const path = new Path2D();
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const u = Math.hypot(...a), v = Math.hypot(...b);
    const perimeter = u + v + Math.hypot(a[0] - b[0], a[1] - b[1]);
    const centre: Point = [(a[0] * v + b[0] * u) / perimeter, (a[1] * v + b[1] * u) / perimeter];
    const radius = Math.abs(a[0] * b[1] - a[1] * b[0]) / perimeter;
    path.moveTo(...between([0, 0], centre, 19 / radius));
    path.lineTo(...between(a, centre, 19 / radius));
    path.lineTo(...between(b, centre, 19 / radius));
    path.closePath();
  }
  const outside = new Path2D();
  const extent = Math.max(...ring.map(([x, y]) => Math.hypot(x, y)));
  outside.rect(-extent, -extent, extent * 2, extent * 2);
  outside.ellipse(0, 0, plaza[0] + 3, plaza[1] + 3, 0, 0, Math.PI * 2);
  return { path, outside };
}

// Project a triangular lattice onto the street plane. Each stone is split
// along its three medians, with light passing between adjacent facets.
export function paving(hub: Hub) {
  const { path, outside } = plots(hub);
  const stones: { corners: Point[]; centre: Point; facets: Point[][]; delay: number }[] = [];
  const width = hub.portrait ? 54 : 68;
  const depth = width * 0.46;
  const rows = Math.ceil(hub.ring[4][1] / depth);
  const columns = Math.ceil(hub.ring[2][0] * 2 / width);
  for (let row = -rows; row < rows; row++) {
    for (let col = -columns; col <= columns; col++) {
      const x = col * width / 2, y = row * depth;
      if (Math.hypot(x / hub.plaza[0], y / hub.plaza[1]) < 0.74) continue;
      const up = (col + row) % 2 === 0;
      const base = up ? y + depth : y;
      const corners: Point[] = [[x, up ? y : y + depth], [x + width / 2, base], [x - width / 2, base]];
      const centre: Point = [x, base + (up ? -1 : 1) * depth / 3];
      const facets = corners.flatMap((a, i) => {
        const b = corners[(i + 1) % 3], mid = between(a, b, 0.5);
        return [[a, mid, centre], [mid, b, centre]];
      });
      const delay = (Math.hypot(x, y * 2) - 190) / 80 + Math.atan2(y, x) * 3 / Math.PI;
      stones.push({ corners: [...corners, corners[0]], facets, centre, delay });
    }
  }
  return (p: Paint, time?: number) => {
    p.ctx.save();
    p.ctx.clip(path);
    p.ctx.clip(outside, "evenodd");
    for (const { corners, facets, centre, delay } of stones) {
      if (time === undefined) {
        p.polygon(corners, "#10211f", teal + "45", 1);
        for (const [i, facet] of facets.entries()) {
          p.polygon(facet, i % 2 ? teal + "09" : "#0D0D0D44", teal + "27", 0.65);
        }
        p.oval(...centre, 1.6, 1, teal + "AA");
      } else {
        const phase = (time + 12 - delay) % 6;
        if (phase >= 2.4) continue;
        const step = phase / 0.4, index = Math.floor(step);
        const light = Math.sin(phase * Math.PI / 2.4);
        p.ctx.globalAlpha = light;
        p.line(corners, teal + "AB", 1);
        p.ctx.globalAlpha = light * (1 - (step - index));
        p.polygon(facets[index], teal + "84", teal, 1.2);
        p.ctx.globalAlpha = light * (step - index);
        p.polygon(facets[(index + 1) % 6], teal + "84", teal, 1.2);
      }
    }
    p.ctx.restore();
  };
}

// An ordered mesh set into the Beacon apron loosens into individual nodes.
// Each wave dissipates just beyond the rim and reforms at the inner rail.
export function pulseState(time: number) {
  const phase = (time / 6 + 0.15) % 1;
  const spread = Math.max(0, (phase - 0.25) / 0.75);
  const opacity = Math.min(1, phase * 8, (1 - phase) * 4);
  return { spread, opacity, links: opacity * Math.max(0, 1 - spread * 2) };
}

function pulse(p: Paint, [rx, ry]: Point, time: number) {
  const count = 40;
  const { spread, opacity, links } = pulseState(time);
  const point = (a: number, r: number): Point => [rx * r * Math.cos(a), ry * r * Math.sin(a)];
  p.ctx.save();
  let last: Point = [0, 0];
  for (let i = 0; i <= count; i++) {
    const j = i % count, angle = j * 2 * Math.PI / count;
    const drift = spread * Math.sin(j * 7) * 0.08;
    const node = point(angle + drift, 0.93 + spread * (0.32 + 0.12 * Math.cos(j * 5)));
    node[1] -= spread * (8 + 8 * Math.sin(j * 4));
    if (i && links > 0) {
      p.ctx.globalAlpha = links;
      const root = point(angle - Math.PI / count, 0.76);
      p.polygon([last, node, root], teal + (j % 3 ? "15" : "35"), teal + "AB", 0.9);
    }
    if (i) {
      p.ctx.globalAlpha = opacity;
      const color = j % 7 ? teal : green;
      p.oval(...node, 4, 3.5, color + "33");
      p.oval(...node, 1.8, 1.6, color);
    }
    last = node;
  }
  p.ctx.restore();
}

// Each strip grows out of the outer kerb. Its feet stay on the ground
// while the shared ridge travels in a slow wave between the radial exits.
function terrain(p: Paint, perimeter: Point[], time: number) {
  for (const [i, a] of perimeter.entries()) {
    const b = perimeter[(i + 1) % perimeter.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (b[1] - a[1]) / length, ny = (a[0] - b[0]) / length;
    const steps = Math.ceil(length / 44);
    let previous: Point[] | undefined;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, wave = i * 17 + j * 1.45;
      const [x, y] = between(a, b, 0.09 + t * 0.82);
      const crest = Math.sin(wave * 0.7 - time * 0.58);
      const rise = Math.sin(t * Math.PI) * (29 + 17 * crest + 12 * Math.cos(wave * 1.7));
      const offset = 51 + 15 * Math.sin(wave * 2.3);
      const next: Point = [x + nx * 21, y + ny * 21];
      const peak: Point = [x + nx * offset + 14 * Math.cos(wave), y + ny * offset - rise * (ny > 0 ? 0.25 : 1)];
      const fold = between(next, peak, 0.46 + 0.22 * Math.cos(wave));
      fold[0] += 13 * Math.sin(wave);
      const back: Point = [x + nx * 165, y + ny * 165 - 39 * Math.sin(wave)];
      if (previous) {
        const [foot, knee, ridge, far] = previous;
        p.polygon([back, far, ridge], teal + "08", teal + "21", 0.8);
        p.polygon([ridge, peak, back], teal + "12", teal + "37", 0.8);
        p.polygon([knee, peak, ridge], teal + (j % 3 ? "20" : "37"), teal + "54", 0.9);
        p.polygon([knee, fold, peak], "#162d29", teal + "47", 0.8);
        p.polygon([foot, fold, knee], "#0d1918", teal + "28", 0.8);
        p.polygon([foot, next, fold], teal + "20", teal + "30", 0.8);
        p.line([ridge, peak], teal + "8A", 1);
        p.oval(...peak, 1.5, 1.5, teal + "B0");
      }
      previous = [next, fold, peak, back];
    }
  }
}

export function geometry(p: Paint, hub: Hub, time: number) {
  terrain(p, hub.perimeter, time);
  pulse(p, hub.plaza, time);
}
