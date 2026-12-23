import { describe, expect, it } from "vitest";
import { formatGwei } from "./api";
import { hexToNumber } from "../data/http";

describe("Ethereum live helpers", () => {
  it("parses hex quantities and formats gas in gwei", () => {
    expect(hexToNumber("0x1974cf8")).toBe(0x1974cf8);
    expect(formatGwei(12_000_000_000n)).toBe("12.0 gwei");
    expect(formatGwei(1_500_000_000n)).toBe("1.50 gwei");
  });
});
