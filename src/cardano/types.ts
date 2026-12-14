export interface CardanoBlock {
  height: number;
  hash: string;
  epoch: number;
  /** Slot index within the epoch (0 .. 431999). */
  epochSlot: number;
  /** Absolute slot since genesis. */
  absSlot: number;
  /** Block time in unix seconds. */
  timestamp: number;
  txCount: number;
  /** Block body size in bytes. */
  size: number;
  /** Total fees in lovelace when the source provides them. */
  fees: number | null;
  /** Producing pool (bech32 id or key hash) when available. */
  poolId: string | null;
}

export interface CardanoTip {
  height: number;
  hash: string;
  epoch: number;
  epochSlot: number;
  absSlot: number;
  timestamp: number;
}

export interface CardanoNetworkExtras {
  txs24h: number | null;
  blocks24h: number | null;
  circulationLovelace: number | null;
  activeStakeLovelace: number | null;
  /** Registered stake pools (needs the optional Koios proxy). */
  poolCount: number | null;
  epochTxCount: number | null;
  epochBlockCount: number | null;
}

export type CardanoSourceId = "koios-proxy" | "blockchair";

export interface CardanoSnapshot {
  tip: CardanoTip;
  extras: CardanoNetworkExtras;
}

export type CardanoConnection = "live" | "rest" | "connecting" | "error";
