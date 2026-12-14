import { describe, expect, it } from "vitest";
import {
  mergeCardanoBlocks,
  normalizeBlockchairBlock,
  normalizeBlockchairStats,
  normalizeKoiosBlocks,
  normalizeKoiosEpochInfo,
  normalizeKoiosTip,
  parseContentRangeTotal,
} from "./normalize";
import { absoluteSlot, averageBlockInterval, epochProgress, estimateEpochSlot, formatCountdown } from "./slots";
import type { CardanoBlock } from "./types";

describe("slot math", () => {
  it("derives the absolute slot from epoch and slot-in-epoch (Shelley+)", () => {
    expect(absoluteSlot(673, 309391)).toBe(205_682_191);
  });

  it("computes epoch progress and rolls the tip forward one slot per second", () => {
    expect(epochProgress(216_000)).toBeCloseTo(0.5, 5);
    expect(epochProgress(-5)).toBe(0);
    expect(estimateEpochSlot({ epochSlot: 1000, timestamp: 100 }, 112_900)).toBe(1012);
    expect(estimateEpochSlot({ epochSlot: 431_995, timestamp: 100 }, 200_000)).toBe(431_999);
  });

  it("formats countdowns", () => {
    expect(formatCountdown(59)).toBe("0m 59s");
    expect(formatCountdown(3 * 3600 + 120)).toBe("3h 2m");
    expect(formatCountdown(2 * 86400 + 5 * 3600)).toBe("2d 5h 0m");
  });
});

describe("Koios normalisers", () => {
  const tipRow = {
    hash: "73406af6",
    epoch_no: 673,
    abs_slot: 205_682_191,
    epoch_slot: 309_391,
    block_height: 14_327_744,
    block_time: 1_797_248_482,
  };

  it("normalises /tip", () => {
    expect(normalizeKoiosTip([tipRow])).toEqual({
      height: 14_327_744,
      hash: "73406af6",
      epoch: 673,
      epochSlot: 309_391,
      absSlot: 205_682_191,
      timestamp: 1_797_248_482,
    });
    expect(normalizeKoiosTip([])).toBeNull();
    expect(normalizeKoiosTip("<html>")).toBeNull();
  });

  it("normalises /blocks newest first and drops malformed rows", () => {
    const rows = [
      { block_height: 10, hash: "a", epoch_no: 673, epoch_slot: 5, block_time: 1, tx_count: 4, block_size: 3758, pool: "pool1x" },
      { block_height: 12, hash: "c", epoch_no: 673, epoch_slot: 9, block_time: 3, tx_count: 6, block_size: 4208, abs_slot: 205_372_809 },
      { hash: "bad" },
    ];
    const blocks = normalizeKoiosBlocks(rows);
    expect(blocks.map((b) => b.height)).toEqual([12, 10]);
    expect(blocks[0]).toMatchObject({ txCount: 6, size: 4208, fees: null, poolId: null });
    expect(blocks[1].poolId).toBe("pool1x");
    expect(blocks[1].absSlot).toBe(absoluteSlot(673, 5));
  });

  it("extracts epoch totals and the pool count from Content-Range", () => {
    expect(
      normalizeKoiosEpochInfo([{ active_stake: "21402341635974938", tx_count: 87650, blk_count: 15285 }]),
    ).toEqual({ activeStakeLovelace: 21402341635974938, epochTxCount: 87650, epochBlockCount: 15285 });
    expect(parseContentRangeTotal("0-0/6180")).toBe(6180);
    expect(parseContentRangeTotal("0-0/*")).toBeNull();
    expect(parseContentRangeTotal(null)).toBeNull();
  });
});

describe("Blockchair normalisers", () => {
  it("normalises /stats into a tip plus network extras", () => {
    const parsed = normalizeBlockchairStats({
      data: {
        best_block_height: 14_327_751,
        best_block_hash: "b48f6541",
        best_block_epoch: 673,
        best_block_slot: 309_582,
        best_block_time: "2026-12-14 11:44:33",
        blocks_24h: 4368,
        transactions_24h: 27_339,
        circulation: 37_172_711_046_709_602,
      },
    });
    expect(parsed?.tip).toMatchObject({ height: 14_327_751, epoch: 673, epochSlot: 309_582 });
    expect(parsed?.tip.timestamp).toBe(Date.UTC(2026, 11, 14, 11, 44, 33) / 1000);
    expect(parsed?.tip.absSlot).toBe(absoluteSlot(673, 309_582));
    expect(parsed?.extras).toEqual({ txs24h: 27_339, blocks24h: 4368, circulationLovelace: 37_172_711_046_709_602 });
    expect(normalizeBlockchairStats({ data: null })).toBeNull();
  });

  it("normalises /raw/block/:height including string lovelace fees", () => {
    const raw = {
      data: {
        "14327760": {
          block: {
            cbsEntry: {
              cbeBlkHash: "a3e82e77",
              cbeBlkHeight: 14_327_760,
              cbeBlockLead: "e8107618",
              cbeEpoch: 673,
              cbeFees: { getCoin: "4223465" },
              cbeSize: 22_044,
              cbeSlot: 309_785,
              cbeTimeIssued: 1_797_248_876,
              cbeTxNum: 19,
            },
          },
          transactions: null,
        },
      },
    };
    expect(normalizeBlockchairBlock(raw, 14_327_760)).toEqual({
      height: 14_327_760,
      hash: "a3e82e77",
      epoch: 673,
      epochSlot: 309_785,
      absSlot: absoluteSlot(673, 309_785),
      timestamp: 1_797_248_876,
      txCount: 19,
      size: 22_044,
      fees: 4_223_465,
      poolId: "e8107618",
    });
    expect(normalizeBlockchairBlock({ data: {} }, 1)).toBeNull();
  });
});

describe("mergeCardanoBlocks", () => {
  const mk = (height: number, txCount = 1) => ({
    height,
    hash: `h${height}`,
    epoch: 673,
    epochSlot: height,
    absSlot: height,
    timestamp: height,
    txCount,
    size: 100,
    fees: null,
    poolId: null,
  });

  it("dedupes by height, sorts newest first and caps the list", () => {
    const merged = mergeCardanoBlocks([mk(5), mk(4)], [mk(6), mk(5, 9)], 2);
    expect(merged.map((b) => b.height)).toEqual([6, 5]);
    expect(merged[1].txCount).toBe(9);
  });
});

describe("averageBlockInterval", () => {
  const block = (height: number, timestamp: number): CardanoBlock => ({
    height,
    hash: `h${height}`,
    epoch: 673,
    epochSlot: 0,
    absSlot: 0,
    timestamp,
    txCount: 0,
    size: 0,
    fees: null,
    poolId: null,
  });

  it("averages the time span across consecutive heights regardless of order", () => {
    expect(averageBlockInterval([block(103, 1060), block(101, 1020), block(100, 1000), block(102, 1040)])).toBe(20);
  });

  it("returns null when it cannot compute an interval", () => {
    expect(averageBlockInterval([block(100, 1000)])).toBeNull();
    expect(averageBlockInterval([])).toBeNull();
  });
});
