import type { Paint } from "../utils/paint";
import type { Layout, Plot } from "./district";

export interface Pool {
  x: number;
  y: number;
  rx: number;
  ry: number;
  strength: number;
}

export function poolFor({ x, y, h, building }: Plot, strength: number): Pool {
  return { x, y: y - h / 2, rx: building.isPlaza ? 85 : 75, ry: h / 2 + 45, strength };
}

function distance(x: number, y: number, pool: Pool) {
  const dx = (x - pool.x) / pool.rx;
  const dy = (y - pool.y) / pool.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

export function illumination(x: number, y: number, pools: Pool[]) {
  let light = 0;
  for (const pool of pools) {
    light = Math.max(light, Math.min(1, (1.48 - distance(x, y, pool)) * 2) * pool.strength);
  }
  return Math.min(1, light);
}

// Only the penumbra catches the rain. A neighbouring halo must never
// reintroduce streaks into an already disclosed plot.
export function rainAlpha(x: number, y: number, pools: Pool[], ambient = 0.06) {
  let halo = 0, clearance = 1;
  for (const pool of pools) {
    const d = distance(x, y, pool);
    const core = Math.max(0, Math.min(1, (0.78 - d) * 5));
    clearance = Math.min(clearance, 1 - core * pool.strength);
    halo = Math.max(halo, Math.min(1, (1.5 - d) * 3.5, (d - 0.58) * 3) * pool.strength);
  }
  return (ambient + halo * 0.7) * clearance;
}

export function drawRain(p: Paint, camera: Layout, now: number, pools: Pool[], focus: number) {
  const { ctx } = p;
  const { scale, origin } = camera;
  const width = camera.width / scale, height = camera.height / scale;
  // Deterministic seeds from a fresh Paint each frame. Each drop wraps
  // independently without resetting the entire shower on a timer.
  const count = Math.min(1550, width * height / 725);
  ctx.save();
  ctx.strokeStyle = "#C9FCF2";
  ctx.lineWidth = Math.max(0.9, 0.48 / scale);
  const ambient = 0.05 - 0.042 * focus;
  const dark = new Path2D();
  for (let i = 0; i < count; i++) {
    const speed = 0.19 + p.random() * 0.21;
    const y = (p.random() * height + now * speed) % (height + 16) - 16 - origin[1] / scale;
    const x = p.random() * width - y * 0.115;
    const sx = (x + width) % width - origin[0] / scale;
    const len = speed * 39;
    const alpha = rainAlpha(sx, y + len / 2, pools, ambient);
    if (alpha === 0) continue;
    if (alpha === ambient) {
      dark.moveTo(sx, y);
      dark.lineTo(sx - len * 0.115, y + len);
      continue;
    }
    ctx.globalAlpha = alpha * speed * 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx - len * 0.115, y + len);
    ctx.stroke();
  }
  ctx.restore();
  return () => {
    ctx.save();
    ctx.strokeStyle = "#C9FCF2";
    ctx.lineWidth = Math.max(0.9, 0.48 / scale);
    ctx.globalAlpha = ambient;
    ctx.stroke(dark);
    ctx.restore();
  };
}
