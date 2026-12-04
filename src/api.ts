import type {
  GlobalStats,
  MarketBoard,
  MarketCoin,
  MempoolBoard,
  MempoolInfo,
  MinedBlock,
  PriceChart,
  ProjectedBlock,
  RecommendedFees,
} from "./types";

const COINGECKO = "https://api.coingecko.com/api/v3";
const MEMPOOL = "https://mempool.space/api";
const TTL_MS = 60_000;

interface CacheEntry {
  at: number;
  data: unknown;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();
let cacheGeneration = 0;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, host: string) {
    super(
      status === 429
        ? `The public API at ${host} is rate limiting requests.`
        : `The public API at ${host} returned ${status}.`,
    );
    this.name = "ApiError";
    this.status = status;
  }
}

export function clearCache(): void {
  cacheGeneration += 1;
  cache.clear();
  inflight.clear();
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return "The public API is rate limiting requests. Wait about a minute, then refresh.";
  }
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) {
    return "Could not reach the public API. Check the connection and try again.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong while loading public data.";
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new ApiError(response.status, new URL(url).host);
  }
  return response.json() as Promise<T>;
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data as T;
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const generation = cacheGeneration;
  const promise = load()
    .then((data) => {
      if (generation === cacheGeneration) cache.set(key, { at: Date.now(), data });
      return data;
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

export function getMarkets(): Promise<MarketCoin[]> {
  const params = new URLSearchParams({
    vs_currency: "usd",
    order: "market_cap_desc",
    per_page: "20",
    page: "1",
    price_change_percentage: "24h",
  });
  return cached("markets", () => getJson<MarketCoin[]>(`${COINGECKO}/coins/markets?${params}`));
}

export function getGlobal(): Promise<GlobalStats> {
  return cached("global", async () => {
    const body = await getJson<{ data: GlobalStats }>(`${COINGECKO}/global`);
    return body.data;
  });
}

export function getPriceChart(coinId: string, days: 1 | 7 | 30): Promise<PriceChart> {
  const params = new URLSearchParams({ vs_currency: "usd", days: String(days) });
  return cached(`chart:${coinId}:${days}`, () =>
    getJson<PriceChart>(`${COINGECKO}/coins/${encodeURIComponent(coinId)}/market_chart?${params}`),
  );
}

export async function loadMarketBoard(): Promise<MarketBoard> {
  const [markets, global] = await Promise.allSettled([getMarkets(), getGlobal()]);
  if (markets.status === "rejected") throw markets.reason;
  return {
    coins: markets.value,
    global: global.status === "fulfilled" ? global.value : null,
  };
}

export async function loadMempoolBoard(): Promise<MempoolBoard> {
  const [fees, mempool, projected, tipHeight] = await Promise.all([
    cached("fees", () => getJson<RecommendedFees>(`${MEMPOOL}/v1/fees/recommended`)),
    cached("mempool", () => getJson<MempoolInfo>(`${MEMPOOL}/mempool`)),
    cached("projected", () => getJson<ProjectedBlock[]>(`${MEMPOOL}/v1/fees/mempool-blocks`)),
    cached("tip", () => getJson<number>(`${MEMPOOL}/blocks/tip/height`)),
  ]);
  return { fees, mempool, projected, tipHeight };
}

export function getBlocks(): Promise<MinedBlock[]> {
  return cached("blocks", () => getJson<MinedBlock[]>(`${MEMPOOL}/v1/blocks`));
}
