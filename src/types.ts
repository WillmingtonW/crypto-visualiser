export interface MarketCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  total_volume: number;
  price_change_percentage_24h: number | null;
  market_cap_rank: number;
}

export interface GlobalStats {
  active_cryptocurrencies: number;
  markets: number;
  total_market_cap: { usd: number };
  total_volume: { usd: number };
  market_cap_percentage: { btc: number };
  market_cap_change_percentage_24h_usd: number;
}

export interface PriceChart {
  prices: [number, number][];
}

export interface RecommendedFees {
  fastestFee: number;
  halfHourFee: number;
  hourFee: number;
  economyFee: number;
  minimumFee: number;
}

export interface MempoolInfo {
  count: number;
  vsize: number;
  total_fee: number;
  fee_histogram: [number, number][];
}

export interface ProjectedBlock {
  blockVSize: number;
  nTx: number;
  totalFees: number;
  medianFee: number;
}

export interface MinedBlock {
  id: string;
  height: number;
  timestamp: number;
  tx_count: number;
  size: number;
  extras?: {
    totalFees?: number;
    medianFee?: number;
    pool?: { name?: string };
  };
}

export interface MarketBoard {
  coins: MarketCoin[];
  global: GlobalStats | null;
}

export interface MempoolBoard {
  fees: RecommendedFees;
  mempool: MempoolInfo;
  projected: ProjectedBlock[];
  tipHeight: number;
}
