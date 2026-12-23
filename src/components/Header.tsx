import type { ConnectionState, ThemeMode } from "../data/types";
import type { Network } from "../config/perf";
import { useDemoMode } from "../config/demoMode";
import { formatHeight } from "../utils/format";
import { DemoModeToggle } from "./DemoModeToggle";
import { MoonIcon, RefreshIcon, SunIcon } from "./TrbLogo";
import "../styles/app.css";

export interface LiveMeta {
  tipHeight: number | null;
  connection: ConnectionState;
  refreshing: boolean;
  refresh: () => void;
}

interface HeaderProps {
  active: Network;
  theme: ThemeMode;
  meta: LiveMeta | null;
  onToggleTheme: () => void;
}

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  live: "LIVE WS",
  rest: "LIVE REST",
  connecting: "CONNECTING",
  error: "OFFLINE",
};

export default function HeaderActions({ active, meta, theme, onToggleTheme }: HeaderProps) {
  const { demo: forcedDemo } = useDemoMode();
  const { tipHeight = null, connection = "connecting", refreshing = false } = meta ?? {};
  const midnight = active.name === "Midnight";
  const demo = forcedDemo || (midnight && connection !== "rest" && connection !== "live");
  const cardano = active.name === "Cardano";
  const restLabel = demo ? "DEMO SIM" : cardano || midnight ? "LIVE API" : "LIVE REST";
  const tipTitle = midnight
    ? `${demo ? "Demo" : "Live"} Night District block height`
    : `Latest confirmed ${cardano ? "Cardano" : "Bitcoin"} block height`;
  const refreshLabel = midnight
    ? `Refresh ${demo ? "Night District demo" : "live Midnight"} data`
    : `Refresh live ${cardano ? "Cardano" : "mempool.space"} data`;

  return (
    <div className="bsc-header-actions">
      {tipHeight !== null ? (
        <div
          className={`bsc-tip-chip${active.name !== "Bitcoin" ? " is-teal" : ""}`}
          title={tipTitle}
        >
          <span className="bsc-tip-chip-label">TIP</span>
          <span className="bsc-tip-chip-value">{formatHeight(tipHeight)}</span>
        </div>
      ) : null}

      <div className={`bsc-status-pill bsc-status-${connection}`} role="status">
        <span className="bsc-status-dot" aria-hidden="true" />
        <span>{connection === "rest" ? restLabel : CONNECTION_LABELS[connection]}</span>
      </div>

      <DemoModeToggle />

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
        onClick={meta?.refresh}
        disabled={!meta || refreshing}
        aria-label={refreshLabel}
      >
        <RefreshIcon spinning={refreshing} />
        <span>{refreshing ? "Syncing" : "Refresh"}</span>
      </button>
    </div>
  );
}
