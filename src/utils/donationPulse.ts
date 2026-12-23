import { between, type Point } from "./paint";

/** A donation spark travels to a building, then that building holds the network glow. */
export function drawDonationPulse(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  progress: number,
  color: string,
): void {
  if (progress <= 0 || progress >= 1) return;
  const travel = Math.min(1, progress / 0.42);
  const glow = progress < 0.32 ? 0 : Math.min(1, (progress - 0.32) / 0.18);
  const fade = progress > 0.82 ? Math.max(0, (1 - progress) / 0.18) : 1;
  const head = between(from, to, travel);
  const pulse = 0.55 + 0.45 * Math.sin(progress * Math.PI * 8);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.35 * fade;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(head[0], head[1]);
  ctx.stroke();

  ctx.globalAlpha = fade;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(head[0], head[1], 5.5, 0, Math.PI * 2);
  ctx.fill();

  if (glow > 0) {
    const radius = 28 + pulse * 10;
    const halo = ctx.createRadialGradient(to[0], to[1] - 18, 4, to[0], to[1] - 18, radius);
    halo.addColorStop(0, color);
    halo.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.55 * glow * fade;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(to[0], to[1] - 10, radius, radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9 * glow * fade;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(to[0], to[1], 34, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
