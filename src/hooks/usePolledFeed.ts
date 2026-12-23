import { useCallback, useEffect, useRef, useState } from "react";

export type FeedMode = "live" | "demo" | "connecting" | "error";

export interface PolledFeed<T> {
  data: T | null;
  mode: FeedMode;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdatedMs: number | null;
  refresh: () => void;
}

/**
 * Lightweight poller. Runs only while `active`, pauses when the document is hidden,
 * and keeps the last good snapshot if a later request fails.
 */
export function usePolledFeed<T>(
  active: boolean,
  loader: (signal: AbortSignal) => Promise<T>,
  intervalMs: number,
  demo: boolean,
  demoValue: T,
): PolledFeed<T> {
  const [data, setData] = useState<T | null>(demo ? demoValue : null);
  const [mode, setMode] = useState<FeedMode>(demo ? "demo" : "connecting");
  const [loading, setLoading] = useState(!demo);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(demo ? Date.now() : null);
  const runRef = useRef<(manual: boolean) => Promise<void>>(async () => {});
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    if (!active) return;
    if (demo) {
      setData(demoValue);
      setMode("demo");
      setLoading(false);
      setRefreshing(false);
      setError(null);
      setLastUpdatedMs(Date.now());
      return;
    }

    const controller = new AbortController();
    let timer: number | null = null;
    let disposed = false;
    let running = false;

    const run = async (manual: boolean) => {
      if (running || disposed) return;
      running = true;
      if (manual) setRefreshing(true);
      try {
        const next = await loaderRef.current(controller.signal);
        if (controller.signal.aborted || disposed) return;
        setData(next);
        setMode("live");
        setError(null);
        setLastUpdatedMs(Date.now());
      } catch (err) {
        if (controller.signal.aborted || disposed) return;
        setError(err instanceof Error ? err.message : "Failed to reach the public API");
        setMode((prev) => (prev === "live" ? "live" : "error"));
      } finally {
        running = false;
        if (!controller.signal.aborted && !disposed) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    runRef.current = run;

    const schedule = () => {
      if (disposed) return;
      timer = window.setTimeout(async () => {
        if (document.visibilityState === "visible") await run(false);
        schedule();
      }, intervalMs);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void run(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    void run(false).then(schedule);

    return () => {
      disposed = true;
      controller.abort();
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, demo, demoValue, intervalMs]);

  const refresh = useCallback(() => {
    void runRef.current(true);
  }, []);

  return { data, mode, loading, refreshing, error, lastUpdatedMs, refresh };
}
