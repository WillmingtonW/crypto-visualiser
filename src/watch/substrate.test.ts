import { describe, expect, it } from "vitest";
import { blake2b128, decodeSs58, freeBalanceRao, systemAccountKey, toHex, twox128 } from "./substrate";

describe("substrate account lookup", () => {
  it("matches the well-known System and Account prefixes", () => {
    expect(toHex(twox128("System"))).toBe("26aa394eea5630e07c48ae0c9558cef7");
    expect(toHex(twox128("Account"))).toBe("b99d880ec681799c0cf30e8886371da9");
  });

  it("decodes the configured Bittensor donation address", async () => {
    const account = decodeSs58("5FZ5UCkefXUykUxuXLX3EngyWXd3YbJJLHDftgNGbLdqezDB");
    expect(toHex(account)).toBe("9a58538f3941756d8cbf05515b1303d28c1e4de5af1fb7c9791c0a31d8f6643f");
    const key = await systemAccountKey(account);
    expect(key).toBe(
      "0x26aa394eea5630e07c48ae0c9558cef7b99d880ec681799c0cf30e8886371da9ed3b5164a665352aa721309de4c4da5a9a58538f3941756d8cbf05515b1303d28c1e4de5af1fb7c9791c0a31d8f6643f",
    );
  });

  it("matches BLAKE2b-128 for the donation account", async () => {
    const digest = await blake2b128(decodeSs58("5FZ5UCkefXUykUxuXLX3EngyWXd3YbJJLHDftgNGbLdqezDB"));
    expect(toHex(digest)).toBe("ed3b5164a665352aa721309de4c4da5a");
  });

  it("reads a free balance and treats missing storage as zero", () => {
    expect(freeBalanceRao(null)).toBe(0n);
    const bytes = new Uint8Array(32);
    bytes[16] = 0xe8;
    bytes[17] = 0x03; // 1000 rao
    const hex = `0x${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
    expect(freeBalanceRao(hex)).toBe(1000n);
  });
});
