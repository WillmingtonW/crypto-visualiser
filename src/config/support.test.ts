import { describe, expect, it } from "vitest";
import { isPlaceholderAddress, SUPPORT_CONFIG } from "./support";

describe("central donation config", () => {
  it("keeps all five supplied addresses in one place", () => {
    expect(Object.keys(SUPPORT_CONFIG).sort()).toEqual([
      "bitcoin", "bittensor", "cardano", "ethereum", "midnight",
    ]);
    expect(SUPPORT_CONFIG.bitcoin.address).toBe("bc1qfe6a8lv99skejredlhszp3xq4rn26u3vw4pzge");
    expect(SUPPORT_CONFIG.bitcoin.networkLabel).toBe("Native SegWit");
    expect(SUPPORT_CONFIG.ethereum.address).toBe("0xF38E95098f97F9E0232BB128F3436ccE1478E534");
    expect(SUPPORT_CONFIG.ethereum.networkLabel).toBe("Base Mainnet");
    expect(SUPPORT_CONFIG.cardano.address).toBe(
      "addr1q9c4guuj8x4lkewp48euq9k7r02uw6q5q4gg28gjh0t2unqvwafudk94lz2heayvxynh95kncz70mzpcc9ejhlv0ejjqr4zjx8",
    );
    expect(SUPPORT_CONFIG.midnight.address).toBe(
      "mn_addr1r0fntu86xulcgm86mu2nd3awkkty9yr3a70am4tknk4zczyq22xsl046t7",
    );
    expect(SUPPORT_CONFIG.midnight.networkLabel).toBe("Unshielded");
    expect(SUPPORT_CONFIG.bittensor.address).toBe("5FZ5UCkefXUykUxuXLX3EngyWXd3YbJJLHDftgNGbLdqezDB");
    for (const config of Object.values(SUPPORT_CONFIG)) {
      expect(isPlaceholderAddress(config.address)).toBe(false);
    }
  });
});
