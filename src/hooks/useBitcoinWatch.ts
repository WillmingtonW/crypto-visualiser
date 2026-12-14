import { bitcoinWatchAdapter } from "../watch/bitcoinAdapter";
import type { WatchController } from "../watch/types";
import { useWatchSession } from "./useWatchSession";

export function useBitcoinWatch(tipHeight: number | null): WatchController {
  return useWatchSession(bitcoinWatchAdapter, tipHeight);
}
