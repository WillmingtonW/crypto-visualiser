import { describe, expect, it } from "vitest";
import { isPlaceholderAddress, SUPPORT_CONFIG } from "./support";

describe("central donation config", () => {
  it("keeps all five networks editable in one place with placeholders", () => {
    expect(Object.keys(SUPPORT_CONFIG).sort()).toEqual([
      "bitcoin", "bittensor", "cardano", "ethereum", "midnight",
    ]);
    for (const config of Object.values(SUPPORT_CONFIG)) {
      expect(isPlaceholderAddress(config.address)).toBe(true);
      expect(config.address.toLowerCase()).not.toMatch(/^bc1q[a-z0-9]{20,}$/);
    }
  });
});
