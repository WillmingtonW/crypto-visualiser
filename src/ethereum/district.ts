import { between, footprint, Paint, type Point } from "../utils/paint";
import { copper, ink, teal, type Hub } from "./hub";

const curb = "#616c69";
const pavement = "#303735";
const asphalt = "#141817";

// The same centre lines drive the road markings and street life.
// The through boulevard changes direction at the interchange in the foreground.
function buildStreets(portrait: boolean) {
  const west: Point = portrait ? [-169, -33] : [-306, 30];
  const east: Point = portrait ? [171, -18] : [224, 35];
  const south: Point = portrait ? [-50, 147] : [-33, 152];
  const upper: Point = portrait ? [107, -259] : [320, -153];
  const lower: Point = portrait ? [-95, 231] : [-341, 200];
  const north: Point = portrait ? [-104, -271] : [-306, -133];
  const bend: Point = [-140, -58];
  const fork: Point = portrait ? [-13, 447] : [-127, 301];
  const crossing: Point = [327, 219];
  const gates: Point = [-657, 9];
  const routes: Point[][] = portrait ? [
    [[-950, -400], west, [-132, 70], south, [65, 100], east, [376, -69], [970, -332]],
    [[-950, 333], lower, south, [113, 234], [950, 622]],
    [[-950, 671], [-297, 379], [-104, 405], fork, [950, 939]],
    [[-950, -55], north, upper, [950, -598]],
    [[-97, -991], [-28, -418], upper, [119, -127], east, [950, 255]],
    [[-950, 305], west, [-102, -160], north],
    [lower, [-21, 271], fork],
  ] : [
    [[-1250, -262], gates, west, south, east, [528, -20], [1250, -348]],
    [[-1250, 590], lower, fork, [3, 389], crossing, [1250, -147]],
    [[-1250, 274], gates, [-620, -180], north, bend, [-132, -316], [178, -716]],
    [[-375, 825], fork, south, [4, 277], [1050, 745]],
    [[-340, 805], lower, west, north, [-430, -216], [-672, -687]],
    [[147, -675], [335, -293], upper, [324, -70], east, crossing, [1250, 590]],
    [west, bend, [129, -75], upper, [1250, -571]],
  ];
  const junctions = [west, east, south, upper, lower, north, fork];
  if (!portrait) junctions.push(crossing, bend, gates);
  const paths = routes.map(path => {
    const lengths = path.slice(1).map(([x, y], j) => Math.hypot(x - path[j][0], y - path[j][1]));
    return { path, lengths, length: lengths.reduce((a, b) => a + b, 0) };
  });
  return { routes, junctions, paths };
}

const tall = buildStreets(true);
const wide = buildStreets(false);
export const streets = (portrait: boolean) => portrait ? tall : wide;

function outskirts(p: Paint, hub: Hub) {
  const w = hub.width / hub.scale, h = hub.height / hub.scale;
  p.rect(-w, -h, w * 2, h * 2, ink);
  p.glow(0, 0, 860, teal + "1E", 0.73);
  for (let i = -h - w / 2; i < h + w / 2; i += 28) {
    for (const sign of [-1, 1]) {
      p.line([[-w, i + sign * w / 2], [w, i - sign * w / 2]], "#ffffff12", 0.7);
    }
  }
  const [rx, ry] = hub.portrait ? [387, 507] : [608, 353];
  for (let row = -10; row <= 10; row++) {
    for (let j = -7; j <= 7; j++) {
      const x = j * 168 + row % 2 * 84, y = row * 67;
      if (Math.abs(x) < rx && y > -ry && y < ry + 48) continue;
      p.at(x, y, () => {
        const width = 29 + p.random() * 35, floors = 1 + Math.floor(p.random() * 5);
        for (let i = 0; i < floors; i++) {
          p.block(width, width / 2, -i * 14, 13, pavement, ink, curb, 0.03, curb);
        }
        p.block(width * 0.45, width * 0.21, -floors * 14, 8, curb, ink, curb, 0.03);
      });
    }
  }
  p.rect(-w, -h, w * 2, h * 2, ink + "98");
}

function plaza(p: Paint, x: number, y: number, radius: number, hex: boolean) {
  p.at(x, y, () => {
    const cut = hex ? 0.48 : 0;
    p.block(radius, radius * 0.48, 0, 4, "#232c29", ink, curb, cut);
    for (const ratio of [0.88, 0.66, 0.42]) {
      p.polygon(footprint(radius * ratio, radius * 0.48 * ratio, -4, cut), ink + "21", curb + "AC");
    }
    p.block(radius * 0.24, radius * 0.12, -4, 6, pavement, ink, teal + "94", cut);
    p.beacon(0, -10, teal, 1.4);
  });
}

function grove(p: Paint, x: number, y: number) {
  p.at(x, y, () => {
    p.block(57, 25, 0, 4, "#1c2822", ink, curb, 0.1);
    for (let row = -1; row <= 1; row++) {
      const count = row === 0 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * 16 + 3 * p.random(), y = row * 10 - 5;
        const r = 5 + p.random() * 4;
        p.oval(x, y, r, r / 2, ink + "A0");
        p.rect(x - 1, y - 7, 2, 6, curb);
        for (let j = 0; j < 2; j++) {
          const base = y - 5 - j * r, w = r * (1 - j * 0.28);
          const peak: Point = [x, base - w * 2], tip: Point = [x, base + w * 0.45];
          p.polygon([[x - w, base], peak, [x + w, base], tip], "#172c23", ink);
          p.polygon([[x - w, base], peak, tip], "#365644");
        }
      }
    }
  });
}

function crossroads(p: Paint, point: Point, routes: Point[][]) {
  p.at(...point, () => {
    p.polygon(footprint(36, 20, 0), asphalt);
    p.polygon(footprint(16, 8, 0, 0), pavement, curb);
    p.polygon(footprint(8, 4, 0, 0), asphalt, teal + "A6");
    for (const route of routes) {
      const i = route.indexOf(point);
      if (i < 0) continue;
      for (const end of [route[i - 1], route[i + 1]]) {
        if (!end) continue;
        p.at(0, 0, () => {
          p.ctx.rotate(Math.atan2(end[1] - point[1], end[0] - point[0]));
          for (let j = -8; j < 9; j += 4) p.rect(35, j - 1, 6, 1.8, "#a0aaa6");
          p.rect(44, 1, 1, 8, curb);
        });
      }
    }
    for (const side of [-1, 1]) {
      p.rect(-1, side * 21 - 12, 2, 12, curb);
      p.beacon(0, side * 21 - 12, teal, 1.4);
    }
  });
}

export function district(p: Paint, hub: Hub) {
  outskirts(p, hub);
  const { routes, junctions } = streets(hub.portrait);
  for (const [i, [x, y]] of hub.positions.entries()) {
    p.at(x, y, () => {
      p.block(123, 58, 4, 4, "#232c29", ink, curb, i % 2 ? 0.37 : 0.07);
      p.polygon(footprint(113, 51, 0, i % 2 ? 0.37 : 0.07), "#17211e", curb);
    });
  }
  plaza(p, 0, 5, 184, true);
  const inlays: Point[] = hub.portrait
    ? [[-315, -265], [230, -252], [-218, 194], [277, 408], [2, 222]]
    : [[-226, -50], [207, -49], [558, 49], [-491, 212], [208, 132], [52, 183]];
  inlays.forEach(([x, y], i) => plaza(p, x, y, i % 2 ? 45 : 56, i % 2 === 0));
  const trees: Point[] = hub.portrait
    ? [[-311, -104], [309, 42], [-158, 470], [259, 246], [297, -389]]
    : [[-554, -247], [456, -275], [223, -159], [-205, 32], [-479, 323], [512, 221], [112, 118], [-234, 315]];
  for (const [x, y] of trees) grove(p, x, y);

  // Paint each material across the entire network before the next, so
  // asphalt joins at intersections instead of cutting through raised kerbs.
  for (const [width, color] of [[40, ink], [37, curb], [35, pavement], [24, curb], [22, asphalt]] as const) {
    for (const route of routes) p.line(route, color, width);
  }
  p.ctx.setLineDash([8, 10]);
  for (const route of routes) p.line(route, "#b8c4bf87", 1.1);
  p.ctx.setLineDash([]);
  for (const point of junctions) crossroads(p, point, routes);

  for (const [a, b] of links(hub)) {
    p.line([a, b], ink, 5);
    p.line([a, b], teal + "9F", 1.15);
    p.beacon(...b, teal, 1.65);
  }
}

function links(hub: Hub): [Point, Point][] {
  return hub.portrait ? [
    [[-82, 52], [-23, 79]], [[-23, 79], [31, 79]], [[31, 79], [91, 52]],
  ] : [
    [[-117, 20], [-188, 52]], [[-188, 52], [-265, 18]],
    [[124, 20], [160, 36]], [[160, 36], [193, 21]],
  ];
}

function car(p: Paint, [x, y]: Point, angle: number) {
  p.at(x, y, () => {
    p.ctx.rotate(angle);
    p.rect(-11, -4, 22, 10, ink);
    p.rect(-10, -4, 20, 8, "#899592");
    p.rect(-6, -3, 12, 6, asphalt);
    p.rect(-4, -3, 6, 6, curb);
    for (const d of [-3, 3]) {
      p.oval(10, d, 1.5, 1, "#ffffff");
      p.oval(-10, d, 1, 1, copper);
    }
  });
}

function walker(p: Paint, x: number, y: number, time: number) {
  const step = Math.sin(time * 6) * 2.3;
  p.oval(x, y, 4, 1.7, ink);
  p.line([[x - step, y], [x, y - 5], [x + step, y]], "#85948f", 1.5);
  p.rect(x - 1.8, y - 10, 3.6, 6, "#c3cecb");
  p.oval(x, y - 12, 1.7, 1.8, "#b3bcb6");
}

export function traffic(p: Paint, hub: Hub, time: number) {
  const { paths } = streets(hub.portrait);
  for (const [i, { path, lengths, length }] of paths.entries()) {
    let distance = (time * 38 + length * (0.37 + i * 0.142)) % (length * 1.25);
    for (const [j, span] of lengths.entries()) {
      const a = path[j], b = path[j + 1];
      const dx = (b[0] - a[0]) / span, dy = (b[1] - a[1]) / span;
      if (i < 4 && distance >= 0 && distance < span) {
        const [x, y] = between(a, b, distance / span);
        car(p, [x - dy * 5, y + dx * 5], Math.atan2(dy, dx));
      }
      distance -= span;
      if (span < 100) continue;
      const t = 0.12 + 0.76 * Math.abs(((time * 14 / span + i * 0.73 + j * 0.29) % 2) - 1);
      const [x, y] = between(a, b, t);
      const offset = (i + j) % 2 ? 15 : -15;
      walker(p, x - dy * offset, y + dx * offset, time + i + j);
    }
  }
  for (const [a, b] of links(hub)) p.beacon(...between(a, b, time * 0.25 % 1), teal, 1.6);
}
