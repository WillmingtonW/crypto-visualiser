import { BITTENSOR_DEMO_SNAPSHOT, fetchBittensorSnapshot } from "../bittensor/api";
import { useDemoMode } from "../config/demoMode";
import { usePolledFeed } from "./usePolledFeed";

export function useBittensorLive(active: boolean) {
  const { demo } = useDemoMode();
  return usePolledFeed(active, fetchBittensorSnapshot, 60_000, demo, BITTENSOR_DEMO_SNAPSHOT);
}
