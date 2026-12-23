import { describe, expect, it } from "vitest";
import { logoMount } from "./architecture";
import { pulseState } from "./geometry";
import { activity, copper, green, labs, layout, towerHeight, towerScale, target, teal } from "./hub";
import { crystalFaces, logoBob, logoScale } from "./crystal";

describe("Beacon Hub demo", () => {
  it("releases the plaza nodes before fading them out and rebuilding the mesh", () => {
    expect(pulseState(0)).toEqual({ spread: 0, opacity: 1, links: 1 });
    const drifting = pulseState(3);
    expect(drifting.spread).toBeGreaterThan(0);
    expect(drifting.links).toBe(0);
    expect(drifting.opacity).toBe(1);
    expect(pulseState(5).opacity).toBeLessThan(0.1);
    expect(pulseState(6)).toEqual(pulseState(0));
  });

  it("preserves the six front facets and the original V-shaped split", () => {
    const faces = crystalFaces(0);
    expect(faces).toHaveLength(6);
    const facets = faces.map(face => face.points);
    expect(facets).toContainEqual([[0, 0], [0, 154.158], [-127.962, 212.32]]);
    expect(facets).toContainEqual([[0, 287.958], [-127.962, 212.32], [0, 154.158]]);
    expect(facets).toContainEqual([[0, 416.9066], [-127.962, 236.5866], [0, 312.1866]]);
  });

  it("keeps both solids aligned and turns their ridges together once every 32 seconds", () => {
    for (let second = 0; second <= 32; second++) {
      const faces = crystalFaces(second);
      const points = faces.flatMap(face => face.points);
      expect(points.some(([x, y]) => x === 0 && y === 0)).toBe(true);
      expect(points.some(([x, y]) => x === 0 && y === 416.9066)).toBe(true);
      const angle = second * Math.PI / 16;
      for (const [ridge, depth] of [[154.158, 76], [312.1866, 52]]) {
        const xs = points.filter(([, y]) => y === ridge).map(([x]) => Math.abs(x));
        expect(Math.max(...xs)).toBeCloseTo(depth * Math.abs(Math.sin(angle)));
      }
      const xs = points.map(([x]) => x);
      expect(Math.min(...xs)).toBeCloseTo(-Math.max(...xs));
    }
  });

  it("keeps the diamond at 70% of the chamber and bobs it gently inside", () => {
    expect(logoScale).toBe(0.7);
    expect(logoBob(0, 417)).toBe(0);
    const peak = Math.abs(logoBob(3.8 / 4, 417));
    expect(peak).toBeGreaterThan(8);
    expect(peak).toBeLessThan(16);
    const rest = 417 * (1 - logoScale) / 2;
    expect(rest - peak).toBeGreaterThan(0);
    expect(rest + 417 * logoScale + peak).toBeLessThan(417);
  });

  it("culls back faces and shades the rigid facets as they turn under fixed light", () => {
    for (let time = 0; time < 32; time += 0.25) {
      for (const { points: [[x, y], [u, v], [a, b]], value } of crystalFaces(time)) {
        expect((u - x) * (b - y) - (v - y) * (a - x)).toBeGreaterThan(0);
        expect(value).toBeGreaterThan(0);
        expect(value).toBeLessThan(100);
      }
    }
    const litFace = (time: number) => crystalFaces(time).find(
      ({ points }) => points[0][1] === 0 && points[1][1] === 154.158,
    )!.value;
    expect(litFace(0)).not.toBeCloseTo(litFace(2));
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
      const hub = layout(width, height);
      const { scale, positions, origin } = hub;
      const mount = logoMount(hub);
      expect(mount.left).toBe(origin[0]);
      expect(mount.top).toBeCloseTo(origin[1] - 216.36 * scale * towerScale);
      expect(mount.top + mount.height).toBeCloseTo(origin[1] - 63 * scale * towerScale);
      expect(target(scale, false).top).toBeCloseTo(289 * scale * towerScale);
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
