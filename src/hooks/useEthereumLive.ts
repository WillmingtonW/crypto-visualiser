import { ETHEREUM_DEMO_SNAPSHOT, fetchEthereumSnapshot } from "../ethereum/api";
import { useDemoMode } from "../config/demoMode";
import { usePolledFeed } from "./usePolledFeed";

export function useEthereumLive(active: boolean) {
  const { demo } = useDemoMode();
  return usePolledFeed(active, fetchEthereumSnapshot, 20_000, demo, ETHEREUM_DEMO_SNAPSHOT);
}
