import { between, footprint, Paint, type Point } from "../utils/paint";
import { activity, green, ink, labs, teal, towerHeight, type Hub } from "./hub";

const steel = "#303736";
const glass = "#101816";
const rim = "#899590";
const slab = "#485250";

function steps(p: Paint, width: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    const w = width + i * 0.9;
    p.rect(-w, y + i * 3, w * 2, 3, glass);
    p.rect(-w, y + i * 3, w * 2, 1.35, rim);
    for (const sign of [-1, 1]) p.rect(sign * w - 1, y + i * 3, 2, 1.5, teal);
  }
}

// A sloping glass prism. Each side has its own reflection, floor lines and
// mullions, all interpolated between the projected corners of that face.
function prism(p: Paint, w: number, h: number, lean: number, light: string) {
  const ridge: Point = [lean, -h];
  const shoulder: Point = [lean + w * 0.12, -h + w * 0.87];
  const foot: Point = [0, w * 0.49];
  for (const side of [-1, 1]) {
    const upper: Point = [side * w * 0.8 + lean, -h + w * (side === 1 ? 0.53 : 0.72)];
    const lower: Point = [side * w, 0];
    p.polygon([ridge, upper, shoulder], side < 0 ? "#74807c" : "#394b46", rim);
    p.polygon([upper, lower, foot, shoulder], p.gradient(-h, 0, side < 0 ? slab : steel, glass), rim);
    p.polygon([upper, foot, shoulder], side < 0 ? light + "29" : ink + "83");
    for (let i = 1; i < h / 8; i++) {
      const t = i / Math.ceil(h / 8);
      const a = between(upper, lower, t), b = between(shoulder, foot, t);
      p.line([a, b], ink + "AA", 3.7);
      if (i % 3) p.line([between(a, b, p.random() * 0.5), between(a, b, 0.84)], light + "8F", 1.3);
    }
    for (const t of [0.12, 0.32, 0.66, 0.86]) {
      p.line([between(upper, shoulder, t), between(lower, foot, t)], rim + "99", 0.85);
    }
    p.line([lower, upper, ridge], light, 1.4);
  }
  p.line([ridge, shoulder, foot], rim, 1.5);
  p.beacon(...ridge, light, 1.5);
}

function deck(p: Paint, w: number, y: number, h: number, light: string, cut = 0.17) {
  const d = w * 0.43;
  p.block(w, d, y, h - 4, steel, glass, ink, cut, light);
  p.block(w + 2, d + 1, y - h + 4, 4, slab, ink, rim, cut);
  const cap = footprint(w + 2, d + 1, y - h + 2, cut);
  p.line([cap[0], cap[5], cap[4], cap[3]], light, 1.5);
  p.polygon(footprint(w * 0.78, d * 0.77, y - h, cut), steel, glass);
  for (const sign of [-1, 1]) {
    p.line([[sign * w * 0.65, y - h], [sign * w * cut * 0.65, y - h + d * 0.63],
      [sign * w * 0.06, y - h + d * 0.63]], rim + "A6", 0.9);
  }
  p.block(w * 0.37, d * 0.36, y - h, 3, glass, ink, rim, cut);
  for (let i = -1; i <= 1; i++) {
    p.line([[i * 4 - 4, y - h - 5], [i * 4 + 4, y - h - 1]], rim, 1.1);
  }
}

function lab(p: Paint, index: number, tick: number) {
  const { color, size, score } = activity(index, tick);
  const cut = index % 2 === 0 ? 0.14 : 0.52;
  p.glow(0, 0, 122, color + "20", 0.55);
  p.polygon(footprint(104, 46, 6, cut), ink + "BC");
  p.block(98, 43, 0, 6, steel, ink, rim, cut);
  p.block(91, 39, -6, 3, glass, steel, color, cut);
  p.at(0, -10, () => {
    switch (labs[index].form) {
      case "twins":
        p.at(-31, -6, () => prism(p, 37, 106, -12, color));
        p.at(31, 0, () => prism(p, 34, 76, 11, color));
        p.at(0, 9, () => deck(p, 45, 0, 23, color, 0.48));
        break;
      case "terraces":
        for (let i = 0; i < 5; i++) {
          p.at(7 * i - 9, -16 * i, () => deck(p, 76 - 10 * i, 0, 16, color, 0.36));
        }
        p.at(-46, 1, () => prism(p, 22, 61, -6, color));
        break;
      case "mint":
        p.at(36, -5, () => prism(p, 27, 99, 6, color));
        p.at(-14, 4, () => {
          for (let i = 0; i < 3; i++) deck(p, 61 - i * 4, -20 * i, 20, color, 0.52);
          p.block(35, 15, -60, 8, steel, glass, rim);
          p.polygon(footprint(24, 10, -68), glass, color, 2);
          p.polygon(footprint(12, 5, -68), color);
        });
        break;
      case "vault":
        deck(p, 73, 0, 48, color, 0.55);
        for (let x = -40; x <= 40; x += 10) {
          p.line([[x * 0.76, -46], [x, 30]], slab, 5);
          p.line([[x * 0.76, -46], [x, 30]], rim, 1);
        }
        p.at(-13, -49, () => prism(p, 42, 54, -17, color));
        break;
      case "gallery":
        for (let j = -1; j <= 1; j++) {
          p.at(j * 45, j * 5, () => prism(p, 26, 66 + j * 20, 19, color));
        }
        break;
      case "exchange":
        p.at(-31, -8, () => {
          for (let i = 0; i < 4; i++) deck(p, 43, -i * 18, 18, color);
        });
        p.at(40, 0, () => prism(p, 34, 74, -13, color));
        p.at(0, 14, () => deck(p, 48, 0, 19, color, 0.57));
        break;
      case "stack":
        for (let i = 0; i < 4; i++) {
          p.at(i % 2 ? 13 : -12, -21 * i, () => deck(p, 63 - i * 3, 0, 21, color, 0.11));
        }
        p.at(13, -84, () => p.block(25, 12, 0, 7, steel, glass, rim, 0.11));
        break;
      case "shards":
        p.at(13, -12, () => prism(p, 41, 106, 20, color));
        p.at(-37, 0, () => prism(p, 34, 85, 8, color));
        p.at(37, 13, () => prism(p, 31, 57, -9, color));
    }
  }, size);
  for (const side of [-1, 1]) {
    p.line([[side * 91, -9], [side * 91 * cut, 30], [side * 12, 30]], color, score / 36);
    p.beacon(side * 91 * cut, 30, color, score / 42);
  }
  steps(p, 10, 25, 6);
}

// Rear wall and recessed saddle are below the animated sculpture. The front
// sill and crystal piers are on the skyline layer, occluding the socket.
export function chamber(p: Paint) {
  p.polygon([[0, -355], [68, -282], [68, -137], [-68, -137], [-68, -282]],
    p.gradient(-315, -154, "#07100e", "#1b3730"), rim);
  for (let i = 0; i < 4; i++) {
    const w = 60 - i * 5;
    p.line([[-w, -149], [-w, -276 + i * 4], [0, -335 + i * 9],
      [w, -276 + i * 4], [w, -149]], teal + "43", 1.3);
  }
  p.glow(0, -222, 71, teal + "67", 1.46);
  p.block(55, 18, -137, 17, steel, glass, teal);
  p.block(34, 11, -154, 6, glass, steel, rim);
  p.block(18, 7, -160, 4, ink, glass, teal);
  p.glow(0, -164, 39, teal + "B0", 0.4);
}

function tower(p: Paint) {
  p.glow(0, 0, 205, teal + "38", 0.58);
  p.block(149, 68, 0, 9, steel, ink, rim, 0.28);
  p.block(141, 63, -9, 6, slab, glass, teal, 0.28);
  p.block(130, 55, -15, 6, glass, steel, rim, 0.28);
  deck(p, 116, -21, 27, teal, 0.32);
  deck(p, 97, -48, 24, teal, 0.32);
  deck(p, 78, -72, 49, teal, 0.45);

  // Split spire and the vaulted shoulders of the reliquary.
  const apex: Point = [0, -towerHeight];
  for (const s of [-1, 1]) {
    const knee: Point = [s * 58, -284], peak: Point = [s * 44, -324];
    p.polygon([apex, peak, knee, [0, -313]], p.gradient(-380, -281, s < 0 ? rim : slab, glass), rim);
    p.polygon([apex, [0, -313], knee], s < 0 ? teal + "62" : ink + "86", teal);
    p.line([[s * 11, -343], [s * 43, -300]], teal, 1.5);
    p.line([[s * 7, -354], [s * 7, -321]], rim, 1);
    p.beacon(...peak, teal);
    // Stepped, interlocking fins leave a full-height opening for the mark.
    for (let i = 0; i < 3; i++) {
      const x = 46 + 16 * i, y = -328 + i * 52;
      const root: Point = [s * (x + 8 + i * 6), -41 + i * 5];
      const tip: Point = [s * x, y], edge: Point = [s * (x + 21), y + 47];
      const fold: Point = [s * (x + 6), y + 104];
      const outer: Point = [s * (x + 28 + i * 5), -66];
      p.polygon([tip, edge, outer, root], p.gradient(y, -41, s < 0 ? slab : steel, glass), rim);
      p.polygon([tip, edge, fold], s < 0 ? "#67857d" : "#36534b", rim);
      p.polygon([fold, outer, root], s < 0 ? "#355249" : glass, rim);
      p.line([tip, fold, root], i === 1 ? green : teal, 2.4);
      p.line([edge, outer], teal, 1.35);
      for (let j = 1; j <= 8; j++) {
        const t = j / 10;
        p.line([between(fold, root, t), between(edge, outer, t)], ink + "B0", 1.5);
      }
      p.glow(...fold, 12, teal + "42", 4.6);
      p.beacon(...edge, i === 1 ? green : teal, 2);
    }
  }
  p.beacon(...apex, teal, 2.4);
  p.line([[-49, -145], [-24, -136], [24, -136], [49, -145]], teal, 2);
  p.polygon([[-13, -161], [0, -166], [13, -161], [0, -151]], slab, teal);
  p.beacon(0, -162, teal, 2);
  for (const s of [-1, 1]) {
    p.line([[s * 48, -155], [s * 24, -147], [s * 9, -147]], rim, 2);
    p.line([[s * 47, -150], [s * 24, -142], [s * 8, -142]], glass, 2);
    p.polygon([[0, -112], [s * 36, -129], [s * 22, -52], [0, -36]], s < 0 ? slab : steel, rim);
    p.line([[s * 28, -116], [s * 17, -60], [0, -46]], teal, 2.2);
    p.line([[s * 19, -109], [s * 11, -66], [0, -56]], teal + "BF", 1.2);
    p.at(s * 85, -8, () => prism(p, 29, 101, s * 14, teal));
    for (let i = 0; i < 5; i++) p.beacon(s * (50 + i * 18), 48 - i * 11, i === 0 ? green : teal, 2);
  }
  deck(p, 53, -8, 28, teal, 0.52);
  p.block(24, 11, -39, 4, glass, ink, teal);
  p.polygon(footprint(15, 6, -43, 0), teal, rim);
  p.glow(0, -43, 39, teal + "6F", 0.54);
  for (let x = -20; x <= 20; x += 5) p.rect(x - 1.5, -10, 3, 24, teal + "AA");
  steps(p, 24, 14, 18);
  p.glow(0, 3, 55, teal + "55", 0.62);
}

export function buildings(p: Paint, hub: Hub, tick: number) {
  hub.positions.forEach(([x, y], i) => p.at(x, y, () => lab(p, i, tick)));
  tower(p);
}
