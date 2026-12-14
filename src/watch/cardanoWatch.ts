import { formatAdaFromLovelace } from "../utils/format";
import type { ParseResult, WatchTarget, WatchedTx } from "./types";

export interface CardanoTxIo {
  address: string;
  lovelace: number;
}

/** Normalised Cardano transaction used by the watcher. */
export interface CardanoTxRaw {
  txid: string;
  /** Block height once included; null when only known from an address history row. */
  blockHeight: number | null;
  fees: number;
  totalOutput: number;
  inputs: CardanoTxIo[];
  outputs: CardanoTxIo[];
}

const TXID_RE = /^[0-9a-fA-F]{64}$/;
const SHELLEY_RE = /^addr1[0-9a-z]{50,110}$/;
const BYRON_RE = /^(Ae2|DdzFF)[1-9A-HJ-NP-Za-km-z]{40,120}$/;

export function parseCardanoWatchInput(raw: string): ParseResult {
  const value = raw.trim();
  if (!value) return { ok: false, reason: "Paste a Cardano transaction id or address." };
  if (TXID_RE.test(value)) return { ok: true, target: { kind: "tx", id: value.toLowerCase() } };
  if (SHELLEY_RE.test(value)) return { ok: true, target: { kind: "address", id: value } };
  if (SHELLEY_RE.test(value.toLowerCase()) && value === value.toUpperCase()) {
    return { ok: true, target: { kind: "address", id: value.toLowerCase() } };
  }
  if (BYRON_RE.test(value)) return { ok: true, target: { kind: "address", id: value } };
  if (/^addr_test1/i.test(value)) {
    return { ok: false, reason: "That looks like a testnet address. Only Cardano mainnet is supported." };
  }
  if (/^stake1/i.test(value)) {
    return { ok: false, reason: "Stake addresses are not supported. Use a payment address (addr1…) or a txid." };
  }
  return {
    ok: false,
    reason: "Not recognised. Use a 64-character Cardano txid or a mainnet address (addr1…).",
  };
}

export function netLovelaceForAddress(tx: CardanoTxRaw, address: string): number {
  const received = tx.outputs.filter((o) => o.address === address).reduce((s, o) => s + o.lovelace, 0);
  const spent = tx.inputs.filter((i) => i.address === address).reduce((s, i) => s + i.lovelace, 0);
  return received - spent;
}

/** First transaction in an address history (newest first) that was not present at watch start. */
export function findNewCardanoAddressTx(
  history: CardanoTxRaw[],
  baseline: ReadonlySet<string>,
): CardanoTxRaw | null {
  return history.find((tx) => !baseline.has(tx.txid)) ?? null;
}

export function summarizeCardanoTx(
  tx: CardanoTxRaw,
  target: WatchTarget,
  tipHeight: number | null,
): WatchedTx {
  const included = tx.blockHeight !== null;
  const confirmations =
    included && tipHeight !== null ? Math.max(1, tipHeight - (tx.blockHeight as number) + 1) : included ? 1 : 0;
  const net = target.kind === "address" ? netLovelaceForAddress(tx, target.id) : null;
  return {
    network: "cardano",
    txid: tx.txid,
    status: included ? "confirmed" : "pending",
    confirmations,
    blockHeight: tx.blockHeight,
    amountLabel: net !== null ? "Net to address" : "Total output",
    amount: net !== null ? formatAdaFromLovelace(net, true) : formatAdaFromLovelace(tx.totalOutput),
    fee: formatAdaFromLovelace(tx.fees),
    feeNote: null,
  };
}

/* ------------------------- Blockchair payloads ------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function coin(value: unknown): number {
  const raw = isRecord(value) ? value.getCoin : value;
  const n = typeof raw === "string" ? Number(raw) : typeof raw === "number" ? raw : NaN;
  return Number.isFinite(n) ? n : 0;
}

function ioList(value: unknown): CardanoTxIo[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((v) => ({
      address: typeof v.ctaAddress === "string" ? v.ctaAddress : "",
      lovelace: coin(v.ctaAmount),
    }));
}

export function normalizeBlockchairTx(raw: unknown, txid: string): CardanoTxRaw | null {
  if (!isRecord(raw) || !isRecord(raw.data)) return null;
  const entry = raw.data[txid];
  if (!isRecord(entry) || !isRecord(entry.transaction)) return null;
  const t = entry.transaction;
  const height = typeof t.ctsBlockHeight === "number" ? t.ctsBlockHeight : null;
  return {
    txid,
    blockHeight: height,
    fees: coin(t.ctsFees),
    totalOutput: coin(t.ctsTotalOutput),
    inputs: ioList(t.ctsInputs),
    outputs: ioList(t.ctsOutputs),
  };
}

export function normalizeBlockchairAddressTxs(raw: unknown, address: string): CardanoTxRaw[] {
  if (!isRecord(raw) || !isRecord(raw.data)) return [];
  const entry = raw.data[address];
  if (!isRecord(entry) || !isRecord(entry.address) || !Array.isArray(entry.address.caTxList)) return [];
  return entry.address.caTxList.filter(isRecord).map((t) => ({
    txid: typeof t.ctbId === "string" ? t.ctbId : "",
    blockHeight: null,
    fees: coin(t.ctbFees),
    totalOutput: coin(t.ctbOutputSum),
    inputs: ioList(t.ctbInputs),
    outputs: ioList(t.ctbOutputs),
  }));
}
