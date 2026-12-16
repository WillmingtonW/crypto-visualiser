import { describe, expect, it } from "vitest";
import { DISTRICT_COLS, DISTRICT_ROWS, simulateNightSnapshot } from "./demoData";

describe("Night demo data seam", () => {
  it("returns a typed snapshot with NIGHT / DUST fields", () => {
    const snap = simulateNightSnapshot(1_700_000_000_000);
    expect(snap.buildings).toHaveLength(DISTRICT_COLS * DISTRICT_ROWS);
    expect(snap.sourceLabel.toLowerCase()).toContain("demo");
    expect(snap.tipHeight).toBeGreaterThan(0);

    for (const b of snap.buildings) {
      expect(b.block.nightActivity).toBeGreaterThan(0);
      expect(b.block.dustLevel).toBeGreaterThanOrEqual(0);
      expect(b.block.dustLevel).toBeLessThanOrEqual(1);
      expect(["public", "shielded"]).toContain(b.block.disclosure);
    }
  });
});
