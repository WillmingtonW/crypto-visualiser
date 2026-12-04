export interface BlockExtras {
  totalFees: number | null;
  medianFee: number | null;
  feeRange: number[];
  poolName: string;
  reward: number | null;
}

export interface ConfirmedBlock {
  id: string;
  height: number;
  timestamp: number;
  txCount: number;
  size: number;
  weight: number;
  extras: BlockExtras;
}

export interface MempoolStats {
  count: number;
  vsize: number;
  totalFee: number | null;
  minFee: number | null;
}

export interface RecommendedFees {
  fastestFee: number;
  halfHourFee: number;
  hourFee: number;
  economyFee: number;
  minimumFee: number;
}

export interface ProjectedBlock {
  blockSize: number;
  blockVSize: number;
  nTx: number;
  totalFees: number;
  medianFee: number;
  feeRange: number[];
}

export type ConnectionState = "connecting" | "live" | "rest" | "error";

export type ThemeMode = "night" | "day";

export interface SettlementSnapshot {
  blocks: ConfirmedBlock[];
  mempool: MempoolStats;
  fees: RecommendedFees;
  projectedBlocks: ProjectedBlock[];
  lastUpdatedMs: number;
}
