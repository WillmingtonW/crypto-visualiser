import { MEMPOOL_REST_BASE, MEMPOOL_WS_URL } from "../data/mempoolApi";
import type { WatchAdapter } from "../hooks/useWatchSession";
import {
  confirmedTxids,
  findNewAddressTx,
  parseBitcoinWatchInput,
  summarizeBitcoinTx,
  type MempoolTx,
} from "./bitcoinWatch";

class NotFoundError extends Error {}

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${MEMPOOL_REST_BASE}${path}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (response.status === 404) throw new NotFoundError("not found");
  if (!response.ok) throw new Error(`mempool.space returned HTTP ${response.status}`);
  return (await response.json()) as T;
}

interface Scratch extends Record<string, unknown> {
  baseline?: Set<string>;
  lockedTxid?: string;
}

export const bitcoinWatchAdapter: WatchAdapter<MempoolTx> = {
  network: "bitcoin",
  pollMs: 6_000,
  parse: parseBitcoinWatchInput,
  summarize: summarizeBitcoinTx,
  isTerminal: (tx) => tx.status.confirmed === true,

  async poll(target, signal, scratchRaw) {
    const scratch = scratchRaw as Scratch;

    if (target.kind === "tx" || scratch.lockedTxid) {
      const txid = scratch.lockedTxid ?? target.id;
      try {
        const tx = await getJson<MempoolTx>(`/tx/${txid}`, signal);
        return { raw: tx };
      } catch (err) {
        if (err instanceof NotFoundError) {
          return { raw: null, message: "Not in the mempool yet. Watching for it to appear…" };
        }
        throw err;
      }
    }

    const history = await getJson<MempoolTx[]>(`/address/${target.id}/txs`, signal);
    if (!scratch.baseline) {
      scratch.baseline = confirmedTxids(history);
    }
    const fresh = findNewAddressTx(history, scratch.baseline);
    if (fresh) {
      scratch.lockedTxid = fresh.txid;
      return { raw: fresh };
    }
    return { raw: null, message: "Watching this address for its next transaction…" };
  },

  subscribe(target, nudge) {
    let socket: WebSocket | null = null;
    let disposed = false;
    const timer = window.setTimeout(() => {
      if (disposed) return;
      try {
        socket = new WebSocket(MEMPOOL_WS_URL);
      } catch {
        return;
      }
      socket.addEventListener("open", () => {
        socket?.send(
          JSON.stringify(
            target.kind === "tx" ? { "track-tx": target.id } : { "track-address": target.id },
          ),
        );
      });
      socket.addEventListener("message", () => nudge());
    }, 80);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      socket?.close();
    };
  },
};
