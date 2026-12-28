import { describe, expect, it } from "vitest";
import { DONATION_GLOW, DONATION_IMPACT_LABEL } from "./donationImpact";
import { DONATION_PENDING_COPY } from "./incomingDonation";

describe("donation impact", () => {
  it("keeps the donation-box wording and network glow colours", () => {
    expect(DONATION_IMPACT_LABEL).toBe("See your donation impact the network");
    expect(DONATION_PENDING_COPY).toBe("Your transaction will appear as soon as the network begins to process it.");
    expect(DONATION_GLOW.bitcoin).toBe("#F7931A");
    expect(DONATION_GLOW.ethereum).toBe("#87CEEB");
    expect(DONATION_GLOW.cardano).toBe("#001F6B");
    expect(DONATION_GLOW.midnight).toBe("#A855F7");
    expect(DONATION_GLOW.bittensor).toBe("#FFFFFF");
  });
});
