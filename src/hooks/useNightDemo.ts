import { useCallback, useEffect, useState } from "react";
import { fetchNightDistrictSnapshot, simulateNightSnapshot } from "../midnight/demoData";
import type { NightDemoSnapshot } from "../midnight/types";
import type { ConnectionState } from "../data/types";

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
  const [snapshot, setSnapshot] = useState<NightDemoSnapshot>(() => simulateNightSnapshot());
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!active) return;
    const controller = new AbortController();
    setRefreshing(true);
    void fetchNightDistrictSnapshot(controller.signal)
      .then((next) => {
        setSnapshot(next);
        setConnection("rest");
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setConnection("error");
        setError(err instanceof Error ? err.message : "Failed to refresh Night demo data");
      })
      .finally(() => setRefreshing(false));
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setRefreshing(true);
    void fetchNightDistrictSnapshot(controller.signal)
      .then((next) => {
        setSnapshot(next);
        setConnection("rest");
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setConnection("error");
        setError(err instanceof Error ? err.message : "Failed to refresh Night demo data");
      })
      .finally(() => setRefreshing(false));

    // Slow local regen tick so DUST / tip drift without hammering anything.
    const timer = window.setInterval(() => {
      setSnapshot(simulateNightSnapshot(Date.now()));
      setConnection("rest");
    }, 8_000);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [active]);

  return {
    snapshot,
    connection,
    refreshing,
    error,
    refresh,
    loading: connection === "connecting" && snapshot.buildings.length === 0,
  };
}
