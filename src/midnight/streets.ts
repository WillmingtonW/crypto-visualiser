import type { Point } from "../bittensor/campus";
import { Paint } from "../bittensor/paint";
import { DISTRICT_COLS, DISTRICT_ROWS, PLAZA_COL, PLAZA_ROW } from "./demoData";
import type { Layout } from "./district";

function tree(p: Paint, x: number, y: number, size: number) {
  p.oval(x + 2, y, size + 2, size * 0.45, "#050A0CA6");
  p.rect(x - 0.8, y - size, 1.6, size, "#536562");
  for (let i = 0; i < 3; i++) {
    const w = size * (1 - i * 0.22);
    const foot = y - size * (0.5 + i * 0.6);
    const top = foot - 1.8 * w;
    p.polygon([[x - w, foot], [x, top], [x, foot + 2]], "#275049", "#51736C", 0.6);
    p.polygon([[x + w, foot], [x, top], [x, foot + 2]], "#0D2625", "#081B1B", 0.6);
  }
}

function lamp(p: Paint, x: number, y: number) {
  p.glow(x, y, 31, "#BCDCD541", 0.55);
  p.rect(x - 1, y - 16, 2.4, 16, "#080F11");
  p.rect(x, y - 16, 0.8, 16, "#819599");
  p.beacon(x, y - 16, "#B9DCD4", 1.6);
  p.glow(x, y + 4, 1.7, "#BADADC7A", 6);
}

function outerBlock(p: Paint) {
  if (p.random() < 0.38) {
    for (let i = 0; i < 13; i++) {
      const x = p.random() * 98 - 49;
      tree(p, x, (p.random() - 0.5) * (60 - Math.abs(x)), 5 + p.random() * 8);
    }
    return;
  }
  const w = 34 + p.random() * 25;
  const n = 1 + Math.floor(p.random() * 4);
  for (let j = 0; j < n; j++) {
    p.block(w, w * 0.46, -j * 11, 11, "#233038", "#0B161F", "#344854", 0.12, "#456365");
  }
  p.block(w * 0.53, w * 0.22, -n * 11, 6, "#1C2A33", "#0C1219", "#39494C", 0.08);
  if (p.random() > 0.7) {
    p.rect(-10, -n * 11 - 32, 1, 27, "#687477");
    p.beacon(-10, -n * 11 - 32, "#B97F50");
  }
}

export function streets(p: Paint, camera: Layout) {
  const { width, height, scale, project, origin, rise } = camera;
  const [left, top] = [-origin[0] / scale, -origin[1] / scale];
  const w = width / scale, h = height / scale;
  p.rect(left, top, w, h, "#0D0D0D");
  p.glow(0, 0, 800, "#203137AE", 0.68);
  // Draw through-roads once. Buildings, verges and light pools share this grid.
  const extent = Math.ceil(w / 300 + h / (3 * rise)) + 3;
  for (let i = -extent; i < extent; i++) {
    const a = i + 0.5;
    for (const road of [
      [project(a, -extent), project(a, extent)],
      [project(-extent, a), project(extent, a)],
    ]) {
      p.line(road, "#1A2429", 24);
      p.ctx.setLineDash([7, 12]);
      p.line(road, "#66818566", 1.15);
      p.ctx.setLineDash([]);
    }
  }
  const lots = [];
  for (let col = -extent; col < extent; col++) {
    for (let row = -extent; row < extent; row++) {
      const [x, y] = project(col, row);
      if (x < left - 100 || x > left + w + 100 || y < top - 90 || y > top + h + 100) continue;
      const local = col >= 0 && row >= 0 && col < DISTRICT_COLS && row < DISTRICT_ROWS;
      const plaza = col === PLAZA_COL && row === PLAZA_ROW;
      lots.push({ x, y, local, plaza, col, row });
    }
  }
  for (const { x, y, local, plaza, col, row } of lots.sort((a, b) => a.y - b.y)) {
    p.at(x, y, () => {
      const curb = (r: number): Point[] => {
        const d = r * rise / 100;
        return [[-r, -5], [-9, -d], [9, -d], [r, -5], [r, 5], [9, d], [-9, d], [-r, 5]];
      };
      p.polygon(curb(74), "#0D1418", local ? "#3D535A" : "#253034", 1.3);
      p.polygon(curb(69), local ? "#222E33" : "#151E22", "#364549");
      p.polygon(curb(60), "#131C20", "#0F171988");
      if (!local) {
        outerBlock(p);
        return;
      }
      if ((row + col) % 2 === 0) {
        // Pedestrian crossings on alternate intersections.
        for (const sign of [-1, 1]) {
          for (let i = 0; i < 6; i++) {
            const a = 60 + i * 3.1, b = rise * (a - 79) / 100;
            p.line([[sign * a, b], [sign * (a - 7), b + rise * 0.07]], "#84939380", 1.75);
          }
        }
      }
      if (!plaza) {
        const side = (row + col) % 2 ? 1 : -1;
        for (let i = 0; i < 3; i++) tree(p, side * (61 - i * 10), 1 + i * rise * 0.1, 4 + p.random() * 3.5);
        lamp(p, -side * 57, 9);
        p.oval(3, 4, 51, 25, "#04090EA8");
      }
    });
  }
  // Recede into graphite around the playable blocks, not a detached slab.
  const shade = p.ctx.createRadialGradient(0, 0, 95, 0, 0, 800);
  shade.addColorStop(0, "#0D0D0D00");
  shade.addColorStop(0.6, "#0D0D0D44");
  shade.addColorStop(1, "#0D0D0DC9");
  p.rect(left, top, w, h, shade);
}
