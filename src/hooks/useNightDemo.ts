import { useCallback, useEffect, useRef, useState } from "react";
import { fetchNightDistrictSnapshot, simulateNightSnapshot } from "../midnight/demoData";
import { fetchLiveNightSnapshot } from "../midnight/api";
import type { NightDemoSnapshot } from "../midnight/types";
import type { ConnectionState } from "../data/types";
import { useDemoMode } from "../config/demoMode";

export interface NightLiveMeta {
  tipHeight: number | null;
  connection: ConnectionState;
  refreshing: boolean;
  refresh: () => void;
}

/**
 * Demo data loop for Night District. Only runs while `active` so disabled tabs
 * never start timers or fetches.
 */
export function useNightDemo(active: boolean) {
  const { demo } = useDemoMode();
  const [snapshot, setSnapshot] = useState<NightDemoSnapshot>(() => simulateNightSnapshot());
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    if (!active) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setRefreshing(true);
    const load = demo ? fetchNightDistrictSnapshot(controller.signal) : fetchLiveNightSnapshot(controller.signal);
    void load
      .then((next) => {
        if (controller.signal.aborted) return;
        setSnapshot(demo ? { ...next, sourceLabel: "Demo sim (forced Demo mode)" } : next);
        setLive(!demo);
        setConnection("rest");
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        const fallback = simulateNightSnapshot(Date.now());
        setSnapshot({
          ...fallback,
          sourceLabel: "Demo sim (Midnight live indexer unavailable)",
        });
        setLive(false);
        setConnection("error");
        setError(err instanceof Error ? err.message : "Failed to refresh Night data");
      })
      .finally(() => {
        if (!controller.signal.aborted) setRefreshing(false);
      });
  }, [active, demo]);

  useEffect(() => {
    if (!active) return;
    refresh();

    const timer = window.setInterval(() => {
      if (demo || !live) {
        const next = simulateNightSnapshot(Date.now());
        setSnapshot(demo ? { ...next, sourceLabel: "Demo sim (forced Demo mode)" } : next);
        setConnection("rest");
      } else {
        refresh();
      }
    }, demo || !live ? 8_000 : 20_000);

    return () => {
      request.current?.abort();
      window.clearInterval(timer);
    };
  }, [active, demo, live, refresh]);

  return {
    snapshot,
    connection,
    refreshing,
    error,
    refresh,
    live,
    loading: connection === "connecting" && snapshot.buildings.length === 0,
  };
}
