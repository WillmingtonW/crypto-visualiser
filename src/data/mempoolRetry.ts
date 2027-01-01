import { fetchSettlementSnapshot } from "./mempoolApi";
import type { SettlementSnapshot } from "./types";

/** REST fallback cadence while the Bitcoin WebSocket is disconnected. */
export const MEMPOOL_POLL_MS = 60_000;

/** One refresh tries the snapshot this many times before giving up. */
export const MEMPOOL_FETCH_ATTEMPTS = 3;

const RETRY_BASE_MS = 1_000;

export const DATA_DELAYED_MESSAGE = "Data may be delayed";

export function mempoolRetryDelayMs(failedAttempt: number): number {
  return RETRY_BASE_MS * 2 ** failedAttempt;
}

export function isAbortError(err: unknown): boolean {
  if (typeof DOMException !== "undefined" && err instanceof DOMException && err.name === "AbortError") {
    return true;
  }
  return err instanceof Error && /abort/i.test(err.message);
}

export function friendlyMempoolError(err: unknown): string {
  if (isAbortError(err)) return "Unable to reach mempool.space";
  if (err instanceof Error && err.message.trim()) return err.message;
  return "Failed to connect to mempool.space";
}

function abortError(): Error {
  return new DOMException("The request was aborted", "AbortError");
}

export function waitForRetry(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export async function fetchSettlementSnapshotWithRetry(
  signal: AbortSignal,
  fetchSnapshot: (signal: AbortSignal) => Promise<SettlementSnapshot> = fetchSettlementSnapshot,
  sleep: (ms: number, signal: AbortSignal) => Promise<void> = waitForRetry,
): Promise<SettlementSnapshot> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MEMPOOL_FETCH_ATTEMPTS; attempt++) {
    if (signal.aborted) throw abortError();
    try {
      return await fetchSnapshot(signal);
    } catch (err) {
      if (signal.aborted) throw err;
      lastError = err;
      if (attempt === MEMPOOL_FETCH_ATTEMPTS - 1) break;
      await sleep(mempoolRetryDelayMs(attempt), signal);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Failed to connect to mempool.space");
}
