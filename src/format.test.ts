import { describe, expect, it } from "vitest";
import {
  downsample,
  formatBtcFromSats,
  formatBytes,
  formatCompactUsd,
  formatCount,
  formatPercent,
  formatSatVb,
  formatTimeAgo,
  formatUsd,
  formatVsize,
  priceChange,
} from "./format";

describe("formatters", () => {
  it("formats dollar prices at the right precision", () => {
    expect(formatUsd(51427)).toBe("$51,427.00");
    expect(formatUsd(0.9987)).toBe("$0.9987");
    expect(formatUsd(Number.NaN)).toBe("—");
  });

  it("compacts large dollar amounts", () => {
    expect(formatCompactUsd(1_034_427_134_110)).toMatch(/^\$1\.0\dT$/);
    expect(formatCount(84534)).toBe("84,534");
  });

  it("signs percentage moves", () => {
    expect(formatPercent(-2.5038)).toBe("-2.50%");
    expect(formatPercent(0.1428)).toBe("+0.14%");
    expect(formatPercent(0)).toBe("0.00%");
    expect(formatPercent(null)).toBe("—");
  });

  it("formats bitcoin mempool units", () => {
    expect(formatSatVb(3.2)).toBe("3.20 sat/vB");
    expect(formatSatVb(14.2)).toBe("14 sat/vB");
    expect(formatBtcFromSats(4_656_342)).toBe("0.0466 BTC");
    expect(formatVsize(33_429_143)).toBe("33.43 MvB");
    expect(formatBytes(1_581_814)).toBe("1.58 MB");
  });

  it("describes recent block times", () => {
    const now = Date.parse("2026-12-04T14:00:00Z");
    expect(formatTimeAgo(now / 1000 - 120, now)).toBe("2m ago");
    expect(formatTimeAgo(now / 1000 - 5, now)).toBe("just now");
    expect(formatTimeAgo(now / 1000 - 3 * 3600, now)).toBe("3h ago");
  });

  it("keeps chart endpoints when downsampling", () => {
    const points = Array.from({ length: 11 }, (_, index) => index);
    expect(downsample(points, 5)).toEqual([0, 3, 5, 8, 10]);
    expect(downsample(points, 20)).toEqual(points);
  });

  it("computes the change across a price series", () => {
    expect(priceChange([[0, 100], [1, 110]])).toBeCloseTo(10);
    expect(priceChange([[0, 50]])).toBeNull();
  });
});
