import { useCallback, useEffect, useRef, useState } from "react";
import { MEMPOOL_WS_URL } from "../data/mempoolApi";
import { mergeBlocks, parseMempoolWsMessage } from "../data/mempoolNormalize";
import {
  DATA_DELAYED_MESSAGE,
  fetchSettlementSnapshotWithRetry,
  friendlyMempoolError,
  MEMPOOL_POLL_MS,
} from "../data/mempoolRetry";
import type {
  ConfirmedBlock,
  ConnectionState,
  MempoolStats,
  ProjectedBlock,
  RecommendedFees,
} from "../data/types";

export interface LiveMempoolState {
  blocks: ConfirmedBlock[];
  mempool: MempoolStats;
  fees: RecommendedFees;
  projectedBlocks: ProjectedBlock[];
  connection: ConnectionState;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdatedMs: number | null;
  /** Map of block height -> performance.now() timestamp when it started rising. */
  risingBlocks: Record<number, number>;
  /** Incremented each time a new live block settles through the gate. */
  settlementPulseSeq: number;
  refresh: () => void;
}

const EMPTY_MEMPOOL: MempoolStats = {
  count: 0,
  vsize: 0,
  totalFee: null,
  minFee: null,
};

const EMPTY_FEES: RecommendedFees = {
  fastestFee: 1,
  halfHourFee: 1,
  hourFee: 1,
  economyFee: 1,
  minimumFee: 1,
};

const RECONNECT_BACKOFFS_MS = [2_000, 4_000, 8_000, 15_000, 30_000];

export function useMempoolLive(active = true): LiveMempoolState {
  const [blocks, setBlocks] = useState<ConfirmedBlock[]>([]);
  const [mempool, setMempool] = useState<MempoolStats>(EMPTY_MEMPOOL);
  const [fees, setFees] = useState<RecommendedFees>(EMPTY_FEES);
  const [projectedBlocks, setProjectedBlocks] = useState<ProjectedBlock[]>([]);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(null);
  const [risingBlocks, setRisingBlocks] = useState<Record<number, number>>({});
  const [settlementPulseSeq, setSettlementPulseSeq] = useState(0);

  const mempoolRef = useRef<MempoolStats>(EMPTY_MEMPOOL);
  const feesRef = useRef<RecommendedFees>(EMPTY_FEES);
  const knownTipRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const hasSnapshotRef = useRef(false);
  const wsConnectedRef = useRef(false);

  useEffect(() => {
    mempoolRef.current = mempool;
  }, [mempool]);

  useEffect(() => {
    feesRef.current = fees;
  }, [fees]);

  const registerNewTip = useCallback((nextBlocks: ConfirmedBlock[], animateInitial = false) => {
    const newest = nextBlocks[0];
    if (!newest) return;

    const prevTip = knownTipRef.current;
    if (prevTip === null) {
      knownTipRef.current = newest.height;
      if (animateInitial) {
        const now = performance.now();
        // Gently animate the newest 3 foreground blocks on initial arrival so the
        // construction rise mechanic is immediately visible without visual chaos.
        const initial: Record<number, number> = {};
        nextBlocks.slice(0, 3).forEach((b, idx) => {
          initial[b.height] = now + idx * 140;
        });
        setRisingBlocks(initial);
      }
      return;
    }

    if (newest.height > prevTip) {
      knownTipRef.current = newest.height;
      const now = performance.now();
      const freshHeights = nextBlocks
        .filter((b) => b.height > prevTip)
        .map((b) => b.height);
      setRisingBlocks((prev) => {
        const next = { ...prev };
        freshHeights.forEach((h, idx) => {
          next[h] = now + idx * 180;
        });
        return next;
      });
      setSettlementPulseSeq((seq) => seq + 1);
    }
  }, []);

  const loadSnapshot = useCallback(
    async (isManual = false) => {
      if (!isManual && inFlightRef.current) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;

      if (isManual) setRefreshing(true);

      try {
        const snapshot = await fetchSettlementSnapshotWithRetry(controller.signal);
        if (controller.signal.aborted) return;

        hasSnapshotRef.current = true;
        setBlocks((prev) => {
          const merged = mergeBlocks(prev, snapshot.blocks);
          registerNewTip(merged, prev.length === 0);
          return merged;
        });
        setMempool(snapshot.mempool);
        setFees(snapshot.fees);
        setProjectedBlocks(snapshot.projectedBlocks);
        setLastUpdatedMs(snapshot.lastUpdatedMs);
        setError(null);
        setLoading(false);
        setConnection((prev) => (wsConnectedRef.current ? "live" : prev === "error" ? "rest" : prev === "connecting" ? "rest" : prev));
      } catch (err) {
        if (controller.signal.aborted) return;
        setLoading(false);
        if (hasSnapshotRef.current) {
          setError(DATA_DELAYED_MESSAGE);
        } else {
          setError(friendlyMempoolError(err));
          if (!wsConnectedRef.current) {
            setConnection("error");
          }
        }
      } finally {
        if (abortRef.current === controller) inFlightRef.current = false;
        if (!controller.signal.aborted) {
          setRefreshing(false);
        }
      }
    },
    [registerNewTip],
  );

  // Initial REST snapshot load + fallback polling when WS is disconnected.
  useEffect(() => {
    if (!active) {
      setLoading(false);
      setConnection("rest");
      return;
    }
    void loadSnapshot(false);
    const pollId = window.setInterval(() => {
      if (!wsConnectedRef.current) {
        void loadSnapshot(false);
      }
    }, MEMPOOL_POLL_MS);

    return () => {
      window.clearInterval(pollId);
      abortRef.current?.abort();
      inFlightRef.current = false;
    };
  }, [active, loadSnapshot]);

  // Live WebSocket stream with capped exponential backoff reconnection.
  useEffect(() => {
    if (!active) {
      wsConnectedRef.current = false;
      return;
    }
    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      try {
        socket = new WebSocket(MEMPOOL_WS_URL);
      } catch {
        setConnection((prev) => (prev === "error" ? "error" : "rest"));
        return;
      }

      socket.addEventListener("open", () => {
        if (disposed) return;
        attempt = 0;
        wsConnectedRef.current = true;
        setConnection("live");
        setError(null);
        socket?.send(
          JSON.stringify({
            action: "want",
            data: ["blocks", "stats", "mempool-blocks"],
          }),
        );
      });

      socket.addEventListener("message", (event) => {
        if (disposed || typeof event.data !== "string") return;
        try {
          const parsed: unknown = JSON.parse(event.data);
          const patch = parseMempoolWsMessage(parsed, mempoolRef.current, feesRef.current);

          if (patch.newBlock || patch.blocks) {
            const incoming = [
              ...(patch.newBlock ? [patch.newBlock] : []),
              ...(patch.blocks ?? []),
            ];
            setBlocks((prev) => {
              const merged = mergeBlocks(prev, incoming);
              if (merged.length > 0) hasSnapshotRef.current = true;
              registerNewTip(merged, prev.length === 0);
              return merged;
            });
            setLoading(false);
          }

          if (patch.mempool) {
            setMempool(patch.mempool);
          }

          if (patch.fees) {
            setFees(patch.fees);
          }

          if (patch.projectedBlocks) {
            setProjectedBlocks(patch.projectedBlocks);
          }

          if (
            patch.newBlock ||
            patch.blocks ||
            patch.mempool ||
            patch.fees ||
            patch.projectedBlocks
          ) {
            setLastUpdatedMs(Date.now());
          }
        } catch {
          // Ignore non-JSON heartbeat frames.
        }
      });

      const scheduleReconnect = () => {
        wsConnectedRef.current = false;
        if (disposed) return;
        setConnection((prev) => (prev === "error" ? "error" : "rest"));
        const delay =
          RECONNECT_BACKOFFS_MS[Math.min(attempt, RECONNECT_BACKOFFS_MS.length - 1)];
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };

      socket.addEventListener("close", scheduleReconnect);
      socket.addEventListener("error", () => {
        socket?.close();
      });
    };

    const startTimer = window.setTimeout(connect, 60);

    return () => {
      disposed = true;
      wsConnectedRef.current = false;
      window.clearTimeout(startTimer);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [active, registerNewTip]);

  const refresh = useCallback(() => {
    void loadSnapshot(true);
  }, [loadSnapshot]);

  return {
    blocks,
    mempool,
    fees,
    projectedBlocks,
    connection,
    loading,
    refreshing,
    error,
    lastUpdatedMs,
    risingBlocks,
    settlementPulseSeq,
    refresh,
  };
}
