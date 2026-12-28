import { DONATION_GLOW } from "../config/donationImpact";
import { Paint } from "../utils/paint";
import { green, plaza, teal, tower } from "./architecture";
import { districtLayout, plotFor, type Plot } from "./district";
import { createSpotlight } from "./spotlight";
import { streets } from "./streets";
import { traffic } from "./traffic";
import type { DustParticle, NightDistrictBuilding, NightVehicle, NightWalker } from "./types";
import { drawRain, poolFor, type Pool } from "./weather";

interface Frame {
  nowMs: number;
  reducedMotion: boolean;
  dust: DustParticle[];
  walkers: NightWalker[];
  vehicles: NightVehicle[];
  hoveredId: string | null;
  logoImage: CanvasImageSource | null;
  donationId?: string | null;
}

function bitmap(width: number, height: number, density: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / width, canvas.height / height);
  return new Paint(ctx);
}

function drawCore(p: Paint, plot: Plot, light: number, frame: Frame) {
  const { building, h } = plot;
  const { logoImage } = frame;
  const ambient = 0.18 + 0.82 * light;
  if (building.isPlaza && logoImage) {
    p.ctx.globalAlpha = 0.22 + 0.78 * light;
    p.ctx.drawImage(logoImage, -27, -64, 54, 54);
    if (light > 0) {
      p.ctx.globalAlpha = light * 0.55;
      p.ctx.globalCompositeOperation = "lighter";
      p.ctx.drawImage(logoImage, -27, -64, 54, 54);
      p.ctx.globalCompositeOperation = "source-over";
    }
  }
  p.ctx.globalAlpha = ambient;
  if (building.hasNightCore) {
    const y = building.isPlaza ? -67 : -h - 7;
    p.glow(0, y, 15 + light * 16, "#00C9A779");
    p.oval(0, y, 3.6, 3.6, "#064542", teal, 1.2);
    p.oval(0, y, 1.7, 1.7, "#A0FFF0");
  }
  if (building.block.disclosure === "shielded") {
    p.ctx.globalAlpha = (1 - light) * ambient;
    p.oval(0, 5, 5.7, 5.7, "#1A1614", "#E07A3ABF", 1.2);
    p.rect(-1, 3, 2, 4, "#CB8458");
  }
}

function drawDust(p: Paint, plots: Map<string, Plot>, frame: Frame, weights: ReadonlyMap<string, number>) {
  p.ctx.fillStyle = green;
  for (const particle of frame.dust) {
    const plot = plots.get(particle.buildingId);
    if (!plot) continue;
    const theta = 6.28 * (particle.phase + particle.height * 0.65);
    const x = plot.x + Math.cos(theta) * (14 + particle.radius * 48);
    const y = plot.y - plot.h - 9 + Math.sin(theta) * 12;
    const light = weights.get(particle.buildingId) ?? 0;
    p.ctx.globalAlpha = (0.28 + particle.life * 0.52) * (0.14 + light);
    const size = particle.size * 0.92;
    p.ctx.fillRect(x, y, size, size);
  }
  p.ctx.globalAlpha = 1;
}

/** Expanding rings around each NIGHT core. Radius and strength follow regenerating DUST. */
function drawDustRings(
  p: Paint,
  plots: Map<string, Plot>,
  frame: Frame,
  weights: ReadonlyMap<string, number>,
) {
  const lifeById = new Map<string, { sum: number; n: number }>();
  for (const particle of frame.dust) {
    const row = lifeById.get(particle.buildingId) ?? { sum: 0, n: 0 };
    row.sum += particle.life;
    row.n += 1;
    lifeById.set(particle.buildingId, row);
  }
  const ctx = p.ctx;
  ctx.save();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = green;
  for (const plot of plots.values()) {
    if (!plot.building.hasNightCore) continue;
    const dust = plot.building.block.dustLevel;
    const lifeRow = lifeById.get(plot.building.id);
    const life = lifeRow && lifeRow.n ? lifeRow.sum / lifeRow.n : dust;
    const light = Math.max(0.5, weights.get(plot.building.id) ?? 0);
    const coreY = plot.y + (plot.building.isPlaza ? -67 : -plot.h - 7);
    for (let ring = 0; ring < 2; ring++) {
      const phase = ((frame.reducedMotion ? 0.35 : frame.nowMs / 2600) + ring * 0.5 + (plot.building.seed % 97) / 97) % 1;
      const radius = 12 + dust * 20 + life * 12 + phase * (16 + life * 38);
      ctx.globalAlpha = (0.28 + dust * 0.55) * (1 - phase * 0.7) * light;
      ctx.beginPath();
      ctx.ellipse(plot.x, coreY, radius, radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Cache the streets and each building separately so traffic can pass behind
 * the next facade. Only the highlighted variant of a visited plot costs extra. */
export function createNightDistrict(canvas: HTMLCanvasElement, width: number, height: number) {
  const camera = districtLayout(width, height);
  const { scale, origin } = camera;
  const density = Math.min(2, Math.max(1.4, window.devicePixelRatio || 1));
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const ctx = canvas.getContext("2d")!;
  const shadow = "#050B11B0";
  const ground = bitmap(width, height, density);
  ground.ctx.translate(...origin);
  ground.ctx.scale(scale, scale);
  streets(ground, camera);
  // The unlit district is permanent, including the very first frame.
  ground.ctx.resetTransform();
  ground.rect(0, 0, ground.ctx.canvas.width, ground.ctx.canvas.height, shadow);
  const sprites = new Map<string, HTMLCanvasElement>();
  const spotlight = createSpotlight();

  function sprite(plot: Plot, variant: "dim" | "lit") {
    const { building } = plot;
    const key = `${building.id}-${variant}-${building.neonEdge}`;
    const cached = sprites.get(key);
    if (cached) return cached;
    const art = bitmap(168, 176, Math.max(1, density * scale));
    art.ctx.translate(84, 132);
    if (building.isPlaza) plaza(art, variant === "lit");
    else tower(art, plot, variant === "lit");
    if (variant === "dim") {
      // Tint only opaque architecture. A circular cut-out would also restore
      // neighbouring rooftops, especially in the tightly projected back row.
      art.ctx.globalCompositeOperation = "source-atop";
      art.rect(-84, -132, 168, 176, shadow);
    }
    sprites.set(key, art.ctx.canvas);
    return art.ctx.canvas;
  }

  // Snapshot changes update the cards and field without rebuilding scenery.
  return function snapshot(buildings: NightDistrictBuilding[]) {
    const plots = buildings.map(b => plotFor(camera, b)).sort((a, b) => a.y - b.y);
    const byId = new Map(plots.map(plot => [plot.building.id, plot]));
    const regions = plots.map(plot => plot.hit).reverse();

    function draw(frame: Frame) {
      const weights = spotlight(frame.hoveredId, frame.nowMs, frame.reducedMotion);
      ctx.resetTransform();
      ctx.drawImage(ground.ctx.canvas, 0, 0, canvas.width, canvas.height);
      ctx.scale(density, density);
      ctx.translate(...origin);
      ctx.scale(scale, scale);
      const p = new Paint(ctx);
      const pools: Pool[] = [];
      for (const [id, strength] of weights) {
        const plot = byId.get(id);
        if (!plot) continue;
        const { x, y } = plot;
        const pool = poolFor(plot, strength);
        pools.push(pool);
        ctx.save();
        ctx.globalAlpha = strength;
        ctx.globalCompositeOperation = "screen";
        p.glow(x, pool.y, pool.rx * 1.55, "#00CCAA93", pool.ry / pool.rx);
        p.glow(x, y + 7, pool.rx * 1.22, "#67FFB9EB", 0.55);
        p.glow(x, y + 33, 11, "#74FFE399", 3.6);
        ctx.restore();
      }
      // The light catches drops in the open street, never over another facade.
      const ambientRain = drawRain(p, camera, frame.nowMs, pools);
      const actors = traffic(camera, frame.walkers, frame.vehicles, pools);
      let next = 0;
      for (const plot of plots) {
        while (next < actors.length && actors[next].y < plot.y) actors[next++].draw(p);
        const light = weights.get(plot.building.id) ?? 0;
        p.at(plot.x, plot.y, () => {
          if (light < 1) ctx.drawImage(sprite(plot, "dim"), -84, -132, 168, 176);
          if (light > 0) {
            ctx.globalAlpha = light;
            ctx.drawImage(sprite(plot, "lit"), -84, -132, 168, 176);
          }
          drawCore(p, plot, light, frame);
        });
      }
      while (next < actors.length) actors[next++].draw(p);
      drawDustRings(p, byId, frame, weights);
      drawDust(p, byId, frame, weights);
      ambientRain();
      const donationId = frame.donationId ?? null;
      if (donationId) {
        const plot = byId.get(donationId);
        if (plot) {
          ctx.save();
          ctx.strokeStyle = DONATION_GLOW.midnight;
          ctx.lineWidth = 2.4;
          ctx.shadowColor = DONATION_GLOW.midnight;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.ellipse(plot.x, plot.y, 30, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    return { regions, draw };
  };
}
