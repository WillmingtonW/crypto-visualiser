import type { Paint, Point } from "../utils/paint";

type Vertex = [x: number, y: number, z: number];

// Ethereum Foundation, Ethereum logo 2014 (CC BY 3.0), public/ethereum.svg.
// The SVG's inner dark edge is inset. Using it as the back of the solid
// would put the centre of the rim off-axis. Both rims are centred squares.
const radius = 127.962;
const upper = 212.32;
const lower = 236.5866;
const slope = (287.958 - upper) / radius;
const secondsPerTurn = 32;

function ring(y: number): Vertex[] {
  return [[-radius, y, 0], [0, y, radius], [radius, y, 0], [0, y, -radius]];
}

const vertices: Vertex[] = [
  [0, 0, 0], ...ring(upper),
  [0, 416.9066, 0], ...ring(lower),
];

// Winding faces the camera. The two darker internal faces are visible
// through the upper crystal, as in the Foundation's translucent mark.
const triangles = [
  [0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4],
  [5, 6, 7], [5, 7, 8], [5, 8, 9], [5, 9, 6],
  [1, 4, 2], [3, 2, 4],
];

export function crystalFaces(time: number) {
  const yaw = time * 2 * Math.PI / secondsPerTurn;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const rotated = vertices.map(([x, y, z]): Vertex => [x * cos + z * sin, y, z * cos - x * sin]);
  return triangles.flatMap(([i, j, k], index) => {
    const a = rotated[i], b = rotated[j], c = rotated[k];
    const [ux, uy, uz] = b.map((n, axis) => n - a[axis]);
    const [vx, vy, vz] = c.map((n, axis) => n - a[axis]);
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nz - ny * slope <= 0) return [];
    const light = (-0.65 * nx + 0.18 * ny + 0.74 * nz) / Math.hypot(nx, ny, nz);
    const inside = index >= 8;
    const value = inside ? 25.5 - 9.5 * a[0] / radius : 41 + 54 * light;
    const project = ([x, y, z]: Vertex): Point => {
      const depth = inside && z < 0 ? (upper - 154.158) / radius : slope;
      return [x, y + z * depth];
    };
    return [{ points: [a, b, c].map(project), value }];
  });
}

export function crystal(p: Paint, time: number) {
  p.at(0, -295, () => {
    for (const { points, value } of crystalFaces(time)) {
      const material = p.gradient(0, 417, `hsl(166 12% ${value + 6}%)`, `hsl(166 8% ${value - 4}%)`);
      p.polygon(points, material, "#ffffff60", 1.25);
    }
  }, 131 / 416.9066);
}
