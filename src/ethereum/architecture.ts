import { between, footprint, Paint, type Point } from "../utils/paint";
import { crystal } from "./crystal";
import { activity, green, ink, labs, teal, type Hub } from "./hub";

// Neutral structural materials. Only glazing, signals and trims carry colour.
const steel = "#303736";
const glass = "#141b1a";
const rim = "#84918e";
const slab = "#485250";

function drum(p: Paint, width: number, base: number, height: number, light: string) {
  const top = base - height;
  const surface = p.ctx.createLinearGradient(-width, 0, width, 0);
  surface.addColorStop(0, glass);
  surface.addColorStop(0.32, slab);
  surface.addColorStop(1, ink);
  p.oval(0, base, width, width * 0.44, surface, ink);
  p.rect(-width, top, width * 2, height, surface);
  for (let x = -width + 2; x < width; x += 4) {
    const y = top + 0.44 * Math.sqrt(width ** 2 - x ** 2);
    p.rect(x - 1, y, 2, height - 1, p.random() > 0.63 ? light + "99" : ink);
  }
  p.oval(0, top, width, width * 0.44, steel, light, 1.8);
  p.oval(0, top, width * 0.86, width * 0.37, glass, rim);
}

function staircase(p: Paint, width: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    const w = width + i * 0.8;
    p.rect(-w, y + i * 3, w * 2, 3, glass);
    p.rect(-w, y + i * 3, w * 2, 1.35, rim);
    for (const sign of [-1, 1]) p.rect(sign * w - 1.5, y + i * 3, 3, 1.5, teal);
  }
}

function louvres(p: Paint, x: number, y: number) {
  p.rect(x - 9, y - 6, 18, 11, glass);
  p.rect(x - 9, y - 6, 18, 1, rim);
  for (let i = -7; i <= 7; i += 3) p.rect(x + i, y - 4, 1.5, 7, slab);
}

function floor(p: Paint, w: number, y: number, h: number, color: string, cut = 0.38) {
  const d = w * 0.44;
  p.block(w, d, y, h - 3, steel, glass, ink, cut, color);
  p.block(w + 2, d + 1, y - h + 3, 3, slab, ink, rim, cut);
  const cap = footprint(w + 2, d + 1, y - h + 2, cut);
  p.line([cap[0], cap[5], cap[4], cap[3]], color, 1.45);
}

function lab(p: Paint, index: number, tick: number) {
  const { form } = labs[index];
  const { color, size, score } = activity(index, tick);
  p.glow(0, 0, 130, color + "28", 0.5);
  p.polygon(footprint(101, 45, 5), ink + "B0");
  p.block(99, 44, 0, 6, steel, ink, rim);
  p.block(93, 40, -6, 4, glass, steel, color);
  p.at(0, -10, () => {
    floor(p, 78, 0, 17, color);
    if (form === "rotunda") {
      for (let i = 0; i < 4; i++) drum(p, 61 - i * 4, -17 - i * 15, 14, color);
      drum(p, 29, -77, 9, rim);
      p.oval(0, -86, 14, 6, glass, color, 2);
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        p.oval(37 * Math.cos(angle), -77 + 16 * Math.sin(angle), 1.6, 0.8, rim);
      }
    } else if (form === "twins") {
      for (const sign of [-1, 1]) {
        p.at(sign * 31, -18, () => {
          const levels = sign < 0 ? 6 : 4;
          for (let i = 0; i < levels; i++) floor(p, 30, -i * 13, 13, color, 0.16);
          p.block(17, 7, -levels * 13, 6, steel, glass, rim, 0.14);
          p.rect(0, -levels * 13 - 23, 1.4, 17, rim);
          p.beacon(0, -levels * 13 - 23, color);
        });
      }
      p.at(0, -49, () => floor(p, 19, 0, 9, color));
    } else if (form === "terraces") {
      for (let i = 0; i < 5; i++) {
        p.at((i - 2) * 5, -17 - i * 16, () => floor(p, 70 - i * 8, 0, 16, color, 0.12));
      }
      p.at(10, -97, () => {
        p.block(24, 11, 0, 5, steel, glass, rim, 0.12);
        louvres(p, 0, -6);
      });
    } else if (form === "vault") {
      for (let i = 0; i < 4; i++) floor(p, 63, -17 - i * 14, 14, color, 0.65);
      for (let x = -42; x <= 42; x += 14) {
        p.rect(x - 3, -46, 6, 58, steel);
        p.rect(x - 3, -46, 1.5, 58, rim);
      }
      floor(p, 69, -73, 12, color, 0.65);
      drum(p, 25, -85, 10, color);
      for (const side of [-1, 1]) louvres(p, side * 40, -85);
    } else {
      for (let i = 0; i < 3; i++) {
        p.at((i - 1) * 44, -17, () => {
          const h = i === 1 ? 62 : 37;
          floor(p, 26, 0, h, color, 0.55);
          p.block(21, 9, -h, 5, steel, glass, rim);
        });
      }
    }
    p.glow(0, -46, 92, color + "26", 0.74);
  }, size);
  for (const side of [-1, 1]) {
    p.line([[side * 93, -10], [side * 42, 30], [side * 13, 30]], color, score / 38);
    p.beacon(side * 42, 30, color, score / 42);
  }
  staircase(p, 11, 23, 7);
}

// The original tower narrows towards its roof. Fit the sculpture and its
// socket together between the buttresses, behind the front sill.
export function mountedLogo(p: Paint, time: number) {
  p.at(0, 36, () => {
    p.rect(-56, -312, 112, 181, p.gradient(-310, -154, "#07100e", "#1b3730"));
    p.glow(0, -222, 71, teal + "67", 1.46);
    p.block(55, 18, -137, 17, steel, glass, teal);
    p.block(34, 11, -154, 6, glass, steel, rim);
    p.block(18, 7, -160, 4, ink, glass, teal);
    p.glow(0, -164, 39, teal + "B0", 0.4);
    crystal(p, time);
    p.polygon([[-13, -161], [0, -166], [13, -161], [0, -151]], slab, teal);
    p.beacon(0, -162, teal, 2);
  }, 0.84);
}

function tower(p: Paint) {
  p.glow(0, 0, 200, teal + "55", 0.54);
  p.block(146, 65, 0, 9, steel, ink, rim);
  p.block(140, 61, -9, 5, slab, glass, teal);
  p.block(129, 55, -14, 5, glass, steel, rim);
  floor(p, 115, -19, 23, teal);
  floor(p, 102, -42, 16, teal);

  // A tapering glass lantern, with a continuous seam of light down each facet.
  const bottom = footprint(82, 38, -58, 0.28);
  const top = footprint(45, 21, -243, 0.28);
  for (const [a, b] of [[0, 5], [5, 4], [4, 3]]) {
    const face = [bottom[a], top[a], top[b], bottom[b]];
    p.polygon(face, p.gradient(-240, -30, a === 0 ? slab : steel, ink), rim);
    for (let row = 0; row < 22; row++) {
      const y = (row + 0.5) / 22;
      const left = between(top[a], bottom[a], y);
      const right = between(top[b], bottom[b], y);
      p.line([left, right], glass, 6);
      for (let j = 0; j < 8; j++) {
        const pt = between(left, right, (j + 0.5) / 8);
        p.rect(pt[0] - 1.6, pt[1] - 2, 3.2, 4, teal + (p.random() > 0.7 ? "B0" : "38"));
      }
    }
    for (let i = 0; i <= 4; i++) {
      const line = [between(top[a], top[b], i / 4), between(bottom[a], bottom[b], i / 4)];
      p.line(line, ink, 3);
      p.line(line, i % 4 === 0 ? teal : rim, i % 4 === 0 ? 2.4 : 0.8);
    }
  }

  // Paired flying buttresses step down to the wings of the concourse.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = 45 + i * 15, y = -250 + i * 48;
      const spine: Point[] = [[sign * x, y], [sign * (x + 12), y + 28],
        [sign * (x + 26), -47], [sign * (x + 12), -33]];
      p.polygon(spine, p.gradient(y, -33, slab, glass), rim);
      p.line([spine[0], spine[3]], teal, 2.4);
      p.line([spine[1], spine[2]], i === 1 ? green : teal, 1.5);
      p.glow(sign * (x + 9), y + 60, 17, teal + "48", 4);
      p.beacon(...spine[0], teal, 1.65);
    }
  }
  // Open a window in the cached skyline onto the animated platform.
  p.ctx.clearRect(-43, -223, 86, 144);
  for (const side of [-1, 1]) {
    p.line([[side * 43, -223], [side * 43, -88], [side * 22, -79], [0, -79]], steel, 5);
    p.line([[side * 43, -223], [side * 43, -88], [side * 22, -79], [0, -79]], teal, 1.6);
  }
  drum(p, 56, -241, 13, teal);
  drum(p, 45, -254, 10, rim);
  drum(p, 35, -264, 9, teal);
  p.oval(0, -273, 18, 8, teal, rim, 2);
  p.glow(0, -275, 73, teal + "9A", 0.48);

  floor(p, 69, -21, 29, teal, 0.64);
  p.block(48, 23, -50, 7, steel, ink, rim, 0.68);
  drum(p, 30, -57, 6, teal);
  p.oval(0, -63, 15, 7, steel, green, 1.6);
  p.oval(0, -63, 9, 4, teal);
  p.glow(0, -63, 42, teal + "78", 0.52);
  for (let x = -24; x <= 24; x += 8) p.rect(x - 3, -9, 6, 26, teal + "AA");
  p.rect(-32, -13, 64, 5, glass);
  p.rect(-32, -13, 64, 2, teal);
  staircase(p, 27, 16, 17);
  for (const sign of [-1, 1]) {
    louvres(p, sign * 47, -43);
    for (let i = 0; i < 3; i++) {
      const x = sign * (53 + i * 15), y = -177 + i * 46;
      p.line([[x, y], [x + sign * 10, y + 119 - i * 45]], glass, 4);
      p.beacon(x, y, i === 1 ? green : teal);
    }
    p.glow(sign * 32, 0, 45, teal + "55");
    for (let i = 0; i < 5; i++) p.beacon(sign * (52 + i * 16), 42 - i * 10, i === 0 ? green : teal, 2);
  }
}

export function buildings(p: Paint, hub: Hub, tick: number) {
  hub.positions.forEach(([x, y], i) => p.at(x, y, () => lab(p, i, tick)));
  tower(p);
}
