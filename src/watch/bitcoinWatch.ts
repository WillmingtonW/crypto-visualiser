import { formatBtcExact } from "../utils/format";
import type { ParseResult, WatchTarget, WatchedTx } from "./types";

export interface MempoolTxVin {
  prevout?: { scriptpubkey_address?: string; value: number } | null;
}

export interface MempoolTxVout {
  scriptpubkey_address?: string;
  value: number;
}

/** Subset of the mempool.space `/api/tx/:txid` payload used by the watcher. */
export interface MempoolTx {
  txid: string;
  fee: number;
  weight: number;
  vin: MempoolTxVin[];
  vout: MempoolTxVout[];
  status: {
    confirmed: boolean;
    block_height?: number;
    block_time?: number;
  };
}

const TXID_RE = /^[0-9a-fA-F]{64}$/;
const BECH32_MAINNET_RE = /^(bc1)[ac-hj-np-z02-9]{11,87}$/i;
const BASE58_MAINNET_RE = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const TESTNET_RE = /^(tb1|bcrt1)[0-9a-z]{8,}$|^[mn2][a-km-zA-HJ-NP-Z1-9]{25,34}$/i;

export function parseBitcoinWatchInput(raw: string): ParseResult {
  const value = raw.trim().replace(/^bitcoin:/i, "").split("?")[0].trim();
  if (!value) return { ok: false, reason: "Paste a Bitcoin transaction id or address." };

  if (TXID_RE.test(value)) return { ok: true, target: { kind: "tx", id: value.toLowerCase() } };

  if (BECH32_MAINNET_RE.test(value)) {
    const mixed = value !== value.toLowerCase() && value !== value.toUpperCase();
    if (!mixed) return { ok: true, target: { kind: "address", id: value.toLowerCase() } };
  }
  if (BASE58_MAINNET_RE.test(value)) return { ok: true, target: { kind: "address", id: value } };

  if (TESTNET_RE.test(value)) {
    return { ok: false, reason: "That looks like a testnet address. Only Bitcoin mainnet is supported." };
  }
  return {
    ok: false,
    reason: "Not recognised. Use a 64-character Bitcoin txid or a mainnet address (bc1…, 1… or 3…).",
  };
}

export function txInvolvesAddress(tx: MempoolTx, address: string): boolean {
  return (
    tx.vout.some((o) => o.scriptpubkey_address === address) ||
    tx.vin.some((i) => i.prevout?.scriptpubkey_address === address)
  );
}

/** Net sats moved for `address` (received minus spent). */
export function netSatsForAddress(tx: MempoolTx, address: string): number {
  const received = tx.vout
    .filter((o) => o.scriptpubkey_address === address)
    .reduce((sum, o) => sum + o.value, 0);
  const spent = tx.vin
    .filter((i) => i.prevout?.scriptpubkey_address === address)
    .reduce((sum, i) => sum + (i.prevout?.value ?? 0), 0);
  return received - spent;
}

export function totalOutputSats(tx: MempoolTx): number {
  return tx.vout.reduce((sum, o) => sum + o.value, 0);
}

/**
 * From an address history (mempool first, then confirmed), pick the transaction to follow:
 * the first one that was not already confirmed when the watch began.
 */
export function findNewAddressTx(txs: MempoolTx[], baselineConfirmed: ReadonlySet<string>): MempoolTx | null {
  const fresh = txs.filter((tx) => !baselineConfirmed.has(tx.txid));
  if (fresh.length === 0) return null;
  const pending = fresh.filter((tx) => !tx.status.confirmed);
  return pending[0] ?? fresh[0];
}

export function confirmedTxids(txs: MempoolTx[]): Set<string> {
  return new Set(txs.filter((tx) => tx.status.confirmed).map((tx) => tx.txid));
}

export function summarizeBitcoinTx(
  tx: MempoolTx,
  target: WatchTarget,
  tipHeight: number | null,
): WatchedTx {
  const confirmed = tx.status.confirmed === true;
  const blockHeight = confirmed ? (tx.status.block_height ?? null) : null;
  const confirmations =
    confirmed && blockHeight !== null && tipHeight !== null
      ? Math.max(1, tipHeight - blockHeight + 1)
      : confirmed
        ? 1
        : 0;

  const addressNet = target.kind === "address" ? netSatsForAddress(tx, target.id) : null;
  const vsize = Math.max(1, Math.ceil(tx.weight / 4));
  const feeRate = tx.fee / vsize;

  return {
    network: "bitcoin",
    txid: tx.txid,
    status: confirmed ? "confirmed" : "pending",
    confirmations,
    blockHeight,
    amountLabel: addressNet !== null ? "Net to address" : "Total output",
    amount:
      addressNet !== null ? formatBtcExact(addressNet, true) : formatBtcExact(totalOutputSats(tx)),
    fee: `${tx.fee.toLocaleString("en-US")} sats`,
    feeNote: `${feeRate >= 10 ? feeRate.toFixed(0) : feeRate.toFixed(1)} sat/vB`,
  };
}
