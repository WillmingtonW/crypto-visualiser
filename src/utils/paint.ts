export type Point = [number, number];

export function between([x, y]: Point, [u, v]: Point, t: number): Point {
  return [x + t * (u - x), y + t * (v - y)];
}

type Ink = string | CanvasGradient;

export const roof = "#34464F";
export const rim = "#76949E";
export const dark = "#0A1219";
export const glass = "#10232D";
export const steel = "#202E38";

/** Projected footprints, back to front. The straight front face is the inlay plane. */
export function footprint(w: number, d: number, y = 0, cut = 0.45): Point[] {
  return [
    [-w, y], [-w * cut, y - d], [w * cut, y - d], [w, y],
    [w * cut, y + d], [-w * cut, y + d],
  ];
}

/** Drawing primitives shared by the cached scenery and the transparent motion layer. */
export class Paint {
  private seed = 273;

  constructor(readonly ctx: CanvasRenderingContext2D) {
    ctx.lineJoin = "round";
  }

  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  at(x: number, y: number, draw: () => void, scale = 1) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.scale(scale, scale);
    draw();
    this.ctx.restore();
  }

  rect(x: number, y: number, w: number, h: number, ink: Ink) {
    this.ctx.fillStyle = ink;
    this.ctx.fillRect(x, y, w, h);
  }

  gradient(y: number, end: number, from: string, to: string) {
    const grad = this.ctx.createLinearGradient(0, y, 0, end);
    grad.addColorStop(0, from);
    grad.addColorStop(1, to);
    return grad;
  }

  private path(points: Point[]) {
    this.ctx.beginPath();
    for (const [x, y] of points) this.ctx.lineTo(x, y);
  }

  line(points: Point[], ink: Ink, width = 1) {
    this.path(points);
    this.ctx.strokeStyle = ink;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
  }

  polygon(points: Point[], fill: Ink, edge?: Ink, width = 1) {
    this.path(points);
    this.ctx.closePath();
    this.ctx.fillStyle = fill;
    this.ctx.fill();
    if (edge) {
      this.ctx.strokeStyle = edge;
      this.ctx.lineWidth = width;
      this.ctx.stroke();
    }
  }

  oval(x: number, y: number, w: number, d: number, fill: Ink, edge?: Ink, width = 1) {
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, w, d, 0, 0, Math.PI * 2);
    this.ctx.fillStyle = fill;
    this.ctx.fill();
    if (edge) {
      this.ctx.strokeStyle = edge;
      this.ctx.lineWidth = width;
      this.ctx.stroke();
    }
  }

  glow(x: number, y: number, r: number, color: string, ratio = 1) {
    const grad = this.ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "transparent");
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.scale(1, ratio);
    this.rect(-r, -r, r * 2, r * 2, grad);
    this.ctx.restore();
  }

  beacon(x: number, y: number, color: string, r = 1.5) {
    this.glow(x, y, r * 7, color + "7D");
    this.oval(x, y, r, r, color);
    this.oval(x, y, r * 0.45, r * 0.45, "#EFFFFF");
  }

  /** Extrude a footprint; optional glazing gets independent mullions per face. */
  block(w: number, d: number, base: number, height: number, top: Ink, side: Ink,
        edge: Ink, cut = 0.45, windows?: string) {
    const points = footprint(w, d, base - height, cut);
    const front = [points[0], points[5], points[4], points[3]];
    for (let i = 0; i < front.length - 1; i++) {
      const a = front[i], b = front[i + 1];
      if (a[0] === b[0]) continue;
      const face: Point[] = [a, b, [b[0], b[1] + height], [a[0], a[1] + height]];
      this.polygon(face, side);
      this.polygon(face, ["#BCE2FF10", "#00000008", "#01040C59"][i], "#09131BAC", 0.65);
      if (windows) {
        const n = Math.ceil((b[0] - a[0]) / 5);
        for (let j = 0; j < n; j++) {
          const [x, y] = between(a, b, (j + 0.5) / n);
          const tone = this.random();
          const light = tone < 0.14 ? "#C0E7EF9F" : windows + (tone < 0.37 ? "88" : "26");
          this.rect(x - 1.35, y + 1.5, 2.7, height - 3, light);
        }
      }
    }
    this.polygon(points, top, edge, 0.85);
  }
}
