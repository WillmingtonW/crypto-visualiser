import { describe, expect, it } from "vitest";
import { activity, copper, green, labs, layout, logoTop, target, teal } from "./hub";

describe("Beacon Hub demo", () => {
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
      expect(origin[1] - logoTop * scale).toBeGreaterThan(0);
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
