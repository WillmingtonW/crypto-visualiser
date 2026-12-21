import type { Paint, Point } from "../utils/paint";

type Vertex = [x: number, y: number, z: number];

// Ethereum Foundation, Ethereum logo 2014 (CC BY 3.0), public/ethereum.svg.
// Lift the SVG's 256 × 417 coordinates into two open pyramids. The viewer
// looks down the Z axis at a slope of 1:2; undo that projection at the
// front and rear ridges so the neutral pose recovers the original split.
const ridge = (y: number, projected: number): Vertex => [0, y, 2 * (projected - y)];
const vertices: Vertex[] = [
  [0, 0, 0],
  [-127.962, 212.32, 0], ridge(212.32, 287.958), [127.962, 212.32, 0], ridge(212.32, 154.158),
  [0, 416.9066, 0],
  [-127.962, 236.5866, 0], ridge(236.5866, 312.1866), [128.037, 236.5866, 0],
  ridge(236.5866, 236.5866 - (212.32 - 154.158)),
];

// Winding faces the camera. The two darker internal faces are visible
// through the upper crystal, as in the Foundation's translucent mark.
const triangles = [
  [0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4],
  [5, 6, 7], [5, 7, 8], [5, 8, 9], [5, 9, 6],
  [1, 4, 2], [2, 4, 3],
];

export function crystalFaces(yaw: number) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const rotated = vertices.map(([x, y, z]): Vertex => [x * cos + z * sin, y, z * cos - x * sin]);
  const project = ([x, y, z]: Vertex): Point => [x, y + z / 2];
  return triangles.flatMap(([i, j, k], index) => {
    const a = rotated[i], b = rotated[j], c = rotated[k];
    const [ux, uy, uz] = b.map((n, axis) => n - a[axis]);
    const [vx, vy, vz] = c.map((n, axis) => n - a[axis]);
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nz - ny / 2 <= 0) return [];
    const light = (-0.65 * nx + 0.18 * ny + 0.74 * nz) / Math.hypot(nx, ny, nz);
    const value = index >= 8 ? (index === 8 ? 35 : 16) : 41 + 54 * light;
    return [{ points: [a, b, c].map(project), value }];
  });
}

export function crystal(p: Paint, time: number) {
  // A shallow turn around a fixed socket keeps the logo legible at all times.
  p.at(0, -295, () => {
    for (const { points, value } of crystalFaces(Math.sin(time * 0.48) * 0.235)) {
      const material = p.gradient(0, 417, `hsl(166 12% ${value + 6}%)`, `hsl(166 8% ${value - 4}%)`);
      p.polygon(points, material, "#ffffff60", 1.25);
    }
  }, 131 / 416.9066);
}
