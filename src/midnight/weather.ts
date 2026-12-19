import type { Paint } from "../bittensor/paint";
import type { Plot } from "./district";

export interface Pool {
  x: number;
  y: number;
  rx: number;
  ry: number;
  strength: number;
}

export function poolFor({ x, y, h, building }: Plot, strength: number): Pool {
  return { x, y: y - h / 2, rx: building.isPlaza ? 111 : 92, ry: h / 2 + 52, strength };
}

function distance(x: number, y: number, pool: Pool) {
  const dx = (x - pool.x) / pool.rx;
  const dy = (y - pool.y) / pool.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

export function illumination(x: number, y: number, pools: Pool[]) {
  let light = 0;
  for (const pool of pools) {
    light = Math.max(light, (1.75 - distance(x, y, pool)) * pool.strength);
  }
  return Math.min(1, light);
}

// Only the penumbra catches the rain. A neighbouring halo must never
// reintroduce streaks into an already disclosed plot.
export function rainAlpha(x: number, y: number, pools: Pool[]) {
  let halo = 0, clearance = 1;
  for (const pool of pools) {
    const d = distance(x, y, pool);
    if (d < 0.84) return 0;
    clearance = Math.min(clearance, (d - 0.84) * 4);
    halo = Math.max(halo, (1 - Math.abs(d - 1.21) * 2.2) * pool.strength);
  }
  return (0.063 + halo * 0.56) * clearance;
}

export function drawRain(p: Paint, width: number, height: number, now: number, pools: Pool[]) {
  const { ctx } = p;
  // Deterministic seeds from a fresh Paint each frame. Each drop wraps
  // independently without resetting the entire shower on a timer.
  const count = Math.min(1400, width * height / 850);
  ctx.save();
  ctx.strokeStyle = "#C9FCF2";
  ctx.lineWidth = 0.77;
  for (let i = 0; i < count; i++) {
    const speed = 0.19 + p.random() * 0.21;
    const y = (p.random() * height + now * speed) % (height + 16) - 16;
    const x = p.random() * width - y * 0.115;
    const sx = (x + width) % width;
    const len = speed * 35;
    const alpha = rainAlpha(sx, y + len / 2, pools);
    if (alpha === 0) continue;
    ctx.globalAlpha = alpha * speed * 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx - len * 0.115, y + len);
    ctx.stroke();
  }
  ctx.restore();
}
