import type { Paint, Point } from "../utils/paint";

type Vertex = [x: number, y: number, z: number];

// Ethereum Foundation, Ethereum logo 2014 (CC BY 3.0), public/ethereum.svg.
// Keep the SVG's front elevation. Give the ridge real depth on both sides
// of the axis rather than projecting an internal plane through the mark.
const radius = 127.962;
const secondsPerTurn = 32;
const markHeight = 416.9066;
// Chamber-filling size was too dominant; keep the mark at 70% and hover it.
export const logoScale = 0.7;
const hoverPeriod = 3.8;
const hoverShare = 0.03;

export function logoBob(time: number, height: number) {
  return Math.sin(time * 2 * Math.PI / hoverPeriod) * height * hoverShare;
}

const vertices: Vertex[] = [
  [0, 0, 0],
  [-radius, 212.32, 0], [0, 154.158, 76], [radius, 212.32, 0], [0, 154.158, -76],
  [0, 287.958, 0],
  [-radius, 236.5866, 0], [0, 312.1866, 52], [radius, 236.5866, 0], [0, 312.1866, -52],
  [0, 416.9066, 0],
];

const upper = [
  [0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4],
  [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1],
];
// The V-shaped lower rim folds inward. Each half has its own top face.
const left = [[10, 6, 7], [10, 9, 6], [6, 9, 7]];
const right = [[10, 7, 8], [10, 8, 9], [8, 7, 9]];
const fromLeft = [...right, ...upper, ...left];
const fromRight = [...left, ...upper, ...right];

export function crystalFaces(time: number) {
  const yaw = time * 2 * Math.PI / secondsPerTurn;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const rotated = vertices.map(([x, y, z]): Vertex => [x * cos + z * sin, y, z * cos - x * sin]);
  // At oblique angles the near wing can hide the tip above the gap.
  const triangles = sin > 0 ? fromLeft : fromRight;
  return triangles.flatMap(([i, j, k]) => {
    const a = rotated[i], b = rotated[j], c = rotated[k];
    const [ux, uy, uz] = b.map((n, axis) => n - a[axis]);
    const [vx, vy, vz] = c.map((n, axis) => n - a[axis]);
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nz <= 1e-8) return [];
    // Stationary key light. The two recessed faces under the upper solid
    // receive only reflected light, keeping the V-shaped split in shadow.
    const light = (-0.6 * nx - 0.52 * ny + 0.61 * nz) / Math.hypot(nx, ny, nz);
    const recessed = i === 6 || i === 8;
    const value = recessed ? 20 + 16 * light : 45 + 46 * light;
    const points = [a, b, c].map(([x, y]): Point => [x, y]);
    return [{ points, value }];
  });
}

export function crystal(p: Paint, time: number) {
  const { width, height } = p.ctx.canvas;
  p.ctx.clearRect(0, 0, width, height);
  const scale = (height / markHeight) * logoScale;
  const restY = (height - markHeight * scale) / 2;
  p.at(width / 2, restY + logoBob(time, height), () => {
    for (const { points, value } of crystalFaces(time)) {
      const material = `hsl(166 10% ${value}%)`;
      // Extend each opaque fill across subpixel seams, without a wire outline.
      p.polygon(points, material, material, 1);
    }
  }, scale);
}
