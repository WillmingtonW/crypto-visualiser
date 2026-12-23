import { describe, expect, it } from "vitest";
import { DONATION_GLOW, DONATION_IMPACT_LABEL, donationImpactProgress } from "./donationImpact";

describe("donation impact", () => {
  it("keeps the donation-box wording and network glow colours", () => {
    expect(DONATION_IMPACT_LABEL).toBe("See your donation impact the network");
    expect(DONATION_GLOW.bitcoin).toBe("#F7931A");
    expect(DONATION_GLOW.ethereum).toBe("#87CEEB");
    expect(DONATION_GLOW.cardano).toBe("#001F6B");
    expect(DONATION_GLOW.midnight).toBe("#A855F7");
    expect(DONATION_GLOW.bittensor).toBe("#FFFFFF");
  });

  it("reports progress only while a run is active", () => {
    expect(donationImpactProgress(null, 1000)).toBe(0);
    expect(donationImpactProgress(1000, 1000)).toBe(0);
    expect(donationImpactProgress(1000, 1000 + 3250)).toBeCloseTo(0.5);
    expect(donationImpactProgress(1000, 1000 + 9000)).toBe(1);
  });
});
