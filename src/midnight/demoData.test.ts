import { describe, expect, it } from "vitest";
import {
  DISTRICT_COLS,
  DISTRICT_ROWS,
  LOGO_PLAZA_ID,
  simulateNightSnapshot,
} from "./demoData";

describe("Night demo data seam", () => {
  it("returns a typed snapshot with NIGHT / DUST fields and an open plaza", () => {
    const snap = simulateNightSnapshot(1_700_000_000_000);
    // All grid cells as towers plus one plaza replacing the center tower.
    expect(snap.buildings).toHaveLength(DISTRICT_COLS * DISTRICT_ROWS);
    expect(snap.sourceLabel.toLowerCase()).toContain("demo");
    expect(snap.tipHeight).toBeGreaterThan(0);

    const plaza = snap.buildings.find((b) => b.id === LOGO_PLAZA_ID);
    expect(plaza?.isPlaza).toBe(true);
    expect(plaza?.holdsLogo).toBe(true);

    for (const b of snap.buildings) {
      expect(b.block.nightActivity).toBeGreaterThan(0);
      expect(b.block.dustLevel).toBeGreaterThanOrEqual(0);
      expect(b.block.dustLevel).toBeLessThanOrEqual(1);
      expect(["public", "shielded"]).toContain(b.block.disclosure);
    }
  });

  it("keeps building geometry fixed when the clock and tip move", () => {
    const first = simulateNightSnapshot(1_700_000_000_000);
    const later = simulateNightSnapshot(1_700_000_000_000 + 180_000);
    expect(later.buildings.map((b) => [b.id, b.heightUnits, b.footprint, b.block.disclosure, b.hasNightCore]))
      .toEqual(first.buildings.map((b) => [b.id, b.heightUnits, b.footprint, b.block.disclosure, b.hasNightCore]));
  });
});
