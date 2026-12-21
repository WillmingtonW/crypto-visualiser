import { describe, expect, it } from "vitest";
import { activity, copper, green, labs, layout, towerHeight, target, teal } from "./hub";
import { crystalFaces } from "./crystal";

describe("Beacon Hub demo", () => {
  it("projects the original six facets, including both edges of the split", () => {
    const faces = crystalFaces(0);
    expect(faces).toHaveLength(6);
    expect(faces[0].points).toEqual([[0, 0], [0, 287.958], [-127.962, 212.32]]);
    expect(faces[2].points[0]).toEqual([0, 416.9066]);
    expect(faces[2].points[1]).toEqual([-127.962, 236.5866]);
    // A common projection for the two square rims rounds the split by <0.04 SVG units.
    expect(faces[2].points[2][1]).toBeCloseTo(312.1866, 1);
    expect(faces[4].points[1]).toEqual([0, 154.158]);
  });

  it("spins uniformly around the fixed tips without moving the rim off centre", () => {
    for (let second = 0; second <= 32; second++) {
      const faces = crystalFaces(second);
      const points = faces.flatMap(face => face.points);
      expect(points.some(([x, y]) => x === 0 && y === 0)).toBe(true);
      expect(points.some(([x, y]) => x === 0 && y === 416.9066)).toBe(true);
      const xs = points.map(([x]) => x);
      expect(Math.min(...xs)).toBeCloseTo(-Math.max(...xs));
      // Follow the same two perpendicular radii even when a side face turns away.
      const [left, , front] = faces[faces.length - 2].points;
      const angle = second * Math.PI / 16;
      expect(left[0]).toBeCloseTo(-127.962 * Math.cos(angle));
      expect(front[0]).toBeCloseTo(127.962 * Math.sin(angle));
    }
  });

  it("varies each workload and maps relative activity to size and light", () => {
    const samples = labs.flatMap((_, i) => {
      const series = Array.from({ length: 32 }, (_, tick) => activity(i, tick));
      expect(new Set(series.map(s => s.score)).size).toBeGreaterThan(1);
      return series;
    }).sort((a, b) => a.score - b.score);
    expect(new Set(samples.map(s => s.label))).toEqual(new Set(["High", "Steady", "Low"]));
    for (const [i, { score, color, size }] of samples.entries()) {
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
      expect(color).toBe(score >= 82 ? green : score >= 50 ? teal : copper);
      if (i && samples[i - 1].score < score) expect(size).toBeGreaterThan(samples[i - 1].size);
    }
  });

  it.each([[1920, 1130], [1440, 830], [1024, 669], [768, 925], [390, 710], [320, 434], [844, 319]])(
    "fits the logo, labs and tap targets in a %i × %i stage", (width, height) => {
      const { scale, positions, origin } = layout(width, height);
      expect(origin[1] - towerHeight * scale).toBeGreaterThan(0);
      expect(positions).toHaveLength(labs.length);
      const box = target(scale, true);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      for (const [i, [x, y]] of positions.entries()) {
        const left = origin[0] + x * scale - box.width / 2;
        const top = origin[1] + y * scale - box.top;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + box.width).toBeLessThanOrEqual(width);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(top + box.height + 30).toBeLessThanOrEqual(height);
        for (const [u, v] of positions.slice(i + 1)) {
          expect(Math.abs(x - u) * scale > box.width || Math.abs(y - v) * scale > box.height).toBe(true);
        }
      }
    },
  );
});
