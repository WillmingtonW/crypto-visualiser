import { lazy, Suspense, useCallback, useState } from "react";
import { CityStage } from "./components/CityStage";
import { Header, type CryptoViewTab } from "./components/Header";
import { SupportFooter } from "./components/SupportFooter";
import { TelemetrySidebar } from "./components/TelemetrySidebar";
import { PERF_TEST_ONLY_BITCOIN } from "./config/perf";
import { SUPPORT_CONFIG } from "./config/support";
import type { ThemeMode } from "./data/types";
import { useBitcoinWatch } from "./hooks/useBitcoinWatch";
import { useMempoolLive } from "./hooks/useMempoolLive";
import type { CardanoLiveMeta } from "./views/CardanoView";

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

// Const-folded when PERF_TEST_ONLY_BITCOIN is true, so the Cardano chunk is never requested.
const CardanoView = PERF_TEST_ONLY_BITCOIN
  ? null
  : lazy(() => import("./views/CardanoView"));

export function App() {
  const [activeView, setActiveView] = useState<ViewId>("bitcoin-settlement-city");
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [selectedHeight, setSelectedHeight] = useState<number | null>(null);
  const [adaMeta, setAdaMeta] = useState<CardanoLiveMeta | null>(null);

  const isBitcoin = activeView === "bitcoin-settlement-city";
  const isCardano = !PERF_TEST_ONLY_BITCOIN && activeView === "ouroboros-city";
  const tabDisabledForPerf = PERF_TEST_ONLY_BITCOIN && !isBitcoin;

  const live = useMempoolLive();
  const tipHeight = live.blocks[0]?.height ?? null;
  const btcWatch = useBitcoinWatch(tipHeight);

  const onAdaLiveMeta = useCallback((meta: CardanoLiveMeta) => {
    setAdaMeta(meta);
  }, []);

  function toggleTheme() {
    setTheme((curr) => (curr === "night" ? "day" : "night"));
  }

  return (
    <div className="bsc-shell" data-theme={theme}>
      <Header
        views={CRYPTO_VIEWS}
        activeViewId={activeView}
        onSelectView={(id) => setActiveView(id as ViewId)}
        tipHeight={isCardano ? (adaMeta?.tipHeight ?? null) : tipHeight}
        connection={isCardano ? (adaMeta?.connection ?? "connecting") : live.connection}
        theme={theme}
        refreshing={isCardano ? (adaMeta?.refreshing ?? false) : live.refreshing}
        onToggleTheme={toggleTheme}
        onRefresh={isCardano ? (adaMeta?.refresh ?? (() => {})) : live.refresh}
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
      ) : isCardano && CardanoView ? (
        <Suspense fallback={<main className="bsc-main is-ada" aria-busy="true" />}>
          <CardanoView theme={theme} onLiveMeta={onAdaLiveMeta} />
        </Suspense>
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

      {isBitcoin ? (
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
