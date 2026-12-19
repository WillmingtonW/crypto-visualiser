import { describe, expect, it } from "vitest";
import { projectIso } from "../city/projection";
import { heightUnitsFor, RING_RADIUS, RING_SLOTS, slotAngle } from "./ringMapping";
import { createRingCamera, SLAB_RADIUS } from "./ringRenderer";

describe("Ouroboros stage framing", () => {
  it.each([[290, 378], [360, 378], [630, 816], [890, 806], [1090, 459]])(
    "keeps the epoch track and rotating seals clear of the HUD and portal at %i × %i",
    (width, height) => {
      const cam = createRingCamera(width, height);
      const rx = SLAB_RADIUS * Math.SQRT2 * cam.tileW;
      const ry = SLAB_RADIUS * Math.SQRT2 * cam.tileH;
      expect(cam.originX - rx).toBeGreaterThan(0);
      expect(cam.originX + rx).toBeLessThan(width);
      expect(cam.originY + ry).toBeLessThan(height - (width <= 445 ? 56 : 40));

      const maxHeight = heightUnitsFor({ txCount: 100, size: 90_000 });
      for (let i = 0; i < RING_SLOTS * 4; i++) {
        const angle = slotAngle(i / 4, 0);
        const seal = projectIso(cam, RING_RADIUS * Math.cos(angle), RING_RADIUS * Math.sin(angle), maxHeight + 0.38);
        expect(seal.y).toBeGreaterThan(height * 0.28);
      }
    },
  );
});
