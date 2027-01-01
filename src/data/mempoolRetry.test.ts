import { describe, expect, it, vi } from "vitest";
import {
  DATA_DELAYED_MESSAGE,
  fetchSettlementSnapshotWithRetry,
  friendlyMempoolError,
  MEMPOOL_FETCH_ATTEMPTS,
  MEMPOOL_POLL_MS,
  mempoolRetryDelayMs,
} from "./mempoolRetry";
import type { SettlementSnapshot } from "./types";

const snapshot: SettlementSnapshot = {
  blocks: [],
  mempool: { count: 1, vsize: 1, totalFee: null, minFee: null },
  fees: { fastestFee: 1, halfHourFee: 1, hourFee: 1, economyFee: 1, minimumFee: 1 },
  projectedBlocks: [],
  lastUpdatedMs: 1,
};

describe("mempool retry", () => {
  it("polls the Bitcoin REST fallback once a minute", () => {
    expect(MEMPOOL_POLL_MS).toBeGreaterThanOrEqual(45_000);
    expect(MEMPOOL_POLL_MS).toBeLessThanOrEqual(60_000);
  });

  it("backs off exponentially between attempts", () => {
    expect(mempoolRetryDelayMs(0)).toBe(1_000);
    expect(mempoolRetryDelayMs(1)).toBe(2_000);
  });

  it("returns the first successful snapshot without retrying", async () => {
    const fetchSnapshot = vi.fn(async () => snapshot);
    const sleep = vi.fn(async () => {});
    await expect(fetchSettlementSnapshotWithRetry(new AbortController().signal, fetchSnapshot, sleep)).resolves.toBe(snapshot);
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("retries a failed or aborted request and then succeeds", async () => {
    const fetchSnapshot = vi.fn()
      .mockRejectedValueOnce(new DOMException("signal is aborted without reason", "AbortError"))
      .mockRejectedValueOnce(new Error("mempool.space returned HTTP 429"))
      .mockResolvedValueOnce(snapshot);
    const delays: number[] = [];
    const sleep = vi.fn(async (ms: number) => {
      delays.push(ms);
    });

    await expect(fetchSettlementSnapshotWithRetry(new AbortController().signal, fetchSnapshot, sleep)).resolves.toBe(snapshot);
    expect(fetchSnapshot).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([1_000, 2_000]);
  });

  it("stops after three failed attempts", async () => {
    const fetchSnapshot = vi.fn(async () => {
      throw new Error("mempool.space returned HTTP 503");
    });
    const sleep = vi.fn(async () => {});

    await expect(fetchSettlementSnapshotWithRetry(new AbortController().signal, fetchSnapshot, sleep)).rejects.toThrow("HTTP 503");
    expect(fetchSnapshot).toHaveBeenCalledTimes(MEMPOOL_FETCH_ATTEMPTS);
    expect(sleep).toHaveBeenCalledTimes(MEMPOOL_FETCH_ATTEMPTS - 1);
  });

  it("does not keep retrying after the caller aborts", async () => {
    const controller = new AbortController();
    const fetchSnapshot = vi.fn(async () => {
      controller.abort();
      throw new DOMException("signal is aborted without reason", "AbortError");
    });
    const sleep = vi.fn(async () => {});

    await expect(fetchSettlementSnapshotWithRetry(controller.signal, fetchSnapshot, sleep)).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("hides raw abort text and keeps the delayed-data notice", () => {
    expect(friendlyMempoolError(new DOMException("signal is aborted without reason", "AbortError"))).toBe("Unable to reach mempool.space");
    expect(friendlyMempoolError(new Error("mempool.space returned HTTP 429"))).toBe("mempool.space returned HTTP 429");
    expect(DATA_DELAYED_MESSAGE).toBe("Data may be delayed");
  });
});
