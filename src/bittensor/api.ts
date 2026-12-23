import { labs } from "./campus";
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
  labs: BittensorLabLive[];
  sourceLabel: string;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function scoreFromEmission(percent: number | null, maxPercent: number): number {
  if (percent === null || maxPercent <= 0) return 50;
  return Math.max(1, Math.min(100, Math.round((percent / maxPercent) * 100)));
}

export const BITTENSOR_DEMO_SNAPSHOT: BittensorLiveSnapshot = {
  block: null,
  subnetCount: labs.length,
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
  const ids = labs.map((lab) => lab.id).join(",");
  const [subnetRaw, emissionRaw] = await Promise.all([
    fetchJson(`${TAO_DATA_BASE}/subnets/latest?netuids=${ids}`, { signal }),
    fetchJson(`${TAO_DATA_BASE}/subnet-emissions/latest?netuids=${ids}`, { signal }),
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
  const emissions = new Map<number, { percent: number | null; perDay: number | null; block: number | null }>();
  let block: number | null = num((emissionRaw as { as_of_block?: unknown }).as_of_block)
    ?? num((subnetRaw as { as_of_block?: unknown }).as_of_block);
  for (const row of emissionRows) {
    const id = num(row.netuid);
    if (id === null) continue;
    emissions.set(id, {
      percent: num(row.emission_percent),
      perDay: num(row.emissions_per_day_tao),
      block: num(row.block_number),
    });
    if (block === null) block = num(row.block_number);
  }

  const percents = labs.map((lab) => emissions.get(lab.id)?.percent ?? 0);
  const maxPercent = Math.max(...percents, 0.0001);
  const liveLabs = labs.map((lab) => {
    const emission = emissions.get(lab.id);
    const meta = names.get(lab.id);
    return {
      id: lab.id,
      name: meta?.name ?? lab.name,
      emissionPercent: emission?.percent ?? null,
      emissionsPerDayTao: emission?.perDay ?? null,
      txCount: meta?.txCount ?? null,
      volume24hTao: meta?.volume ?? null,
      score: scoreFromEmission(emission?.percent ?? null, maxPercent),
    };
  });

  if (liveLabs.every((lab) => lab.emissionPercent === null)) {
    throw new Error("Bittensor public API returned no campus subnet emissions");
  }

  return {
    block,
    subnetCount: labs.length,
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
