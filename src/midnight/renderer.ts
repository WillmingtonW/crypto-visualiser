import { Paint } from "../bittensor/paint";
import { green, plaza, teal, tower } from "./architecture";
import { districtLayout, plotFor, type Plot } from "./district";
import { streets } from "./streets";
import { traffic } from "./traffic";
import type { DustParticle, NightDistrictBuilding, NightVehicle, NightWalker } from "./types";
import { isLogoRevealed, rainClearedFor } from "./uncover";
import { drawRain, poolFor } from "./weather";

interface Frame {
  nowMs: number;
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

function drawCore(p: Paint, plot: Plot, lit: boolean, frame: Frame) {
  const { building, h } = plot;
  const { logoImage, uncoveredIds } = frame;
  if (building.isPlaza && logoImage) {
    p.ctx.globalAlpha = isLogoRevealed(uncoveredIds, building.id) ? 1 : lit ? 0.28 : 0.12;
    p.ctx.drawImage(logoImage, -27, -64, 54, 54);
    p.ctx.globalAlpha = 1;
  }
  if (building.hasNightCore) {
    const y = building.isPlaza ? -67 : -h - 7;
    p.glow(0, y, lit ? 24 : 15, lit ? "#00C9A7BE" : "#00C9A779");
    p.oval(0, y, 3.6, 3.6, "#064542", teal, 1.2);
    p.oval(0, y, 1.7, 1.7, "#A0FFF0");
  }
  if (!lit && building.block.disclosure === "shielded") {
    p.oval(0, 5, 5.7, 5.7, "#1A1614", "#E07A3ABF", 1.2);
    p.rect(-1, 3, 2, 4, "#CB8458");
  }
}

function drawDust(p: Paint, plots: Map<string, Plot>, frame: Frame) {
  p.ctx.fillStyle = green;
  for (const particle of frame.dust) {
    const plot = plots.get(particle.buildingId);
    if (!plot) continue;
    const theta = 6.28 * (particle.phase + particle.height * 0.65);
    const x = plot.x + Math.cos(theta) * (14 + particle.radius * 48);
    const y = plot.y - plot.h - 9 + Math.sin(theta) * 12;
    p.ctx.globalAlpha = 0.28 + particle.life * 0.52;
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
  const density = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const ctx = canvas.getContext("2d")!;
  const ground = bitmap(width, height, density);
  ground.ctx.translate(...origin);
  ground.ctx.scale(scale, scale);
  streets(ground, camera);
  const sprites = new Map<string, HTMLCanvasElement>();

  function sprite(plot: Plot, lit: boolean) {
    const { building } = plot;
    const key = `${building.id}-${lit}-${building.neonEdge}`;
    const cached = sprites.get(key);
    if (cached) return cached;
    const art = bitmap(168, 176, Math.max(1, density * scale));
    art.ctx.translate(84, 132);
    if (building.isPlaza) plaza(art, lit);
    else tower(art, plot, lit);
    sprites.set(key, art.ctx.canvas);
    return art.ctx.canvas;
  }

  // Snapshot changes update the cards and field without rebuilding scenery.
  return function snapshot(buildings: NightDistrictBuilding[]) {
    const plots = buildings.map(b => plotFor(camera, b)).sort((a, b) => a.y - b.y);
    const byId = new Map(plots.map(plot => [plot.building.id, plot]));
    const regions = plots.map(plot => plot.hit).reverse();

    function draw(frame: Frame) {
      const { uncoveredIds, hoveredId, selectedId } = frame;
      ctx.resetTransform();
      ctx.drawImage(ground.ctx.canvas, 0, 0, canvas.width, canvas.height);
      ctx.scale(density, density);
      ctx.translate(...origin);
      ctx.scale(scale, scale);
      const p = new Paint(ctx);
      const pools = [];
      for (const plot of plots) {
        const { x, y, building: { id } } = plot;
        if (!rainClearedFor(uncoveredIds, hoveredId, id)) continue;
        const strength = hoveredId === id ? 1 : selectedId === id ? 0.85 : 0.65;
        const pool = poolFor(plot, strength);
        pools.push(pool);
        ctx.globalAlpha = strength;
        p.glow(x, pool.y, pool.rx * 1.75, "#63EBD952", pool.ry / pool.rx);
        p.glow(x, y + 8, pool.rx * 1.35, "#54F5DCCB", 0.56);
        p.glow(x, y + 43, 14, "#80EDDD53", 2.9);
        ctx.globalAlpha = 1;
      }
      const actors = traffic(camera, frame.walkers, frame.vehicles, pools);
      let next = 0;
      for (const plot of plots) {
        while (next < actors.length && actors[next].y < plot.y) actors[next++].draw(p);
        const lit = rainClearedFor(uncoveredIds, hoveredId, plot.building.id);
        p.at(plot.x, plot.y, () => {
          ctx.drawImage(sprite(plot, lit), -84, -132, 168, 176);
          drawCore(p, plot, lit, frame);
        });
      }
      while (next < actors.length) actors[next++].draw(p);
      drawDust(p, byId, frame);
      ctx.translate(-origin[0] / scale, -origin[1] / scale);
      const screenPools = pools.map(pool => ({
        ...pool, x: pool.x + origin[0] / scale, y: pool.y + origin[1] / scale,
      }));
      drawRain(p, width / scale, height / scale, frame.nowMs, screenPools);
    }
    return { regions, draw };
  };
}
