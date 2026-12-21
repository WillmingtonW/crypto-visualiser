import { Paint } from "../utils/paint";
import { green, plaza, teal, tower } from "./architecture";
import { districtLayout, plotFor, type Plot } from "./district";
import { createSpotlight, spotlightTarget } from "./spotlight";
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
  uncoveredIds: ReadonlySet<string>;
  hoveredId: string | null;
  selectedId: string | null;
  logoImage: CanvasImageSource | null;
}

function bitmap(width: number, height: number, density: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / width, canvas.height / height);
  return new Paint(ctx);
}

function drawCore(p: Paint, plot: Plot, light: number, shade: number, frame: Frame) {
  const { building, h } = plot;
  const { logoImage } = frame;
  const ambient = 1 - 0.82 * shade;
  if (building.isPlaza && logoImage) {
    p.ctx.globalAlpha = (0.57 + light * 0.43) * ambient;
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

function drawDust(p: Paint, plots: Map<string, Plot>, frame: Frame, focus: number, weights: Map<string, number>) {
  p.ctx.fillStyle = green;
  for (const particle of frame.dust) {
    const plot = plots.get(particle.buildingId);
    if (!plot) continue;
    const theta = 6.28 * (particle.phase + particle.height * 0.65);
    const x = plot.x + Math.cos(theta) * (14 + particle.radius * 48);
    const y = plot.y - plot.h - 9 + Math.sin(theta) * 12;
    const light = weights.get(particle.buildingId) ?? 0;
    p.ctx.globalAlpha = (0.28 + particle.life * 0.52) * (1 - focus * 0.86 + light);
    const size = particle.size * 0.92;
    p.ctx.fillRect(x, y, size, size);
  }
  p.ctx.globalAlpha = 1;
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
  const ground = bitmap(width, height, density);
  ground.ctx.translate(...origin);
  ground.ctx.scale(scale, scale);
  streets(ground, camera);
  const sprites = new Map<string, HTMLCanvasElement>();
  const spotlight = createSpotlight();
  const shadow = "#050B11B0";

  function sprite(plot: Plot, variant: "normal" | "dim" | "lit") {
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
      const target = spotlightTarget(frame.hoveredId, frame.selectedId, frame.uncoveredIds);
      const { weights, focus } = spotlight(target, frame.nowMs, frame.reducedMotion);
      ctx.resetTransform();
      ctx.drawImage(ground.ctx.canvas, 0, 0, canvas.width, canvas.height);
      if (focus > 0) {
        ctx.globalAlpha = focus;
        ctx.fillStyle = shadow;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;
      }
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
      const ambientRain = drawRain(p, camera, frame.nowMs, pools, focus);
      const actors = traffic(camera, frame.walkers, frame.vehicles, pools, focus);
      let next = 0;
      for (const plot of plots) {
        while (next < actors.length && actors[next].y < plot.y) actors[next++].draw(p);
        const light = weights.get(plot.building.id) ?? 0;
        const shade = Math.max(0, focus - light);
        p.at(plot.x, plot.y, () => {
          // Crossfade cached sprites in depth order; the selected sprite is
          // never under a global scrim, even at the edges or above the halo.
          if (focus < 1) ctx.drawImage(sprite(plot, "normal"), -84, -132, 168, 176);
          if (shade > 0) {
            ctx.globalAlpha = shade / (1 - light);
            ctx.drawImage(sprite(plot, "dim"), -84, -132, 168, 176);
          }
          if (light > 0) {
            ctx.globalAlpha = light;
            ctx.drawImage(sprite(plot, "lit"), -84, -132, 168, 176);
          }
          drawCore(p, plot, light, shade, frame);
        });
      }
      while (next < actors.length) actors[next++].draw(p);
      drawDust(p, byId, frame, focus, weights);
      ambientRain();
    }
    return { regions, draw };
  };
}
