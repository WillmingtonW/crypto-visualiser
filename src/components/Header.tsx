import type { ConnectionState, ThemeMode } from "../data/types";
import { formatHeight } from "../utils/format";
import { MoonIcon, RefreshIcon, SunIcon, TrbLogo } from "./TrbLogo";

export interface CryptoViewTab {
  id: string;
  symbol: string;
  label: string;
  network: string;
  accent?: "btc" | "teal";
}

interface HeaderProps {
  views: readonly CryptoViewTab[];
  activeViewId: string;
  onSelectView: (viewId: string) => void;
  tipHeight: number | null;
  connection: ConnectionState;
  theme: ThemeMode;
  refreshing: boolean;
  onToggleTheme: () => void;
  onRefresh: () => void;
  /** Per-network wording; defaults describe Bitcoin / mempool.space. */
  tipTitle?: string;
  refreshLabel?: string;
  restLabel?: string;
}

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  live: "LIVE WS",
  rest: "LIVE REST",
  connecting: "CONNECTING",
  error: "OFFLINE",
};

export function Header({
  views,
  activeViewId,
  onSelectView,
  tipHeight,
  connection,
  theme,
  refreshing,
  onToggleTheme,
  onRefresh,
  tipTitle = "Latest confirmed Bitcoin block height",
  refreshLabel = "Refresh live mempool.space data",
  restLabel,
}: HeaderProps) {
  return (
    <header className="bsc-header">
      <div className="bsc-header-left">
        <div className="bsc-brand">
          <TrbLogo />
          <div className="bsc-brand-copy">
            <div className="bsc-brand-eyebrow">
              <span>THE REAL BUSINESS</span>
            </div>
            <h1 className="bsc-title">Crypto Visualiser</h1>
          </div>
        </div>

        <nav className="bsc-view-tabs" role="tablist" aria-label="Network visualisers">
          {views.map((view) => {
            const selected = view.id === activeViewId;
            return (
              <button
                key={view.id}
                type="button"
                role="tab"
                id={`view-tab-${view.id}`}
                aria-selected={selected}
                aria-controls={`view-panel-${view.id}`}
                className={selected ? "bsc-view-tab is-active" : "bsc-view-tab"}
                onClick={() => onSelectView(view.id)}
              >
                <span
                  className={
                    view.accent === "btc"
                      ? "bsc-view-symbol is-btc"
                      : "bsc-view-symbol"
                  }
                  aria-hidden="true"
                >
                  {view.symbol}
                </span>
                <span className="bsc-view-label">{view.label}</span>
                <span
                  className={
                    view.accent === "btc"
                      ? "bsc-mainnet-pill"
                      : "bsc-network-pill"
                  }
                >
                  {view.network}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="bsc-header-actions">
        {tipHeight !== null ? (
          <div
            className={`bsc-tip-chip${views.find((view) => view.id === activeViewId)?.accent === "teal" ? " is-teal" : ""}`}
            title={tipTitle}
          >
            <span className="bsc-tip-chip-label">TIP</span>
            <span className="bsc-tip-chip-value">{formatHeight(tipHeight)}</span>
          </div>
        ) : null}

        <div className={`bsc-status-pill bsc-status-${connection}`} role="status">
          <span className="bsc-status-dot" aria-hidden="true" />
          <span>{connection === "rest" && restLabel ? restLabel : CONNECTION_LABELS[connection]}</span>
        </div>

        <button
          type="button"
          className="bsc-btn"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "night" ? "day" : "night"} lighting`}
          title={`Switch to ${theme === "night" ? "Day" : "Night"} mode`}
        >
          {theme === "night" ? <SunIcon /> : <MoonIcon />}
          <span>{theme === "night" ? "Day" : "Night"}</span>
        </button>

        <button
          type="button"
          className="bsc-btn bsc-btn-accent"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label={refreshLabel}
        >
          <RefreshIcon spinning={refreshing} />
          <span>{refreshing ? "Syncing" : "Refresh"}</span>
        </button>
      </div>
    </header>
  );
}
