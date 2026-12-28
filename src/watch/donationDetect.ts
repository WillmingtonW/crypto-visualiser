import { BLOCKCHAIR_BASE, fetchCardanoJson, NotFoundError } from "../cardano/api";
import { fetchJson } from "../data/http";
import { MEMPOOL_REST_BASE } from "../data/mempoolApi";
import { MIDNIGHT_INDEXER_URL } from "../midnight/api";
import type { SupportNetworkConfig, SupportNetworkId } from "../config/support";
import type { IncomingDonation } from "../config/incomingDonation";
import {
  netLovelaceForAddress,
  normalizeBlockchairAddressTxs,
  normalizeBlockchairTx,
} from "./cardanoWatch";
import { netSatsForAddress, type MempoolTx } from "./bitcoinWatch";
import { decodeSs58, freeBalanceRao, systemAccountKey, toHex } from "./substrate";

export const BASE_RPC_URL = "https://mainnet.base.org";
export const BITTENSOR_RPC_URL = "https://entrypoint-finney.opentensor.ai:443";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export interface DonationScratch {
  baseline?: Set<string>;
  locked?: IncomingDonation;
  balance?: bigint;
  fromBlock?: number;
  height?: number;
  accountHex?: string;
}

function padAddress(address: string): string {
  return `0x${address.replace(/^0x/i, "").toLowerCase().padStart(64, "0")}`;
}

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

function hexNumber(value: unknown): number {
  if (typeof value !== "string" || !value.startsWith("0x")) throw new Error("Expected hex quantity");
  return Number.parseInt(value, 16);
}

async function pollBitcoin(address: string, signal: AbortSignal, scratch: DonationScratch): Promise<IncomingDonation | null> {
  if (scratch.locked) {
    const tx = await fetchJson(`${MEMPOOL_REST_BASE}/tx/${scratch.locked.txid}`, { signal }) as MempoolTx;
    scratch.locked = {
      ...scratch.locked,
      status: tx.status.confirmed ? "confirmed" : "pending",
      blockHeight: tx.status.confirmed ? (tx.status.block_height ?? null) : null,
    };
    return scratch.locked;
  }
  const history = await fetchJson(`${MEMPOOL_REST_BASE}/address/${address}/txs`, { signal }) as MempoolTx[];
  const incoming = history.filter((tx) => netSatsForAddress(tx, address) > 0);
  if (!scratch.baseline) {
    scratch.baseline = new Set(incoming.map((tx) => tx.txid));
    return null;
  }
  const fresh = incoming.find((tx) => !scratch.baseline!.has(tx.txid));
  if (!fresh) return null;
  scratch.locked = {
    network: "bitcoin",
    txid: fresh.txid,
    status: fresh.status.confirmed ? "confirmed" : "pending",
    blockHeight: fresh.status.confirmed ? (fresh.status.block_height ?? null) : null,
    netuid: null,
  };
  return scratch.locked;
}

async function pollCardano(address: string, signal: AbortSignal, scratch: DonationScratch): Promise<IncomingDonation | null> {
  if (scratch.locked) {
    try {
      const raw = await fetchCardanoJson(`${BLOCKCHAIR_BASE}/raw/transaction/${scratch.locked.txid}`, { signal });
      const tx = normalizeBlockchairTx(raw, scratch.locked.txid);
      if (tx) {
        scratch.locked = {
          ...scratch.locked,
          status: tx.blockHeight !== null ? "confirmed" : "pending",
          blockHeight: tx.blockHeight,
        };
      }
    } catch (err) {
      if (!(err instanceof NotFoundError)) throw err;
    }
    return scratch.locked;
  }
  let history = [] as ReturnType<typeof normalizeBlockchairAddressTxs>;
  try {
    history = normalizeBlockchairAddressTxs(
      await fetchCardanoJson(`${BLOCKCHAIR_BASE}/raw/address/${address}`, { signal }),
      address,
    );
  } catch (err) {
    if (!(err instanceof NotFoundError)) throw err;
  }
  if (!scratch.baseline) {
    scratch.baseline = new Set(history.map((tx) => tx.txid));
    return null;
  }
  const fresh = history.find((tx) => !scratch.baseline!.has(tx.txid));
  if (!fresh) return null;
  let blockHeight = fresh.blockHeight;
  let incoming = netLovelaceForAddress(fresh, address) > 0
    || fresh.outputs.some((out) => out.address === address && out.lovelace > 0);
  try {
    const raw = await fetchCardanoJson(`${BLOCKCHAIR_BASE}/raw/transaction/${fresh.txid}`, { signal });
    const full = normalizeBlockchairTx(raw, fresh.txid);
    if (full) {
      blockHeight = full.blockHeight;
      incoming = full.outputs.some((out) => out.address === address && out.lovelace > 0);
    }
  } catch (err) {
    if (!(err instanceof NotFoundError)) throw err;
  }
  scratch.baseline.add(fresh.txid);
  if (!incoming) return null;
  scratch.locked = {
    network: "cardano",
    txid: fresh.txid,
    status: blockHeight !== null ? "confirmed" : "pending",
    blockHeight,
    netuid: null,
  };
  return scratch.locked;
}

async function pollBase(address: string, signal: AbortSignal, scratch: DonationScratch): Promise<IncomingDonation | null> {
  if (scratch.locked) return scratch.locked;
  const latest = hexNumber(await rpc(BASE_RPC_URL, "eth_blockNumber", [], signal));
  const balanceHex = await rpc(BASE_RPC_URL, "eth_getBalance", [address, "latest"], signal);
  const balance = typeof balanceHex === "string" ? BigInt(balanceHex) : 0n;
  if (scratch.fromBlock === undefined || scratch.balance === undefined) {
    scratch.fromBlock = latest;
    scratch.balance = balance;
    return null;
  }
  const from = scratch.fromBlock + 1;
  const to = Math.min(latest, from + 5);
  if (from <= latest) {
    const logs = await rpc(BASE_RPC_URL, "eth_getLogs", [{
      fromBlock: `0x${from.toString(16)}`,
      toBlock: `0x${to.toString(16)}`,
      topics: [TRANSFER_TOPIC, null, padAddress(address)],
    }], signal);
    if (Array.isArray(logs)) {
      for (const log of logs) {
        if (typeof log !== "object" || log === null) continue;
        const data = (log as { data?: unknown }).data;
        const hash = (log as { transactionHash?: unknown }).transactionHash;
        const block = (log as { blockNumber?: unknown }).blockNumber;
        if (typeof data === "string" && BigInt(data) > 0n && typeof hash === "string") {
          scratch.locked = {
            network: "ethereum",
            txid: hash,
            status: "confirmed",
            blockHeight: typeof block === "string" ? hexNumber(block) : null,
            netuid: null,
          };
          return scratch.locked;
        }
      }
    }
    if (balance > scratch.balance) {
      for (let height = from; height <= to; height++) {
        const block = await rpc(BASE_RPC_URL, "eth_getBlockByNumber", [`0x${height.toString(16)}`, true], signal);
        const txs = typeof block === "object" && block !== null ? (block as { transactions?: unknown }).transactions : null;
        if (!Array.isArray(txs)) continue;
        for (const tx of txs) {
          if (typeof tx !== "object" || tx === null) continue;
          const toAddr = (tx as { to?: unknown }).to;
          const value = (tx as { value?: unknown }).value;
          const hash = (tx as { hash?: unknown }).hash;
          if (typeof toAddr === "string" && toAddr.toLowerCase() === address.toLowerCase()
            && typeof value === "string" && BigInt(value) > 0n && typeof hash === "string") {
            scratch.locked = {
              network: "ethereum",
              txid: hash,
              status: "confirmed",
              blockHeight: height,
              netuid: null,
            };
            scratch.balance = balance;
            scratch.fromBlock = to;
            return scratch.locked;
          }
        }
      }
    }
    scratch.fromBlock = to;
  }
  // Keep the pre-increase balance until the paying transaction is found.
  if (balance <= scratch.balance) scratch.balance = balance;
  if (balance > scratch.balance) {
    return {
      network: "ethereum",
      txid: `pending:${balance.toString()}`,
      status: "pending",
      blockHeight: null,
      netuid: null,
    };
  }
  return null;
}

async function pollBittensor(address: string, signal: AbortSignal, scratch: DonationScratch): Promise<IncomingDonation | null> {
  if (scratch.locked) return scratch.locked;
  const account = decodeSs58(address);
  const accountHex = toHex(account);
  scratch.accountHex = accountHex;
  const key = await systemAccountKey(account);
  const storage = await rpc(BITTENSOR_RPC_URL, "state_getStorage", [key], signal);
  const free = freeBalanceRao(typeof storage === "string" ? storage : null);
  const header = await rpc(BITTENSOR_RPC_URL, "chain_getHeader", [], signal);
  const head = typeof header === "object" && header !== null && typeof (header as { number?: unknown }).number === "string"
    ? hexNumber((header as { number: string }).number)
    : 0;
  if (scratch.balance === undefined || scratch.height === undefined) {
    scratch.balance = free;
    scratch.height = head;
    return null;
  }
  if (free <= scratch.balance) {
    scratch.height = head;
    return null;
  }
  const pending: IncomingDonation = {
    network: "bittensor",
    txid: `pending:${free.toString()}`,
    status: "pending",
    blockHeight: null,
    netuid: null,
  };
  const start = Math.max(scratch.height + 1, head - 24);
  for (let height = head; height >= start; height--) {
    const hash = await rpc(BITTENSOR_RPC_URL, "chain_getBlockHash", [height], signal);
    if (typeof hash !== "string") continue;
    const block = await rpc(BITTENSOR_RPC_URL, "chain_getBlock", [hash], signal);
    const extrinsics = typeof block === "object" && block !== null
      ? (block as { block?: { extrinsics?: unknown } }).block?.extrinsics
      : null;
    if (!Array.isArray(extrinsics)) continue;
    const index = extrinsics.findIndex((ext) => typeof ext === "string" && ext.toLowerCase().includes(accountHex));
    if (index >= 0) {
      scratch.locked = {
        network: "bittensor",
        txid: `${hash}:${index}`,
        status: "confirmed",
        blockHeight: height,
        netuid: null,
      };
      scratch.balance = free;
      return scratch.locked;
    }
  }
  return pending;
}

async function midnightQuery(query: string, signal: AbortSignal): Promise<unknown> {
  const payload = await fetchJson(MIDNIGHT_INDEXER_URL, {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (typeof payload !== "object" || payload === null) throw new Error("Unexpected Midnight indexer response");
  const data = (payload as { data?: unknown }).data;
  if (!data) throw new Error("Midnight indexer returned no data");
  return data;
}

interface MidnightPay {
  hash: string;
  height: number;
}

function payingTxs(block: unknown, address: string): MidnightPay[] {
  if (typeof block !== "object" || block === null) return [];
  const height = (block as { height?: unknown }).height;
  const txs = (block as { transactions?: unknown }).transactions;
  if (typeof height !== "number" || !Array.isArray(txs)) return [];
  const found: MidnightPay[] = [];
  for (const tx of txs) {
    if (typeof tx !== "object" || tx === null) continue;
    const hash = (tx as { hash?: unknown }).hash;
    const outputs = (tx as { unshieldedCreatedOutputs?: unknown }).unshieldedCreatedOutputs;
    if (typeof hash !== "string" || !Array.isArray(outputs)) continue;
    const paid = outputs.some((out) => {
      if (typeof out !== "object" || out === null) return false;
      const owner = (out as { owner?: unknown }).owner;
      const value = (out as { value?: unknown }).value;
      const amount = typeof value === "string" || typeof value === "number" ? Number(value) : 0;
      return typeof owner === "string" && owner.toLowerCase() === address.toLowerCase() && amount > 0;
    });
    if (paid) found.push({ hash, height });
  }
  return found;
}

async function pollMidnight(address: string, signal: AbortSignal, scratch: DonationScratch): Promise<IncomingDonation | null> {
  if (scratch.locked) return scratch.locked;
  const tip = await midnightQuery("{ block { height } }", signal) as { block?: { height?: number } };
  const head = tip.block?.height;
  if (typeof head !== "number") throw new Error("Midnight indexer returned no tip");
  const fields = "height transactions { hash unshieldedCreatedOutputs { owner value } }";
  if (scratch.height === undefined) {
    const seen = new Set<string>();
    for (let height = Math.max(1, head - 11); height <= head; height++) {
      const data = await midnightQuery(`{ block(offset: { height: ${height} }) { ${fields} } }`, signal) as { block?: unknown };
      for (const tx of payingTxs(data.block, address)) seen.add(tx.hash);
    }
    scratch.baseline = seen;
    scratch.height = head;
    return null;
  }
  const start = scratch.height + 1;
  for (let height = start; height <= head; height++) {
    const data = await midnightQuery(`{ block(offset: { height: ${height} }) { ${fields} } }`, signal) as { block?: unknown };
    const fresh = payingTxs(data.block, address).find((tx) => !scratch.baseline?.has(tx.hash));
    if (fresh) {
      scratch.locked = {
        network: "midnight",
        txid: fresh.hash,
        status: "confirmed",
        blockHeight: fresh.height,
        netuid: null,
      };
      return scratch.locked;
    }
  }
  scratch.height = head;
  return null;
}

export function donationPollMs(network: SupportNetworkId): number {
  if (network === "bitcoin") return 8_000;
  if (network === "cardano") return 25_000;
  if (network === "ethereum") return 12_000;
  return 15_000;
}

export async function pollIncomingDonation(
  support: SupportNetworkConfig,
  signal: AbortSignal,
  scratch: DonationScratch,
): Promise<IncomingDonation | null> {
  if (support.network === "bitcoin") return pollBitcoin(support.address, signal, scratch);
  if (support.network === "cardano") return pollCardano(support.address, signal, scratch);
  if (support.network === "ethereum") return pollBase(support.address, signal, scratch);
  if (support.network === "bittensor") return pollBittensor(support.address, signal, scratch);
  return pollMidnight(support.address, signal, scratch);
}
