import { fetchJson, hexToBigInt, hexToNumber } from "../data/http";

export const ETH_RPC_URL = "https://ethereum-rpc.publicnode.com";
export const ETH_BEACON_URL = "https://ethereum-beacon-api.publicnode.com";
export const ETH_RPC_FALLBACK = "https://eth.drpc.org";

export interface EthereumLiveSnapshot {
  blockNumber: number;
  gasPriceWei: bigint;
  baseFeeWei: bigint | null;
  txCount: number;
  gasUsed: number | null;
  gasLimit: number | null;
  slot: number | null;
  timestampMs: number | null;
  sourceLabel: string;
}

export const ETHEREUM_DEMO_SNAPSHOT: EthereumLiveSnapshot = {
  blockNumber: 21_000_000,
  gasPriceWei: 12_000_000_000n,
  baseFeeWei: 11_000_000_000n,
  txCount: 148,
  gasUsed: 12_400_000,
  gasLimit: 30_000_000,
  slot: 9_800_000,
  timestampMs: Date.now(),
  sourceLabel: "Demo snapshot (forced Demo mode)",
};

async function rpc(url: string, method: string, params: unknown[], signal: AbortSignal): Promise<unknown> {
  const payload = await fetchJson(url, {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (typeof payload !== "object" || payload === null || !("result" in payload)) {
    throw new Error(`Unexpected ${method} response`);
  }
  return (payload as { result: unknown }).result;
}

async function readExecution(url: string, signal: AbortSignal) {
  const [blockHex, gasHex, block] = await Promise.all([
    rpc(url, "eth_blockNumber", [], signal),
    rpc(url, "eth_gasPrice", [], signal),
    rpc(url, "eth_getBlockByNumber", ["latest", false], signal),
  ]);
  const blockNumber = hexToNumber(blockHex);
  const gasPriceWei = hexToBigInt(gasHex);
  if (blockNumber === null || gasPriceWei === null || typeof block !== "object" || block === null) {
    throw new Error("Unexpected Ethereum RPC payload");
  }
  const latest = block as Record<string, unknown>;
  const txs = Array.isArray(latest.transactions) ? latest.transactions.length : 0;
  const timestamp = hexToNumber(latest.timestamp);
  return {
    blockNumber,
    gasPriceWei,
    baseFeeWei: hexToBigInt(latest.baseFeePerGas),
    txCount: txs,
    gasUsed: hexToNumber(latest.gasUsed),
    gasLimit: hexToNumber(latest.gasLimit),
    timestampMs: timestamp !== null ? timestamp * 1000 : null,
  };
}

async function readSlot(signal: AbortSignal): Promise<number | null> {
  try {
    const payload = await fetchJson(`${ETH_BEACON_URL}/eth/v1/beacon/headers/head`, { signal, timeoutMs: 8_000 });
    if (typeof payload !== "object" || payload === null) return null;
    const slot = (payload as { data?: { header?: { message?: { slot?: string } } } }).data?.header?.message?.slot;
    const n = slot ? Number(slot) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export async function fetchEthereumSnapshot(signal: AbortSignal): Promise<EthereumLiveSnapshot> {
  let execution;
  let sourceLabel = "PublicNode Ethereum RPC";
  try {
    execution = await readExecution(ETH_RPC_URL, signal);
  } catch (err) {
    if (signal.aborted) throw err;
    execution = await readExecution(ETH_RPC_FALLBACK, signal);
    sourceLabel = "dRPC Ethereum RPC";
  }
  const slot = await readSlot(signal);
  return { ...execution, slot, sourceLabel };
}

export function formatGwei(wei: bigint | null): string {
  if (wei === null) return "—";
  const gwei = Number(wei) / 1e9;
  if (!Number.isFinite(gwei)) return "—";
  if (gwei >= 10) return `${gwei.toFixed(1)} gwei`;
  if (gwei >= 1) return `${gwei.toFixed(2)} gwei`;
  return `${gwei.toFixed(3)} gwei`;
}
