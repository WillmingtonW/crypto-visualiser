import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ParseResult,
  WatchController,
  WatchNetwork,
  WatchPhase,
  WatchTarget,
  WatchedTx,
} from "../watch/types";

export interface PollOutcome<Raw> {
  /** Latest raw transaction matched to the target, or null when nothing matches yet. */
  raw: Raw | null;
  /** Optional status line while still searching. */
  message?: string | null;
}

/** Per-chain behaviour plugged into the shared watch session. */
export interface WatchAdapter<Raw> {
  network: WatchNetwork;
  parse: (input: string) => ParseResult;
  /** Query the public API once. `scratch` is private mutable state for the session. */
  poll: (
    target: WatchTarget,
    signal: AbortSignal,
    scratch: Record<string, unknown>,
  ) => Promise<PollOutcome<Raw>>;
  summarize: (raw: Raw, target: WatchTarget, tipHeight: number | null) => WatchedTx;
  /** True once no further polling is needed (e.g. the transaction is confirmed). */
  isTerminal: (raw: Raw) => boolean;
  /** Optional push channel that nudges an immediate poll (e.g. WebSocket). Returns cleanup. */
  subscribe?: (target: WatchTarget, nudge: () => void) => () => void;
  pollMs: number;
}

const CITY_LINGER_MS = 24_000;

export function useWatchSession<Raw>(
  adapter: WatchAdapter<Raw>,
  tipHeight: number | null,
): WatchController {
  const [target, setTarget] = useState<WatchTarget | null>(null);
  const [raw, setRaw] = useState<Raw | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [cityVisible, setCityVisible] = useState(true);
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;

  const tx = useMemo<WatchedTx | null>(
    () => (raw && target ? adapterRef.current.summarize(raw, target, tipHeight) : null),
    [raw, target, tipHeight],
  );
  const status = tx?.status ?? null;

  useEffect(() => {
    if (!target) return;
    const controller = new AbortController();
    const scratch: Record<string, unknown> = {};
    let timer: number | null = null;
    let running = false;
    let done = false;

    const run = async () => {
      if (running || done || controller.signal.aborted) return;
      running = true;
      try {
        const outcome = await adapterRef.current.poll(target, controller.signal, scratch);
        if (controller.signal.aborted) return;
        if (outcome.raw) {
          setRaw(outcome.raw);
          setMessage(null);
          setIsError(false);
          if (adapterRef.current.isTerminal(outcome.raw)) done = true;
        } else {
          setMessage(outcome.message ?? "Watching for a matching transaction…");
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setMessage(
          err instanceof Error ? `Temporary lookup problem: ${err.message}` : "Temporary lookup problem.",
        );
      } finally {
        running = false;
      }
    };

    const schedule = () => {
      timer = window.setTimeout(async () => {
        await run();
        if (!done && !controller.signal.aborted) schedule();
      }, adapterRef.current.pollMs);
    };

    void run().then(() => {
      if (!controller.signal.aborted) schedule();
    });
    const cleanupSub = adapterRef.current.subscribe?.(target, () => void run());

    return () => {
      done = true;
      controller.abort();
      if (timer !== null) window.clearTimeout(timer);
      cleanupSub?.();
    };
  }, [target]);

  useEffect(() => {
    if (status !== "confirmed") return;
    setCityVisible(true);
    const id = window.setTimeout(() => setCityVisible(false), CITY_LINGER_MS);
    return () => window.clearTimeout(id);
  }, [status]);

  const start = useCallback((input: string) => {
    const parsed = adapterRef.current.parse(input);
    setRaw(null);
    setCityVisible(true);
    if (!parsed.ok) {
      setTarget(null);
      setMessage(parsed.reason);
      setIsError(true);
      return;
    }
    setIsError(false);
    setMessage(null);
    setTarget(parsed.target);
  }, []);

  const stop = useCallback(() => {
    setTarget(null);
    setRaw(null);
    setMessage(null);
    setIsError(false);
  }, []);

  let phase: WatchPhase = "idle";
  if (target) phase = tx ? (tx.status === "confirmed" ? "settled" : "tracking") : "searching";

  return {
    network: adapter.network,
    phase,
    target,
    tx,
    cityTx: tx && cityVisible ? tx : null,
    message,
    isError,
    start,
    stop,
  };
}
