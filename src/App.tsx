import { useState, type KeyboardEvent } from "react";
import { clearCache } from "./api";
import { BlocksPanel, ChartPanel, MarketsPanel, MempoolPanel } from "./panels";

const TABS = [
  { id: "markets", label: "Markets" },
  { id: "chart", label: "Chart" },
  { id: "mempool", label: "Mempool" },
  { id: "blocks", label: "Blocks" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function App() {
  const [tab, setTab] = useState<TabId>("markets");
  const [coinId, setCoinId] = useState("bitcoin");
  const [refreshKey, setRefreshKey] = useState(0);

  function refresh() {
    clearCache();
    setRefreshKey((value) => value + 1);
  }

  function openCoin(nextCoinId: string) {
    setCoinId(nextCoinId);
    setTab("chart");
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = TABS.findIndex((item) => item.id === tab);
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = TABS[(index + direction + TABS.length) % TABS.length];
    setTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <p>Public data</p>
          <h1>Crypto Visualiser</h1>
        </div>
        <div className="tablist" role="tablist" aria-label="Views" onKeyDown={onTabKeyDown}>
          {TABS.map((item) => {
            const selected = item.id === tab;
            return (
              <button
                key={item.id}
                id={`tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${item.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <button type="button" className="refresh" onClick={refresh}>
          Refresh
        </button>
      </header>

      <main id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "markets" ? (
          <MarketsPanel refreshKey={refreshKey} onRetry={refresh} onOpenCoin={openCoin} />
        ) : null}
        {tab === "chart" ? (
          <ChartPanel
            refreshKey={refreshKey}
            onRetry={refresh}
            coinId={coinId}
            onCoinId={setCoinId}
          />
        ) : null}
        {tab === "mempool" ? <MempoolPanel refreshKey={refreshKey} onRetry={refresh} /> : null}
        {tab === "blocks" ? <BlocksPanel refreshKey={refreshKey} onRetry={refresh} /> : null}
      </main>

      <footer>
        <p>Market data by CoinGecko. Bitcoin data by mempool.space.</p>
        <p>Front-end only. No wallets, private keys, or API secrets.</p>
      </footer>
    </div>
  );
}
