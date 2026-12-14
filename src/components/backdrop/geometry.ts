/** Deterministic helpers that turn a seed into SVG path data, so scenery is stable between renders. */

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const f = (n: number) => Math.round(n * 10) / 10;

export interface SkylineOptions {
  seed: number;
  x0: number;
  x1: number;
  baseY: number;
  minH: number;
  maxH: number;
  minW: number;
  maxW: number;
  /** Max number of stepped setbacks on a tall building. */
  tiers?: number;
  /** Chance a building carries an antenna spire. */
  spireChance?: number;
  /** Random extra gap between buildings. */
  gap?: number;
  /** Scales each building's height by its x position (e.g. taller downtown cluster). */
  heightBias?: (x: number) => number;
}

/** One compound path of boxy, optionally stepped, buildings sharing a baseline. */
export function skylinePath(o: SkylineOptions): string {
  const rand = createRng(o.seed);
  const parts: string[] = [];
  let x = o.x0;
  while (x < o.x1) {
    const w = lerp(o.minW, o.maxW, rand());
    const h = lerp(o.minH, o.maxH, rand()) * (o.heightBias?.(x) ?? 1);
    let top = o.baseY - h;
    parts.push(`M${f(x)} ${o.baseY}V${f(top)}H${f(x + w)}V${o.baseY}Z`);

    let tierWidth = w;
    if ((o.tiers ?? 0) > 0 && rand() < 0.55) {
      const count = 1 + Math.floor(rand() * (o.tiers ?? 1));
      for (let i = 0; i < count; i++) {
        tierWidth -= w * 0.28;
        if (tierWidth < 4) break;
        const add = h * lerp(0.1, 0.2, rand());
        const tx = x + (w - tierWidth) / 2;
        parts.push(`M${f(tx)} ${f(top)}V${f(top - add)}H${f(tx + tierWidth)}V${f(top)}Z`);
        top -= add;
      }
    }
    if (rand() < (o.spireChance ?? 0)) {
      const sx = x + w / 2;
      parts.push(`M${f(sx - 1.2)} ${f(top)}L${f(sx)} ${f(top - lerp(10, 28, rand()))}L${f(sx + 1.2)} ${f(top)}Z`);
    }
    x += w + rand() * (o.gap ?? 0);
  }
  return parts.join("");
}

/** Scatter of tiny lit windows (one path of 2x2 squares) inside a rectangle. */
export function windowDots(seed: number, count: number, x0: number, x1: number, y0: number, y1: number): string {
  const rand = createRng(seed);
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const x = Math.round(lerp(x0, x1, rand()) / 4) * 4;
    const y = Math.round(lerp(y0, y1, rand()) / 5) * 5;
    parts.push(`M${x} ${y}h2v2h-2z`);
  }
  return parts.join("");
}

/** Stepped pyramid (ziggurat) silhouette centred on cx. */
export function zigguratPath(cx: number, baseY: number, baseW: number, height: number, steps: number): string {
  const stepH = height / steps;
  const inset = (baseW * 0.34) / steps;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i < steps; i++) {
    const y0 = baseY - i * stepH;
    const y1 = y0 - stepH;
    const lx = cx - baseW / 2 + inset * i;
    const rx = cx + baseW / 2 - inset * i;
    left.push(`${i === 0 ? "M" : "H"}${f(lx)}${i === 0 ? ` ${f(y0)}` : ""}V${f(y1)}`);
    right.unshift(`H${f(rx)}V${f(y0)}`);
  }
  const topInset = inset * (steps - 1);
  return `${left.join("")}H${f(cx + baseW / 2 - topInset)}${right.join("")}Z`;
}

/** Tall tapered obelisk with a pyramidion tip. */
export function obeliskPath(cx: number, baseY: number, baseW: number, height: number): string {
  const topW = baseW * 0.55;
  const tipH = baseW * 0.9;
  const shaftTop = baseY - height + tipH;
  return (
    `M${f(cx - baseW / 2)} ${baseY}L${f(cx - topW / 2)} ${f(shaftTop)}L${f(cx)} ${f(baseY - height)}` +
    `L${f(cx + topW / 2)} ${f(shaftTop)}L${f(cx + baseW / 2)} ${baseY}Z`
  );
}

export function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

export function arcPath(cx: number, cy: number, r: number, fromDeg: number, toDeg: number): string {
  const a = polar(cx, cy, r, fromDeg);
  const b = polar(cx, cy, r, toDeg);
  const large = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
  return `M${f(a.x)} ${f(a.y)}A${r} ${r} 0 ${large} 1 ${f(b.x)} ${f(b.y)}`;
}
