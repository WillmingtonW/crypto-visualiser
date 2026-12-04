import { describe, expect, it } from "vitest";
import {
  mergeBlocks,
  normalizeBlock,
  normalizeMempoolStats,
  parseMempoolWsMessage,
} from "./mempoolNormalize";

describe("mempool normalization", () => {
  it("normalizes REST /api/mempool payloads with count, vsize, and satoshi total_fee", () => {
    const result = normalizeMempoolStats({
      count: 89393,
      vsize: 35_117_656,
      total_fee: 15_525_593,
    });

    expect(result).toEqual({
      count: 89393,
      vsize: 35_117_656,
      totalFee: 15_525_593,
      minFee: null,
    });
  });

  it("normalizes WebSocket mempoolInfo payloads using size/bytes and preserves existing totalFee", () => {
    const previous = {
      count: 80_000,
      vsize: 30_000_000,
      totalFee: 12_345_678,
      minFee: 1,
    };

    const result = normalizeMempoolStats(
      {
        size: 91_420,
        bytes: 38_400_120,
        mempoolminfee: 0.000015,
      },
      previous,
    );

    expect(result).toEqual({
      count: 91_420,
      vsize: 38_400_120,
      totalFee: 12_345_678,
      minFee: 1.5,
    });
  });

  it("converts Bitcoin Core BTC total_fee on WS mempoolInfo into satoshis", () => {
    const result = normalizeMempoolStats({
      size: 50_000,
      bytes: 20_000_000,
      total_fee: 0.25,
    });

    expect(result?.totalFee).toBe(25_000_000);
  });

  it("merges blocks newest-first while preserving richer extras when a WS packet omits them", () => {
    const restBlock = normalizeBlock({
      id: "abc",
      height: 900_000,
      timestamp: 1_700_000_000,
      tx_count: 3200,
      size: 1_650_000,
      weight: 3_990_000,
      extras: {
        totalFees: 45_000_000,
        medianFee: 18.5,
        pool: { name: "Foundry USA" },
      },
    });
    const sparseWsBlock = normalizeBlock({
      id: "abc",
      height: 900_000,
      timestamp: 1_700_000_000,
      tx_count: 3200,
      size: 1_650_000,
    });
    const newerBlock = normalizeBlock({
      id: "def",
      height: 900_001,
      timestamp: 1_700_000_600,
      tx_count: 2800,
      size: 1_520_000,
    });

    expect(restBlock && sparseWsBlock && newerBlock).toBeTruthy();
    const merged = mergeBlocks([restBlock!], [sparseWsBlock!, newerBlock!]);
    expect(merged.map((b) => b.height)).toEqual([900_001, 900_000]);
    expect(merged[1].extras.poolName).toBe("Foundry USA");
    expect(merged[1].extras.totalFees).toBe(45_000_000);
  });

  it("parses combined WS messages cleanly", () => {
    const patch = parseMempoolWsMessage({
      mempoolInfo: { size: 42_100, bytes: 18_500_000 },
      fees: { fastestFee: 9, halfHourFee: 7, hourFee: 5, economyFee: 3, minimumFee: 1 },
      "mempool-blocks": [
        { blockSize: 1_600_000, blockVSize: 998_000, nTx: 3100, totalFees: 8_200_000, medianFee: 8.4 },
      ],
    });

    expect(patch.mempool?.count).toBe(42_100);
    expect(patch.mempool?.vsize).toBe(18_500_000);
    expect(patch.fees?.fastestFee).toBe(9);
    expect(patch.projectedBlocks).toHaveLength(1);
    expect(patch.projectedBlocks?.[0].nTx).toBe(3100);
  });
});
