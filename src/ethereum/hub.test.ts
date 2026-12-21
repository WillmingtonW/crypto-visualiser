import { describe, expect, it } from "vitest";
import { activity, copper, green, labs, layout, towerHeight, target, teal } from "./hub";
import { crystalFaces } from "./crystal";
import { streets } from "./district";

describe("Beacon Hub demo", () => {
  it("projects the original six facets, including both edges of the split", () => {
    const faces = crystalFaces(0);
    expect(faces).toHaveLength(6);
    expect(faces[0].points).toEqual([[0, 0], [0, 287.958], [-127.962, 212.32]]);
    expect(faces[2].points).toEqual([[0, 416.9066], [-127.962, 236.5866], [0, 312.1866]]);
    expect(faces[4].points[1]).toEqual([0, 154.158]);
    for (const angle of [-0.235, 0.235]) {
      const rotated = crystalFaces(angle);
      expect(rotated).toHaveLength(6);
      expect(rotated[2].points[0]).toEqual(faces[2].points[0]);
      expect(rotated[0].points[1][0]).not.toBe(0);
      expect(rotated[0].value).not.toBe(faces[0].value);
    }
  });

  it.each([true, false])("connects routes at shared intersections (portrait: %s)", portrait => {
    const { routes, junctions } = streets(portrait);
    for (const junction of junctions) {
      expect(routes.filter(route => route.includes(junction)).length).toBeGreaterThan(1);
    }
    const reached = new Set(routes[0]);
    for (let i = 0; i < routes.length; i++) {
      for (const route of routes) {
        if (route.some(point => reached.has(point))) route.forEach(point => reached.add(point));
      }
    }
    expect(routes.flat().every(point => reached.has(point))).toBe(true);
  });

  it.each([[390, 710], [1440, 830]])("keeps vehicles clear of lab foundations at %i × %i", (width, height) => {
    const { positions, portrait } = layout(width, height);
    for (const route of streets(portrait).routes) {
      for (const [i, [x, y]] of route.slice(1).entries()) {
        const [a, b] = route[i];
        // Project each plot centre onto the segment in units of the
        // foundation's half-width and depth, including lane clearance.
        const dx = (x - a) / 116, dy = (y - b) / 64;
        for (const [u, v] of positions) {
          const px = (u - a) / 116, py = (v - b) / 64;
          const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
          expect(Math.hypot(px - dx * t, py - dy * t), `plot ${u},${v}`).toBeGreaterThan(1);
        }
      }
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
