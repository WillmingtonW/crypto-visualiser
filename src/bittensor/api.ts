import { labs } from "./campus";
import { rankSubnets, type RankedSubnet } from "./rank";
import { fetchJson } from "../data/http";

export const TAO_DATA_BASE = "https://api.tao.com/data/v1";

export interface BittensorLabLive {
  id: number;
  name: string;
  emissionPercent: number | null;
  emissionsPerDayTao: number | null;
  txCount: number | null;
  volume24hTao: number | null;
  score: number;
}

export interface BittensorLiveSnapshot {
  block: number | null;
  subnetCount: number;
  ranked: RankedSubnet[];
  labs: BittensorLabLive[];
  sourceLabel: string;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

export const BITTENSOR_DEMO_SNAPSHOT: BittensorLiveSnapshot = {
  block: null,
  subnetCount: labs.length,
  ranked: rankSubnets(labs.map((lab) => ({
    id: lab.id,
    name: lab.name,
    transactionCount: lab.score,
    volume24hTao: lab.emissions,
    emissionPercent: lab.emissions,
    emissionsPerDayTao: null,
  }))),
  labs: labs.map((lab) => ({
    id: lab.id,
    name: lab.name,
    emissionPercent: lab.emissions,
    emissionsPerDayTao: null,
    txCount: null,
    volume24hTao: null,
    score: lab.score,
  })),
  sourceLabel: "Demo campus metrics (forced Demo mode)",
};

export async function fetchBittensorSnapshot(signal: AbortSignal): Promise<BittensorLiveSnapshot> {
  const [subnetRaw, emissionRaw] = await Promise.all([
    fetchJson(`${TAO_DATA_BASE}/subnets/latest`, { signal }),
    fetchJson(`${TAO_DATA_BASE}/subnet-emissions/latest`, { signal }),
  ]);

  const subnetRows = embeddedRows(subnetRaw, "subnets");
  const emissionRows = embeddedRows(emissionRaw, "subnet_emissions");
  const names = new Map<number, { name: string; txCount: number | null; volume: number | null }>();
  for (const row of subnetRows) {
    const id = num(row.netuid);
    if (id === null) continue;
    names.set(id, {
      name: typeof row.name === "string" && row.name ? row.name : `SN${id}`,
      txCount: num(row.transaction_count),
      volume: num(row.volume_24h_tao),
    });
  }
  const emissions = new Map<number, { percent: number | null; perDay: number | null }>();
  let block: number | null = num((emissionRaw as { as_of_block?: unknown }).as_of_block)
    ?? num((subnetRaw as { as_of_block?: unknown }).as_of_block);
  for (const row of emissionRows) {
    const id = num(row.netuid);
    if (id === null) continue;
    emissions.set(id, {
      percent: num(row.emission_percent),
      perDay: num(row.emissions_per_day_tao),
    });
    if (block === null) block = num(row.block_number);
  }

  const ranked = rankSubnets(
    [...names.keys()].map((id) => {
      const meta = names.get(id)!;
      const emission = emissions.get(id);
      return {
        id,
        name: meta.name,
        transactionCount: meta.txCount,
        volume24hTao: meta.volume,
        emissionPercent: emission?.percent ?? null,
        emissionsPerDayTao: emission?.perDay ?? null,
      };
    }),
  );

  if (ranked.length === 0 || ranked.every((row) => row.emissionPercent === null && row.transactionCount === null)) {
    throw new Error("Bittensor public API returned no subnet activity");
  }

  const maxPercent = Math.max(...ranked.map((row) => row.emissionPercent ?? 0), 0.0001);
  const liveLabs = ranked.map((row) => ({
    id: row.id,
    name: row.name,
    emissionPercent: row.emissionPercent,
    emissionsPerDayTao: row.emissionsPerDayTao,
    txCount: row.transactionCount,
    volume24hTao: row.volume24hTao,
    score: row.emissionPercent === null || maxPercent <= 0
      ? 50
      : Math.max(1, Math.min(100, Math.round((row.emissionPercent / maxPercent) * 100))),
  }));

  return {
    block,
    subnetCount: ranked.length,
    ranked,
    labs: liveLabs,
    sourceLabel: "tao.com public Data API",
  };
}

function embeddedRows(raw: unknown, key: string): Record<string, unknown>[] {
  if (typeof raw !== "object" || raw === null) return [];
  const embedded = (raw as { _embedded?: Record<string, unknown> })._embedded;
  const rows = embedded?.[key];
  return Array.isArray(rows) ? rows.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null) : [];
}
