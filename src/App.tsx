import { useState } from "react";
import { CityStage } from "./components/CityStage";
import { Header, type CryptoViewTab } from "./components/Header";
import { TelemetrySidebar } from "./components/TelemetrySidebar";
import type { ThemeMode } from "./data/types";
import { SupportFooter } from "./components/SupportFooter";
import { SUPPORT_CONFIG } from "./config/support";
import { useBitcoinWatch } from "./hooks/useBitcoinWatch";
import { useMempoolLive } from "./hooks/useMempoolLive";

/**
 * Multi-crypto tab registry for Crypto Visualiser.
 * Additional networks can be added here as sibling views alongside Bitcoin Settlement City.
 */
const CRYPTO_VIEWS = [
  {
    id: "bitcoin-settlement-city",
    symbol: "₿",
    label: "Bitcoin Settlement City",
    network: "MAINNET",
    accent: "btc",
  },
] as const satisfies readonly CryptoViewTab[];

type ViewId = (typeof CRYPTO_VIEWS)[number]["id"];

export function App() {
  const [activeView, setActiveView] = useState<ViewId>("bitcoin-settlement-city");
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [selectedHeight, setSelectedHeight] = useState<number | null>(null);

  const live = useMempoolLive();
  const tipHeight = live.blocks[0]?.height ?? null;
  const btcWatch = useBitcoinWatch(tipHeight);

  function toggleTheme() {
    setTheme((curr) => (curr === "night" ? "day" : "night"));
  }

  return (
    <div className="bsc-shell" data-theme={theme}>
      <Header
        views={CRYPTO_VIEWS}
        activeViewId={activeView}
        onSelectView={(id) => setActiveView(id as ViewId)}
        tipHeight={tipHeight}
        connection={live.connection}
        theme={theme}
        refreshing={live.refreshing}
        onToggleTheme={toggleTheme}
        onRefresh={live.refresh}
      />

      <main
        id={`view-panel-${activeView}`}
        role="tabpanel"
        aria-labelledby={`view-tab-${activeView}`}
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
      </main>

      <SupportFooter
        support={SUPPORT_CONFIG.bitcoin}
        watch={btcWatch}
        watchPlaceholder="Paste a Bitcoin txid or address"
        watchBlurb="Paste a transaction id or address and watch a real transaction move through the city as a copper truck, from the mempool queue to a confirmed block. Read-only, no accounts."
      />
    </div>
  );
}
