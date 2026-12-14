import { cardanoWatchAdapter } from "../watch/cardanoAdapter";
import type { WatchController } from "../watch/types";
import { useWatchSession } from "./useWatchSession";

export function useCardanoWatch(tipHeight: number | null): WatchController {
  return useWatchSession(cardanoWatchAdapter, tipHeight);
}
