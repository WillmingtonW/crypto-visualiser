import { between, type Campus, copper, type Point, teal } from "./campus";
import { Paint } from "../utils/paint";

function walker(p: Paint, point: Point, phase: number, color: string) {
  const stride = Math.sin(phase * 6) * 2.2;
  p.at(...point, () => {
    p.oval(1, 0, 4, 1.6, "#000B");
    p.line([[-stride, 0], [0, -4], [stride, 0]], "#829FA9", 1.5);
    const y = -9 + Math.abs(stride) * 0.38;
    p.line([[stride, y + 5], [0, y + 1], [-stride, y + 5]], color, 1.3);
    p.rect(-1.65, y, 3.3, 5.5, color);
    p.oval(0, y - 1.8, 1.7, 1.8, "#ECD4B1");
  });
}

function packet(p: Paint, a: Point, b: Point, t: number) {
  if (t >= 1) return;
  const head = between(a, b, t);
  p.ctx.save();
  p.ctx.globalAlpha = Math.min(1, t * 8, (1 - t) * 8);
  p.line([between(a, b, t - 0.09), head], "#00C9A75C", 3);
  p.line([between(a, b, t - 0.05), head], "#8FFFF2", 1.6);
  p.beacon(...head, "#70FFE7", 2.6);
  p.ctx.restore();
}

export function drawMotion(ctx: CanvasRenderingContext2D, campus: Campus, time: number) {
  const p = new Paint(ctx);
  const colors = ["#B8F1E8", "#42E7CB", "#F4F9F8", copper];
  const { positions } = campus;
  for (const [i, pt] of positions.entries()) {
    const next = positions[(i + 1) % positions.length];
    // On the vertical links the nearer lab hides the far end of the bridge.
    const vertical = pt[0] === next[0];
    const hidden = campus.portrait ? 0.45 : 0.60;
    const start = between(pt, next, vertical && pt[1] > 0 ? hidden : 0.32);
    const end = between(pt, next, vertical && pt[1] < 0 ? 1 - hidden : 0.68);
    packet(p, start, end, (time * 0.41 + i * 1.95) % 5);
    const t = (1 + Math.sin(time * 0.16 + i * 5)) / 2;
    if (!vertical || campus.portrait) walker(p, between(start, end, t), time + i, colors[i % 3]);

    // Keep pedestrians clear of the hub's silhouette on the two rear spokes.
    if (i <= 1) continue;
    const length = Math.hypot(...pt);
    const front = i === 4 || i === 5;
    const a = between([0, 0], pt, campus.portrait && !front ? 0.55 : 0.42);
    const b = between([0, 0], pt, front ? 0.59 : campus.portrait ? 0.69 : 0.78);
    packet(p, b, a, (time * 0.55 + i * 1.7) % 4);
    for (const side of [-1, 1]) {
      const progress = (time * 12 / length + i * 0.43 + side * 0.14) % 0.76;
      const [x, y] = between(a, b, Math.abs(progress - 0.38) / 0.38);
      walker(p, [x + side * 11 * pt[1] / length, y - side * 11 * pt[0] / length],
        time + side * i, colors[(i + side) % colors.length]);
    }
  }
  for (const direction of [-1, 1]) {
    walker(p, [108 * Math.sin(time * 0.14) * direction, 76 + 4 * direction], time, colors[direction + 1]);
  }
  const pulse = (Math.sin(time * 1.7) + 1) / 2;
  p.glow(0, -141, 12 + 18 * pulse, teal + "88", 0.55);
  p.oval(0, -141, 8, 4, "#73F6DD");
  p.beacon(25 * Math.cos(time * 0.75), -141 + 12 * Math.sin(time * 0.75), "#99FFEE", 1.65);
}
