import { BLOCKCHAIR_BASE, fetchCardanoJson, NotFoundError, RateLimitError } from "../cardano/api";
import type { WatchAdapter } from "../hooks/useWatchSession";
import {
  findNewCardanoAddressTx,
  normalizeBlockchairAddressTxs,
  normalizeBlockchairTx,
  parseCardanoWatchInput,
  summarizeCardanoTx,
  type CardanoTxRaw,
} from "./cardanoWatch";

interface Scratch extends Record<string, unknown> {
  baseline?: Set<string>;
  lockedTxid?: string;
}

async function lookupTx(txid: string, signal: AbortSignal): Promise<CardanoTxRaw | null> {
  try {
    const raw = await fetchCardanoJson(`${BLOCKCHAIR_BASE}/raw/transaction/${txid}`, { signal });
    return normalizeBlockchairTx(raw, txid);
  } catch (err) {
    if (err instanceof NotFoundError) return null;
    throw err;
  }
}

/**
 * Cardano has no public keyless mempool feed, so a transaction becomes visible once a block
 * includes it. Lookups use Blockchair's CORS-enabled endpoints (cached ~2 minutes server-side).
 */
export const cardanoWatchAdapter: WatchAdapter<CardanoTxRaw> = {
  network: "cardano",
  pollMs: 20_000,
  parse: parseCardanoWatchInput,
  summarize: summarizeCardanoTx,
  isTerminal: (tx) => tx.blockHeight !== null,

  async poll(target, signal, scratchRaw) {
    const scratch = scratchRaw as Scratch;

    try {
      if (target.kind === "tx" || scratch.lockedTxid) {
        const txid = scratch.lockedTxid ?? target.id;
        const tx = await lookupTx(txid, signal);
        return tx
          ? { raw: tx }
          : { raw: null, message: "Not on chain yet. Watching for a block to include it…" };
      }

      let history: CardanoTxRaw[] = [];
      try {
        history = normalizeBlockchairAddressTxs(
          await fetchCardanoJson(`${BLOCKCHAIR_BASE}/raw/address/${target.id}`, { signal }),
          target.id,
        );
      } catch (err) {
        if (!(err instanceof NotFoundError)) throw err;
      }
      if (!scratch.baseline) scratch.baseline = new Set(history.map((tx) => tx.txid));

      const fresh = findNewCardanoAddressTx(history, scratch.baseline);
      if (!fresh) return { raw: null, message: "Watching this address for its next transaction…" };
      scratch.lockedTxid = fresh.txid;
      const full = await lookupTx(fresh.txid, signal);
      return { raw: full ?? fresh };
    } catch (err) {
      if (err instanceof RateLimitError) {
        return { raw: null, message: "Public API rate limit reached. Retrying shortly…" };
      }
      throw err;
    }
  },
};
