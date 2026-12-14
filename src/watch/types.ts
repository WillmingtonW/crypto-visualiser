export type WatchNetwork = "bitcoin" | "cardano";

export type WatchTarget =
  | { kind: "tx"; id: string }
  | { kind: "address"; id: string };

export type WatchStatus = "pending" | "confirmed";

/** Chain-agnostic, already-formatted view of the transaction being watched. */
export interface WatchedTx {
  network: WatchNetwork;
  txid: string;
  status: WatchStatus;
  confirmations: number;
  blockHeight: number | null;
  amountLabel: string;
  amount: string;
  fee: string;
  feeNote: string | null;
}

export type WatchPhase = "idle" | "searching" | "tracking" | "settled";

export interface WatchController {
  network: WatchNetwork;
  phase: WatchPhase;
  target: WatchTarget | null;
  /** Latest summary for the panel (persists after settlement until cleared). */
  tx: WatchedTx | null;
  /** Transaction to render in the city; goes null shortly after settlement. */
  cityTx: WatchedTx | null;
  message: string | null;
  isError: boolean;
  start: (input: string) => void;
  stop: () => void;
}

export type ParseResult =
  | { ok: true; target: WatchTarget }
  | { ok: false; reason: string };
