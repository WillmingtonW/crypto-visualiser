import { SLOT_FORMS, type Lab } from "./campus";

export const CAMPUS_GROUP_SIZE = 8;

/** Live fields already used by the campus feed. */
export interface RankableSubnet {
  id: number;
  name: string;
  transactionCount: number | null;
  volume24hTao: number | null;
  emissionPercent: number | null;
  emissionsPerDayTao: number | null;
}

export interface RankedSubnet extends RankableSubnet {
  popularity: number;
}

function n(value: number | null | undefined): number {
  return value !== null && value !== undefined && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function norm(value: number, max: number): number {
  return max > 0 ? value / max : 0;
}

/**
 * Popularity from live activity and recognition.
 * Activity: transaction count and 24h volume. Recognition: emission share.
 * Root (netuid 0) is excluded — the hub is the network, not a subnet lab.
 */
export function rankSubnets(rows: readonly RankableSubnet[]): RankedSubnet[] {
  const candidates = rows.filter((row) => row.id !== 0);
  const maxTx = Math.max(0, ...candidates.map((row) => n(row.transactionCount)));
  const maxVol = Math.max(0, ...candidates.map((row) => n(row.volume24hTao)));
  const maxEm = Math.max(0, ...candidates.map((row) => n(row.emissionPercent)));

  return candidates
    .map((row) => ({
      ...row,
      popularity:
        0.55 * norm(n(row.transactionCount), maxTx) +
        0.2 * norm(n(row.volume24hTao), maxVol) +
        0.25 * norm(n(row.emissionPercent), maxEm),
    }))
    .sort((a, b) => b.popularity - a.popularity || a.id - b.id);
}

export function groupSubnets<T>(ranked: readonly T[], size = CAMPUS_GROUP_SIZE): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < ranked.length; i += size) groups.push(ranked.slice(i, i + size));
  return groups;
}

export function scoreFromEmission(percent: number | null, maxPercent: number): number {
  if (percent === null || maxPercent <= 0) return 50;
  return Math.max(1, Math.min(100, Math.round((percent / maxPercent) * 100)));
}

/** Map one popularity group onto the eight fixed campus plots and building forms. */
export function labsForGroup(ranked: readonly RankedSubnet[], groupIndex: number): Lab[] {
  const slice = ranked.slice(groupIndex * CAMPUS_GROUP_SIZE, groupIndex * CAMPUS_GROUP_SIZE + CAMPUS_GROUP_SIZE);
  const maxPercent = Math.max(0, ...slice.map((row) => n(row.emissionPercent)), 0.0001);
  return slice.map((row, index) => ({
    id: row.id,
    name: row.name || `SN${row.id}`,
    work: "Live subnet",
    form: SLOT_FORMS[index] ?? "tower",
    score: scoreFromEmission(row.emissionPercent, maxPercent),
    emissions: n(row.emissionPercent),
  }));
}

export function groupLabel(groupIndex: number, groupSize: number, leadName?: string): string {
  const start = groupIndex * CAMPUS_GROUP_SIZE + 1;
  const end = groupIndex * CAMPUS_GROUP_SIZE + groupSize;
  return leadName ? `${start}–${end} · ${leadName}` : `${start}–${end}`;
}
