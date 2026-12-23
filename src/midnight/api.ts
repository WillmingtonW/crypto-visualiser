import { fetchJson } from "../data/http";
import { simulateNightSnapshot } from "./demoData";
import type { NightDemoSnapshot } from "./types";

export const MIDNIGHT_INDEXER_URL = "https://api.dust.pub/api/v4/graphql";

interface MidnightTip {
  height: number;
  timestampMs: number;
  txCount: number;
  epoch: number | null;
}

async function queryIndexer(query: string, signal: AbortSignal): Promise<unknown> {
  const payload = await fetchJson(MIDNIGHT_INDEXER_URL, {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (typeof payload !== "object" || payload === null) throw new Error("Unexpected Midnight indexer response");
  const data = (payload as { data?: unknown; errors?: { message?: string }[] }).data;
  if (!data) {
    const message = (payload as { errors?: { message?: string }[] }).errors?.[0]?.message;
    throw new Error(message || "Midnight indexer returned no data");
  }
  return data;
}

export async function fetchMidnightTip(signal: AbortSignal): Promise<MidnightTip> {
  const data = await queryIndexer(
    "{ block { height timestamp transactions { hash } } currentEpochInfo { epochNo } }",
    signal,
  ) as {
    block?: { height?: number; timestamp?: number; transactions?: unknown[] };
    currentEpochInfo?: { epochNo?: number };
  };
  const height = data.block?.height;
  const timestamp = data.block?.timestamp;
  if (typeof height !== "number" || typeof timestamp !== "number") {
    throw new Error("Midnight indexer returned an incomplete tip");
  }
  return {
    height,
    timestampMs: timestamp,
    txCount: Array.isArray(data.block?.transactions) ? data.block!.transactions!.length : 0,
    epoch: typeof data.currentEpochInfo?.epochNo === "number" ? data.currentEpochInfo.epochNo : null,
  };
}

/** Keep district geometry; stamp live tip, epoch and recent transaction activity onto the snapshot. */
export function applyMidnightTip(base: NightDemoSnapshot, tip: MidnightTip): NightDemoSnapshot {
  const buildings = base.buildings.map((building) => {
    const offset = Math.max(0, base.tipHeight - building.block.height);
    const height = Math.max(1, tip.height - offset);
    const nightActivity = building.isPlaza
      ? Math.max(1, tip.txCount * 40 + 80)
      : building.block.nightActivity;
    return {
      ...building,
      block: {
        ...building.block,
        height,
        timestamp: building.isPlaza ? tip.timestampMs : building.block.timestamp,
        nightActivity,
        label: building.isPlaza ? "Night mark plaza · live tip" : building.block.label,
      },
    };
  });
  return {
    tipHeight: tip.height,
    buildings,
    sourceLabel: `Live · dust.pub Midnight indexer${tip.epoch !== null ? ` · epoch ${tip.epoch}` : ""} · ${tip.txCount} tx in tip`,
    lastUpdatedMs: Date.now(),
  };
}

export async function fetchLiveNightSnapshot(signal: AbortSignal): Promise<NightDemoSnapshot> {
  const tip = await fetchMidnightTip(signal);
  return applyMidnightTip(simulateNightSnapshot(tip.timestampMs), tip);
}
