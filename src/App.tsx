import { lazy, Suspense, useCallback, useState } from "react";
import { Header, type CryptoViewTab } from "./components/Header";
import { PERF_TEST_ONLY_MIDNIGHT } from "./config/perf";
import type { ThemeMode } from "./data/types";
import type { NightLiveMeta } from "./views/MidnightView";

/**
 * Multi-crypto tab registry for Crypto Visualiser.
 * Additional networks can be added here as sibling views alongside Bitcoin Settlement City.
 */
const CRYPTO_VIEWS = [
  {
    id: "midnight-night-district",
    symbol: "☾",
    label: "Midnight — Night District",
    network: "DEMO",
    accent: "teal",
  },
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

/** Midnight always lazy-loads; it is the only heavy view under the perf flag. */
const MidnightView = lazy(() => import("./views/MidnightView"));

// Const-folded to null when PERF_TEST_ONLY_MIDNIGHT is true so Settlement /
// Ouroboros chunks (canvas, backdrop, live fetches) never mount or load.
const BitcoinView = PERF_TEST_ONLY_MIDNIGHT
  ? null
  : lazy(() => import("./views/BitcoinView"));
const CardanoView = PERF_TEST_ONLY_MIDNIGHT
  ? null
  : lazy(() => import("./views/CardanoView"));

export function App() {
  const [activeView, setActiveView] = useState<ViewId>("midnight-night-district");
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [nightMeta, setNightMeta] = useState<NightLiveMeta | null>(null);

  const isMidnight = activeView === "midnight-night-district";
  const tabDisabledForPerf = PERF_TEST_ONLY_MIDNIGHT && !isMidnight;

  const onNightLiveMeta = useCallback((meta: NightLiveMeta) => {
    setNightMeta((prev) => {
      if (
        prev &&
        prev.tipHeight === meta.tipHeight &&
        prev.connection === meta.connection &&
        prev.refreshing === meta.refreshing &&
        prev.refresh === meta.refresh
      ) {
        return prev;
      }
      return meta;
    });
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
        tipHeight={isMidnight ? (nightMeta?.tipHeight ?? null) : null}
        connection={isMidnight ? (nightMeta?.connection ?? "connecting") : "rest"}
        theme={theme}
        refreshing={isMidnight ? (nightMeta?.refreshing ?? false) : false}
        onToggleTheme={toggleTheme}
        onRefresh={isMidnight ? (nightMeta?.refresh ?? (() => {})) : () => {}}
        tipTitle={isMidnight ? "Latest Night District demo block height" : undefined}
        refreshLabel={isMidnight ? "Refresh Night District demo data" : undefined}
        restLabel={isMidnight ? "DEMO SIM" : undefined}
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
              Only Midnight — Night District is loaded. This tab will not mount its scene, canvas,
              backdrop, animations, or live data until performance testing is turned off.
            </p>
          </div>
        </main>
      ) : isMidnight ? (
        <Suspense fallback={<main className="bsc-main is-midnight" aria-busy="true" />}>
          <MidnightView onLiveMeta={onNightLiveMeta} />
        </Suspense>
      ) : activeView === "bitcoin-settlement-city" && BitcoinView ? (
        <Suspense fallback={<main className="bsc-main" aria-busy="true" />}>
          <BitcoinView theme={theme} />
        </Suspense>
      ) : activeView === "ouroboros-city" && CardanoView ? (
        <Suspense fallback={<main className="bsc-main is-ada" aria-busy="true" />}>
          <CardanoView theme={theme} />
        </Suspense>
      ) : null}
    </div>
  );
}

/** Exported for focused tab-gating tests. */
export const __PERF_TEST_VIEWS = CRYPTO_VIEWS;
export const __PERF_TEST_ONLY_MIDNIGHT = PERF_TEST_ONLY_MIDNIGHT;
