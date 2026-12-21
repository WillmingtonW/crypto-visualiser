import type { Paint, Point } from "../utils/paint";
import { green, teal } from "./architecture";
import { PLOT_PITCH } from "./demoData";
import type { Layout } from "./district";
import { LIFE_PATHS, samplePath } from "./lifeSim";
import type { NightVehicle, NightWalker } from "./types";
import { illumination, type Pool } from "./weather";

function pedestrian(p: Paint, phase: number, umbrella: boolean, lit: boolean) {
  const stride = Math.sin(phase) * 2.8;
  const edge = lit ? "#EAFFF3" : "#ACC2C7";
  const coat = lit ? "#083F39" : "#050B10";
  p.oval(0, 0, 5, 1.9, "#030608BD");
  p.ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    const foot: Point = [s * stride, Math.min(0, s * Math.cos(phase) * 1.5)];
    p.line([[s, -6], foot], edge, 2.2);
    p.line([[s - 0.45, -6], [foot[0] - 0.45, foot[1]]], coat, 1.9);
  }
  p.polygon([[-2, -11], [0, -12], [2, -11], [2.5, -5], [-2.5, -5]], coat, edge, 0.8);
  p.line([[2, -10], [2 - stride * 0.4, -7]], edge, 1.2);
  p.oval(0.3, -13, 2, 2.3, coat, edge, 0.85);
  if (umbrella) {
    p.rect(1.8, -16, 0.8, 7, edge);
    p.oval(0, -15, 6.5, 2, coat);
    p.polygon([[-6.5, -15], [-4, -18], [0, -19.5], [4, -18], [6.5, -15], [0, -14]], lit ? "#1AC997" : "#14252D", edge, 0.9);
    p.line([[0, -19], [-2, -15], [1, -15]], "#618184", 0.85);
  }
}

function car(p: Paint, v: NightVehicle, rise: number, toward: number, lit: boolean) {
  const edge = lit ? "#C0FFF3" : "#99B6BE";
  const paint = lit ? "#3BA793" : "#445861";
  const ink = "#060D12";
  const lamp = v.tint === "green" ? green : teal;
  const pt = (x: number, y: number, z = 0): Point => [x - y, (x + y) * rise * toward / 100 - z];
  const deck = (l: number, w: number, z: number) => [pt(-l, -w, z), pt(l, -w, z), pt(l, w, z), pt(-l, w, z)];
  p.oval(1, 1, 17, 7, "#05080BC7");
  const beam = p.ctx.createLinearGradient(...pt(11, 0), ...pt(44, 0));
  beam.addColorStop(0, "#D0FFF768");
  beam.addColorStop(1, "#D0FFF700");
  p.polygon([pt(10, -4), pt(44, -12), pt(44, 12), pt(10, 4)], beam);
  for (const x of [-7, 7]) {
    p.oval(...pt(x, toward * 5, 2), 2.4, 3, ink, "#536771");
  }
  const a = toward * 12, b = toward * 5;
  p.polygon([pt(-a, b, 2), pt(a, b, 2), pt(a, -b, 2), pt(a, -b, 7), pt(a, b, 7), pt(-a, b, 7)], ink, "#607378");
  p.polygon(deck(12, 5, 7), paint, edge, 0.9);
  p.polygon([pt(-8, b, 7), pt(8, b, 7), pt(5, b * 0.7, 11), pt(-5, b * 0.7, 11)], ink, edge, 0.6);
  p.polygon([pt(a * 0.7, b, 7), pt(a * 0.7, -b, 7), pt(a * 0.4, -b * 0.7, 11), pt(a * 0.4, b * 0.7, 11)], "#10232A");
  p.polygon(deck(5, 3.5, 11), paint, edge, 0.8);
  for (const side of [-1, 1]) {
    p.beacon(...pt(a, side * 3.5, 5), toward > 0 ? "#E3FFF6" : lamp, 1.25);
  }
}

export function traffic(camera: Layout, walkers: NightWalker[], vehicles: NightVehicle[], pools: Pool[], focus: number) {
  return [...walkers, ...vehicles].map(actor => {
    const { pathIndex, t } = actor;
    const path = LIFE_PATHS[pathIndex];
    const pos = samplePath(path, t, "lane" in actor ? actor.lane : 0);
    const [x, y] = camera.project(pos.x / PLOT_PITCH, pos.y / PLOT_PITCH);
    const dx = path[1].x - path[0].x, dy = path[1].y - path[0].y;
    const light = illumination(x, y, pools);
    const streetLight = (1 + Math.cos((pos.x + pos.y) * Math.PI * 2 / PLOT_PITCH)) / 2;
    const fade = Math.min(1, t * 9, (1 - t) * 9);
    return {
      y,
      draw(p: Paint) {
        p.at(x, y, () => {
          const size = "lane" in actor && actor.lane > 0 ? 1 : 1.15;
          p.ctx.scale(Math.sign(dx - dy) * size, size);
          function draw(lit: boolean, alpha: number) {
            p.ctx.globalAlpha = fade * alpha;
            if ("lane" in actor) pedestrian(p, t * 485, actor.lane < 0, lit);
            else car(p, actor, camera.rise, Math.sign(dx + dy), lit);
          }
          if (light < 1) draw(false, (0.32 + streetLight * 0.65) * (1 - focus * 0.76));
          if (light > 0) draw(true, light);
        });
      },
    };
  }).sort((a, b) => a.y - b.y);
}
