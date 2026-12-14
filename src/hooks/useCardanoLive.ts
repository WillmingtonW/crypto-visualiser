import { useCallback, useEffect, useRef, useState } from "react";
import { detectCardanoSource, RateLimitError, type CardanoSource } from "../cardano/api";
import { EMPTY_EXTRAS, mergeCardanoBlocks } from "../cardano/normalize";
import { RING_SLOTS } from "../cardano/ringMapping";
import type {
  CardanoBlock,
  CardanoConnection,
  CardanoNetworkExtras,
  CardanoSourceId,
  CardanoTip,
} from "../cardano/types";

export interface LiveCardanoState {
  tip: CardanoTip | null;
  /** Newest first. */
  blocks: CardanoBlock[];
  extras: CardanoNetworkExtras;
  sourceId: CardanoSourceId | null;
  sourceLabel: string;
  connection: CardanoConnection;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdatedMs: number | null;
  /** Block height -> performance.now() when its construction animation started. */
  risingBlocks: Record<number, number>;
  refresh: () => void;
}

const CACHE_KEY = "crypto-visualiser.cardano.blocks.v1";
const KEEP_BLOCKS = 24;
const POLL_MS: Record<CardanoSourceId, number> = { "koios-proxy": 30_000, blockchair: 60_000 };
const ERROR_RETRY_MS = 45_000;
const RATE_LIMIT_RETRY_MS = 300_000;
const EXTRAS_REFRESH_MS = 300_000;
const INITIAL_RISE_COUNT = 4;
const RISE_STAGGER_MS = 700;

function isCachedBlock(value: unknown): value is CardanoBlock {
  if (typeof value !== "object" || value === null) return false;
  const b = value as Record<string, unknown>;
  return (
    typeof b.height === "number" &&
    typeof b.hash === "string" &&
    typeof b.epoch === "number" &&
    typeof b.epochSlot === "number" &&
    typeof b.absSlot === "number" &&
    typeof b.timestamp === "number" &&
    typeof b.txCount === "number" &&
    typeof b.size === "number"
  );
}

function readCache(): CardanoBlock[] {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.filter(isCachedBlock) : [];
  } catch {
    return [];
  }
}

function writeCache(blocks: CardanoBlock[]): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(blocks.slice(0, KEEP_BLOCKS)));
  } catch {
    // Storage may be unavailable (private mode, quota); the cache is only an optimisation.
  }
}

function definedOnly(extras: Partial<CardanoNetworkExtras>): Partial<CardanoNetworkExtras> {
  return Object.fromEntries(Object.entries(extras).filter(([, v]) => v !== null && v !== undefined));
}

/**
 * Live Cardano data from keyless public APIs. Polls only while `active` and the tab is visible,
 * backs off on rate limits, and caches recent blocks locally so reloads spend fewer requests.
 */
export function useCardanoLive(active: boolean): LiveCardanoState {
  const [tip, setTip] = useState<CardanoTip | null>(null);
  const [blocks, setBlocks] = useState<CardanoBlock[]>([]);
  const [extras, setExtras] = useState<CardanoNetworkExtras>(EMPTY_EXTRAS);
  const [source, setSource] = useState<CardanoSource | null>(null);
  const [connection, setConnection] = useState<CardanoConnection>("connecting");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(null);
  const [risingBlocks, setRisingBlocks] = useState<Record<number, number>>({});

  const sourceRef = useRef<CardanoSource | null>(null);
  const blocksRef = useRef<CardanoBlock[]>([]);
  const knownTipRef = useRef<number | null>(null);
  const lastExtrasAtRef = useRef(0);
  const lastRunAtRef = useRef(0);
  const runRef = useRef<(manual: boolean) => Promise<void>>(async () => {});
  const retryDelayRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) return;

    const controller = new AbortController();
    let timer: number | null = null;
    let running = false;
    let disposed = false;

    const registerRising = (fresh: number[], initial: boolean) => {
      if (fresh.length === 0) return;
      const now = performance.now();
      const ordered = [...fresh].sort((a, b) => a - b);
      const picked = initial ? ordered.slice(-INITIAL_RISE_COUNT) : ordered;
      setRisingBlocks((prev) => {
        const next = { ...prev };
        picked.forEach((height, idx) => {
          next[height] = now + idx * RISE_STAGGER_MS;
        });
        return next;
      });
    };

    const run = async (manual: boolean) => {
      if (running || disposed) return;
      running = true;
      lastRunAtRef.current = Date.now();
      if (manual) setRefreshing(true);
      retryDelayRef.current = null;

      try {
        let src = sourceRef.current;
        if (!src) {
          src = await detectCardanoSource(controller.signal);
          if (controller.signal.aborted) return;
          sourceRef.current = src;
          setSource(src);
        }

        const { tip: nextTip, extras: tipExtras } = await src.fetchTip(controller.signal);
        if (controller.signal.aborted) return;

        const windowFloor = nextTip.height - (RING_SLOTS - 1);
        const firstLoad = knownTipRef.current === null;
        let working = blocksRef.current;
        if (firstLoad) {
          working = mergeCardanoBlocks([], readCache().filter((b) => b.height <= nextTip.height), KEEP_BLOCKS);
        }

        const have = new Set(working.map((b) => b.height));
        const missing: number[] = [];
        for (let h = nextTip.height; h >= windowFloor; h--) if (!have.has(h)) missing.push(h);

        let fetched: CardanoBlock[] = [];
        if (missing.length > 0) {
          fetched = await src.fetchBlocks(missing[missing.length - 1], missing[0], controller.signal);
          if (controller.signal.aborted) return;
        }

        const merged = mergeCardanoBlocks(working, fetched, KEEP_BLOCKS);
        const previousTip = knownTipRef.current;
        const freshHeights = fetched
          .map((b) => b.height)
          .filter((h) => h >= windowFloor && (previousTip === null || h > previousTip));

        knownTipRef.current = Math.max(previousTip ?? 0, nextTip.height);
        blocksRef.current = merged;
        setBlocks(merged);
        setTip((prev) => (prev && prev.height > nextTip.height ? prev : nextTip));
        registerRising(freshHeights, firstLoad);
        writeCache(merged);

        const needExtras = Date.now() - lastExtrasAtRef.current > EXTRAS_REFRESH_MS;
        let slowExtras: Partial<CardanoNetworkExtras> = {};
        if (needExtras) {
          try {
            slowExtras = await src.fetchExtras(controller.signal);
            lastExtrasAtRef.current = Date.now();
          } catch {
            // Extras are optional enrichment; keep the previous values.
          }
        }
        if (controller.signal.aborted) return;
        setExtras((prev) => ({ ...prev, ...definedOnly(tipExtras), ...definedOnly(slowExtras) }));

        setLastUpdatedMs(Date.now());
        setConnection("rest");
        setError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof RateLimitError) {
          retryDelayRef.current = RATE_LIMIT_RETRY_MS;
          setError("Public Cardano API rate limit reached. Pausing updates for a few minutes.");
        } else {
          retryDelayRef.current = ERROR_RETRY_MS;
          setError(err instanceof Error ? err.message : "Failed to reach the public Cardano API");
        }
        setConnection(blocksRef.current.length > 0 ? "rest" : "error");
      } finally {
        running = false;
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    runRef.current = run;

    const schedule = () => {
      if (disposed) return;
      const interval = retryDelayRef.current ?? POLL_MS[sourceRef.current?.id ?? "blockchair"];
      timer = window.setTimeout(async () => {
        if (document.visibilityState === "visible") await run(false);
        schedule();
      }, interval);
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const interval = POLL_MS[sourceRef.current?.id ?? "blockchair"];
      if (Date.now() - lastRunAtRef.current > interval) void run(false);
    };
    document.addEventListener("visibilitychange", onVisible);

    void run(false).then(schedule);

    return () => {
      disposed = true;
      controller.abort();
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active]);

  const refresh = useCallback(() => {
    void runRef.current(true);
  }, []);

  return {
    tip,
    blocks,
    extras,
    sourceId: source?.id ?? null,
    sourceLabel: source?.label ?? "Public Cardano API",
    connection,
    loading,
    refreshing,
    error,
    lastUpdatedMs,
    risingBlocks,
    refresh,
  };
}
