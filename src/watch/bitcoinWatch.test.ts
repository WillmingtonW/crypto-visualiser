import { describe, expect, it } from "vitest";
import {
  confirmedTxids,
  findNewAddressTx,
  netSatsForAddress,
  parseBitcoinWatchInput,
  summarizeBitcoinTx,
  txInvolvesAddress,
  type MempoolTx,
} from "./bitcoinWatch";

const TXID = "a".repeat(64);
const ADDR = "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq";
const OTHER = "bc1q9d4ywgfnd8h43da5tpcxcn6ytvd2d8ztyy5yfh";

function makeTx(overrides: Partial<MempoolTx> & { txid: string }): MempoolTx {
  return {
    fee: 1400,
    weight: 561,
    vin: [{ prevout: { scriptpubkey_address: OTHER, value: 150_000 } }],
    vout: [
      { scriptpubkey_address: ADDR, value: 100_000 },
      { scriptpubkey_address: OTHER, value: 48_600 },
    ],
    status: { confirmed: false },
    ...overrides,
  };
}

describe("parseBitcoinWatchInput", () => {
  it("accepts txids (case-insensitive) and normalises to lowercase", () => {
    const res = parseBitcoinWatchInput(`  ${"AB".repeat(32)} `);
    expect(res).toEqual({ ok: true, target: { kind: "tx", id: "ab".repeat(32) } });
  });

  it("accepts mainnet bech32 and base58 addresses, stripping bitcoin: URIs", () => {
    expect(parseBitcoinWatchInput(ADDR)).toEqual({ ok: true, target: { kind: "address", id: ADDR } });
    expect(parseBitcoinWatchInput(`bitcoin:${ADDR}?amount=0.1`)).toEqual({
      ok: true,
      target: { kind: "address", id: ADDR },
    });
    const legacy = "1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2";
    expect(parseBitcoinWatchInput(legacy)).toEqual({ ok: true, target: { kind: "address", id: legacy } });
  });

  it("rejects empty input, testnet addresses and garbage with a reason", () => {
    expect(parseBitcoinWatchInput("   ").ok).toBe(false);
    const testnet = parseBitcoinWatchInput("tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx");
    expect(testnet.ok).toBe(false);
    expect(!testnet.ok && testnet.reason).toMatch(/testnet/i);
    expect(parseBitcoinWatchInput("hello world").ok).toBe(false);
    expect(parseBitcoinWatchInput("a".repeat(63)).ok).toBe(false);
  });
});

describe("address matching", () => {
  it("detects inputs and outputs belonging to an address", () => {
    const tx = makeTx({ txid: TXID });
    expect(txInvolvesAddress(tx, ADDR)).toBe(true);
    expect(txInvolvesAddress(tx, OTHER)).toBe(true);
    expect(txInvolvesAddress(tx, "bc1qnotinvolved")).toBe(false);
  });

  it("computes net sats as received minus spent", () => {
    const tx = makeTx({ txid: TXID });
    expect(netSatsForAddress(tx, ADDR)).toBe(100_000);
    expect(netSatsForAddress(tx, OTHER)).toBe(48_600 - 150_000);
  });

  it("ignores history that was already confirmed when the watch began", () => {
    const old = makeTx({ txid: "1".repeat(64), status: { confirmed: true, block_height: 900_000 } });
    const baseline = confirmedTxids([old]);
    expect(findNewAddressTx([old], baseline)).toBeNull();
  });

  it("prefers a pending mempool transaction over newly confirmed history", () => {
    const baseline = new Set<string>(["1".repeat(64)]);
    const confirmedNew = makeTx({ txid: "2".repeat(64), status: { confirmed: true, block_height: 900_010 } });
    const pending = makeTx({ txid: "3".repeat(64) });
    expect(findNewAddressTx([confirmedNew, pending], baseline)?.txid).toBe("3".repeat(64));
    expect(findNewAddressTx([confirmedNew], baseline)?.txid).toBe("2".repeat(64));
  });
});

describe("summarizeBitcoinTx", () => {
  it("summarises a pending transaction with fee rate and zero confirmations", () => {
    const summary = summarizeBitcoinTx(makeTx({ txid: TXID }), { kind: "tx", id: TXID }, 900_000);
    expect(summary.status).toBe("pending");
    expect(summary.confirmations).toBe(0);
    expect(summary.blockHeight).toBeNull();
    expect(summary.amountLabel).toBe("Total output");
    expect(summary.amount).toBe("0.001486 BTC");
    expect(summary.fee).toBe("1,400 sats");
    expect(summary.feeNote).toBe("9.9 sat/vB");
  });

  it("counts confirmations from the tip and reports net amount for address watches", () => {
    const tx = makeTx({ txid: TXID, status: { confirmed: true, block_height: 899_998 } });
    const summary = summarizeBitcoinTx(tx, { kind: "address", id: ADDR }, 900_000);
    expect(summary.status).toBe("confirmed");
    expect(summary.confirmations).toBe(3);
    expect(summary.blockHeight).toBe(899_998);
    expect(summary.amountLabel).toBe("Net to address");
    expect(summary.amount).toBe("+0.0010 BTC");
  });
});
