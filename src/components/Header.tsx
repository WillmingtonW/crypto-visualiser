import type { ConnectionState, ThemeMode } from "../data/types";
import { formatHeight } from "../utils/format";
import { MoonIcon, RefreshIcon, SunIcon, TrbLogo } from "./TrbLogo";

interface HeaderProps {
  tipHeight: number | null;
  connection: ConnectionState;
  theme: ThemeMode;
  refreshing: boolean;
  onToggleTheme: () => void;
  onRefresh: () => void;
}

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  live: "LIVE WS",
  rest: "LIVE REST",
  connecting: "CONNECTING",
  error: "OFFLINE",
};

export function Header({
  tipHeight,
  connection,
  theme,
  refreshing,
  onToggleTheme,
  onRefresh,
}: HeaderProps) {
  return (
    <header className="bsc-header">
      <div className="bsc-brand">
        <TrbLogo />
        <div className="bsc-brand-copy">
          <div className="bsc-brand-eyebrow">
            <span>THE REAL BUSINESS</span>
            <span className="bsc-eyebrow-sep" aria-hidden="true">
              /
            </span>
            <span className="bsc-mainnet-pill">BITCOIN MAINNET</span>
          </div>
          <h1 className="bsc-title">Bitcoin Settlement City</h1>
        </div>
      </div>

      <div className="bsc-header-actions">
        {tipHeight !== null ? (
          <div className="bsc-tip-chip" title="Latest confirmed Bitcoin block height">
            <span className="bsc-tip-chip-label">TIP</span>
            <span className="bsc-tip-chip-value">{formatHeight(tipHeight)}</span>
          </div>
        ) : null}

        <div className={`bsc-status-pill bsc-status-${connection}`} role="status">
          <span className="bsc-status-dot" aria-hidden="true" />
          <span>{CONNECTION_LABELS[connection]}</span>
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
          aria-label="Refresh live mempool.space data"
        >
          <RefreshIcon spinning={refreshing} />
          <span>{refreshing ? "Syncing" : "Refresh"}</span>
        </button>
      </div>
    </header>
  );
}
