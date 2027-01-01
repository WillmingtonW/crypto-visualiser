import { lazy, Suspense, useEffect, useState } from "react";
import { DemoModeToggle } from "./components/DemoModeToggle";
import { MusicCredit } from "./components/MusicCredit";
import { MuteButton } from "./components/MuteButton";
import { TabMusic } from "./components/TabMusic";
import { TrbLogo } from "./components/TrbLogo";
import { beacon, campus, networks, type Network } from "./config/perf";
import type { LiveMeta } from "./components/Header";
import type { ThemeMode } from "./data/types";
import "./styles/musicCredit.css";

const BittensorView = lazy(() => import("./views/BittensorView").then(m => ({ default: m.BittensorView })));
const BitcoinView = lazy(() => import("./views/BitcoinView"));
const EthereumView = lazy(() => import("./views/EthereumView"));
const CardanoView = lazy(() => import("./views/CardanoView"));
const MidnightView = lazy(() => import("./views/MidnightView"));
const HeaderActions = lazy(() => import("./components/Header"));

export function App({ initial = campus }: { initial?: Network }) {
  const [active, setActive] = useState<Network>(initial);
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [meta, setMeta] = useState<LiveMeta | null>(null);
  const [muted, setMuted] = useState(false);
  const isMap = active.id === campus.id || active.id === beacon.id;

  function select(network: Network) {
    if (network === active) return;
    setMeta(null);
    setActive(network);
  }

  useEffect(() => {
    document.title = `Visualise The Future — ${active.name === "Cardano" ? "" : active.name + " "}${active.scene}`;
  }, [active]);

  return (
    <div className={isMap ? "visualiser" : "bsc-shell"} data-theme={isMap ? undefined : theme}>
      <header>
        <div className="brand"><TrbLogo /> Visualise The Future</div>
        <nav role="tablist" aria-label="Network visualisers">
          {networks.map((network, index) => (
            <button key={network.id} role="tab" title={network.scene}
              id={`view-tab-${network.id}`} aria-controls={`view-panel-${network.id}`}
              aria-selected={active === network} tabIndex={active === network ? 0 : -1}
              onClick={() => select(network)}
              onKeyDown={(event) => {
                const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (!step) return;
                const next = networks[(index + step + networks.length) % networks.length];
                select(next);
                document.getElementById(`view-tab-${next.id}`)?.focus();
              }}>
              {`${network.name} - ${network.scene}`}
            </button>
          ))}
        </nav>
        <div className="header-tools">
          {isMap ? <DemoModeToggle /> : (
            <Suspense fallback={null}>
              <HeaderActions active={active} theme={theme} meta={meta}
                onToggleTheme={() => setTheme(current => current === "night" ? "day" : "night")} />
            </Suspense>
          )}
          <MuteButton muted={muted} onToggle={() => setMuted((current) => !current)} />
        </div>
      </header>
      <TabMusic networkId={active.id} muted={muted} />
      {/* A fresh boundary unmounts the previous scene even while the next chunk is loading. */}
      <Suspense key={active.id} fallback={<main aria-busy="true" aria-label={active.scene} />}>
        {isMap ? (
          <main role="tabpanel" id={`view-panel-${active.id}`} aria-labelledby={`view-tab-${active.id}`}>
            {active.id === beacon.id ? <EthereumView /> : <BittensorView />}
          </main>
        ) : active.id === "bitcoin-settlement-city" ? (
          <BitcoinView theme={theme} onLiveMeta={setMeta} />
        ) : active.id === "ouroboros-city" ? (
          <CardanoView theme={theme} onLiveMeta={setMeta} />
        ) : (
          <MidnightView onLiveMeta={setMeta} />
        )}
      </Suspense>
      <MusicCredit raised={!isMap && (active.id === "bitcoin-settlement-city" || active.id === "ouroboros-city")} />
    </div>
  );
}
