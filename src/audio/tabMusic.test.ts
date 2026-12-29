import { describe, expect, it } from "vitest";
import { networks } from "../config/perf";
import { TAB_MUSIC_VOLUME, TAB_TRACKS } from "./tabMusic";

describe("tab music", () => {
  it("assigns a distinct looping track to every tab at one low volume", () => {
    const tracks = networks.map((network) => TAB_TRACKS[network.id]);
    expect(new Set(tracks).size).toBe(networks.length);
    expect(TAB_MUSIC_VOLUME).toBeGreaterThan(0);
    expect(TAB_MUSIC_VOLUME).toBeLessThanOrEqual(0.2);
    expect(TAB_TRACKS["bittensor-research-campus"]).toContain("bittensor-somewhere");
    expect(TAB_TRACKS["midnight-night-district"]).toContain("midnight-forgive");
    expect(TAB_TRACKS["ouroboros-city"]).toContain("cardano-summer");
    expect(TAB_TRACKS["ethereum-beacon-hub"]).toContain("ethereum-silence");
    expect(TAB_TRACKS["bitcoin-settlement-city"]).toContain("bitcoin-got-you");
  });
});
