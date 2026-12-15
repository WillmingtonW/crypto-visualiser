import { useState } from "react";
import { CityStage } from "./components/CityStage";
import { Header, type CryptoViewTab } from "./components/Header";
import { TelemetrySidebar } from "./components/TelemetrySidebar";
import type { ThemeMode } from "./data/types";
import { SupportFooter } from "./components/SupportFooter";
import { PERF_TEST_ONLY_BITCOIN } from "./config/perf";
import { SUPPORT_CONFIG } from "./config/support";
import { CardanoBlockPanel } from "./components/CardanoBlockPanel";
import { CardanoCityStage } from "./components/CardanoCityStage";
import { CardanoPulsePanel } from "./components/CardanoPulsePanel";
import { useBitcoinWatch } from "./hooks/useBitcoinWatch";
import { useCardanoLive } from "./hooks/useCardanoLive";
import { useCardanoWatch } from "./hooks/useCardanoWatch";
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
  {
    id: "ouroboros-city",
    symbol: "₳",
    label: "Ouroboros City",
    network: "MAINNET",
    accent: "teal",
  },
] as const satisfies readonly CryptoViewTab[];

type ViewId = (typeof CRYPTO_VIEWS)[number]["id"];

const BITCOIN_WATCH_BLURB =
  "Paste a transaction id or address and watch a real transaction move through the city as a copper truck, from the mempool queue to a confirmed block. Read-only, no accounts.";
const CARDANO_WATCH_BLURB =
  "Paste a transaction id or address and watch a real transaction travel the ring as a copper marker until its block is built. Cardano has no public mempool feed, so it appears once a block includes it. Read-only, no accounts.";

export function App() {
  const [activeView, setActiveView] = useState<ViewId>("bitcoin-settlement-city");
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [selectedHeight, setSelectedHeight] = useState<number | null>(null);
  const [selectedAdaHeight, setSelectedAdaHeight] = useState<number | null>(null);

  const isBitcoin = activeView === "bitcoin-settlement-city";
  // Cardano only mounts when the tab is selected and performance testing is off.
  const isCardano = !PERF_TEST_ONLY_BITCOIN && activeView === "ouroboros-city";
  const tabDisabledForPerf = PERF_TEST_ONLY_BITCOIN && !isBitcoin;

  const live = useMempoolLive();
  const tipHeight = live.blocks[0]?.height ?? null;
  const btcWatch = useBitcoinWatch(tipHeight);

  const ada = useCardanoLive(isCardano);
  const adaTipHeight = ada.tip?.height ?? null;
  const adaWatch = useCardanoWatch(isCardano ? adaTipHeight : null);

  function toggleTheme() {
    setTheme((curr) => (curr === "night" ? "day" : "night"));
  }

  return (
    <div className="bsc-shell" data-theme={theme}>
      <Header
        views={CRYPTO_VIEWS}
        activeViewId={activeView}
        onSelectView={(id) => setActiveView(id as ViewId)}
        tipHeight={isCardano ? adaTipHeight : tipHeight}
        connection={isCardano ? ada.connection : live.connection}
        theme={theme}
        refreshing={isCardano ? ada.refreshing : live.refreshing}
        onToggleTheme={toggleTheme}
        onRefresh={isCardano ? ada.refresh : live.refresh}
        tipTitle={isCardano ? "Latest confirmed Cardano block height" : undefined}
        refreshLabel={isCardano ? "Refresh live Cardano data" : undefined}
        restLabel={isCardano ? "LIVE API" : undefined}
      />

      {tabDisabledForPerf ? (
        <main
          id={`view-panel-${activeView}`}
          role="tabpanel"
          aria-labelledby={`view-tab-${activeView}`}
          className="bsc-main is-perf-disabled"
        >
          <div className="bsc-perf-disabled-card" role="status">
            <p className="bsc-perf-disabled-title">Tab disabled for performance testing</p>
            <p className="bsc-perf-disabled-copy">
              Only Bitcoin Settlement City is loaded. This tab will not mount its scene or fetch live
              data until performance testing is turned off.
            </p>
          </div>
        </main>
      ) : isCardano ? (
        <main
          id="view-panel-ouroboros-city"
          role="tabpanel"
          aria-labelledby="view-tab-ouroboros-city"
          className="bsc-main is-ada"
        >
          <CardanoPulsePanel
            tip={ada.tip}
            extras={ada.extras}
            sourceLabel={ada.sourceLabel}
            error={ada.error}
            hasBlocks={ada.blocks.length > 0}
          />

          <CardanoCityStage
            blocks={ada.blocks}
            tip={ada.tip}
            theme={theme}
            selectedHeight={selectedAdaHeight ?? adaTipHeight}
            risingBlocks={ada.risingBlocks}
            loading={ada.loading}
            error={ada.error}
            onSelectBlock={setSelectedAdaHeight}
            onRetry={ada.refresh}
            watchedTx={adaWatch.cityTx}
            onDismissWatch={adaWatch.stop}
          />

          <CardanoBlockPanel
            tip={ada.tip}
            blocks={ada.blocks}
            selectedHeight={selectedAdaHeight}
            lastUpdatedMs={ada.lastUpdatedMs}
            sourceLabel={ada.sourceLabel}
            onSelectBlock={setSelectedAdaHeight}
          />
        </main>
      ) : (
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
      )}

      {isCardano ? (
        <SupportFooter
          key="cardano"
          support={SUPPORT_CONFIG.cardano}
          watch={adaWatch}
          watchPlaceholder="Paste a Cardano txid or address"
          watchBlurb={CARDANO_WATCH_BLURB}
        />
      ) : isBitcoin ? (
        <SupportFooter
          key="bitcoin"
          support={SUPPORT_CONFIG.bitcoin}
          watch={btcWatch}
          watchPlaceholder="Paste a Bitcoin txid or address"
          watchBlurb={BITCOIN_WATCH_BLURB}
        />
      ) : null}
    </div>
  );
}
