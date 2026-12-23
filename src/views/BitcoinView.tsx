import { useEffect, useState } from "react";
import { CityStage } from "../components/CityStage";
import { DonationField } from "../components/DonationField";
import { FeedStatus } from "../components/FeedStatus";
import type { LiveMeta } from "../components/Header";
import { SupportFooter } from "../components/SupportFooter";
import { TelemetrySidebar } from "../components/TelemetrySidebar";
import { useDemoMode } from "../config/demoMode";
import { SUPPORT_CONFIG } from "../config/support";
import type { ThemeMode } from "../data/types";
import { useBitcoinWatch } from "../hooks/useBitcoinWatch";
import { useMempoolLive } from "../hooks/useMempoolLive";

const BITCOIN_WATCH_BLURB =
  "Paste a transaction id or address and watch a real transaction move through the city as a copper truck, from the mempool queue to a confirmed block. Read-only, no accounts.";

export function BitcoinView({
  theme, onLiveMeta,
}: { theme: ThemeMode; onLiveMeta: (meta: LiveMeta) => void }) {
  const [selectedHeight, setSelectedHeight] = useState<number | null>(null);
  const { demo } = useDemoMode();
  const live = useMempoolLive(!demo);
  const tipHeight = live.blocks[0]?.height ?? null;
  const btcWatch = useBitcoinWatch(tipHeight);

  useEffect(() => {
    onLiveMeta({
      tipHeight,
      connection: live.connection,
      refreshing: live.refreshing,
      refresh: live.refresh,
    });
  }, [tipHeight, live.connection, live.refreshing, live.refresh, onLiveMeta]);

  return (
    <>
      <main
        id="view-panel-bitcoin-settlement-city"
        role="tabpanel"
        aria-labelledby="view-tab-bitcoin-settlement-city"
        className="bsc-main"
      >
        <CityStage
          blocks={live.blocks}
          mempool={live.mempool}
          fees={live.fees}
          projectedBlocks={live.projectedBlocks}
          theme={theme}
          selectedHeight={selectedHeight ?? tipHeight}
          risingBlocks={live.risingBlocks}
          settlementPulseSeq={live.settlementPulseSeq}
          loading={live.loading}
          error={live.error}
          onSelectBlock={setSelectedHeight}
          onRetry={live.refresh}
          watchedTx={btcWatch.cityTx}
          onDismissWatch={btcWatch.stop}
        />

        <div className="bsc-sidebar-stack">
          <FeedStatus
            mode={demo ? "demo" : live.connection === "error" ? "error" : live.blocks.length ? "live" : "connecting"}
            source={demo ? "Demo mode is on · Bitcoin live feed paused" : "mempool.space public API"}
            error={live.error}
            detail={tipHeight !== null ? `${demo ? "Last" : "Live"} Bitcoin tip ${tipHeight}` : "Waiting for the Bitcoin tip"}
          />
          <DonationField support={SUPPORT_CONFIG.bitcoin} />
          <TelemetrySidebar
            blocks={live.blocks}
            mempool={live.mempool}
            fees={live.fees}
            projectedBlocks={live.projectedBlocks}
            selectedHeight={selectedHeight}
            lastUpdatedMs={live.lastUpdatedMs}
            error={live.error}
            onSelectBlock={setSelectedHeight}
          />
        </div>
      </main>

      <SupportFooter
        key="bitcoin"
        support={SUPPORT_CONFIG.bitcoin}
        watch={btcWatch}
        watchPlaceholder="Paste a Bitcoin txid or address"
        watchBlurb={BITCOIN_WATCH_BLURB}
      />
    </>
  );
}

export default BitcoinView;
