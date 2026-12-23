import { useNow } from "../hooks/useNow";
import { EPOCH_SLOTS, epochProgress, estimateEpochSlot, formatCountdown, secondsToEpochEnd } from "../cardano/slots";
import type { CardanoConnection, CardanoNetworkExtras, CardanoTip } from "../cardano/types";
import { formatAdaFromLovelace, formatCount, formatHeight, formatTimeAgo } from "../utils/format";
import { SUPPORT_CONFIG } from "../config/support";
import { DonationField } from "./DonationField";
import { FeedStatus } from "./FeedStatus";

interface CardanoPulsePanelProps {
  tip: CardanoTip | null;
  extras: CardanoNetworkExtras;
  sourceLabel: string;
  error: string | null;
  hasBlocks: boolean;
  demo?: boolean;
  connection?: CardanoConnection;
}

function formatCompactAda(lovelace: number | null): string {
  if (lovelace === null) return "—";
  const ada = lovelace / 1e6;
  if (ada >= 1e9) return `${(ada / 1e9).toFixed(2)}B ₳`;
  if (ada >= 1e6) return `${(ada / 1e6).toFixed(1)}M ₳`;
  return formatAdaFromLovelace(lovelace);
}

export function CardanoPulsePanel({
  tip, extras, sourceLabel, error, hasBlocks, demo = false, connection = "connecting",
}: CardanoPulsePanelProps) {
  const nowMs = useNow(1000);
  const epochSlot = tip ? estimateEpochSlot(tip, nowMs) : null;
  const progress = epochSlot !== null ? epochProgress(epochSlot) : 0;
  const pct = Math.round(progress * 1000) / 10;

  const totals = [
    { label: "Stake Pools", value: extras.poolCount !== null ? formatCount(extras.poolCount) : null },
    { label: "Active Stake", value: extras.activeStakeLovelace !== null ? formatCompactAda(extras.activeStakeLovelace) : null },
    { label: "Txs · 24h", value: extras.txs24h !== null ? formatCount(extras.txs24h) : null },
    { label: "Blocks · 24h", value: extras.blocks24h !== null ? formatCount(extras.blocks24h) : null },
    { label: "Circulating", value: extras.circulationLovelace !== null ? formatCompactAda(extras.circulationLovelace) : null },
    { label: "Epoch Txs", value: extras.epochTxCount !== null ? formatCount(extras.epochTxCount) : null },
    { label: "Epoch Blocks", value: extras.epochBlockCount !== null ? formatCount(extras.epochBlockCount) : null },
  ].filter((tile): tile is { label: string; value: string } => tile.value !== null);

  return (
    <aside className="bsc-sidebar is-ada-rail" aria-label="Live Cardano network pulse">
      {error && hasBlocks ? (
        <div className="bsc-inline-banner" role="status">
          Feed notice: {error}
        </div>
      ) : null}

      <FeedStatus
        mode={demo ? "demo" : connection === "error" ? "error" : tip ? "live" : "connecting"}
        source={demo ? "Demo mode is on" : sourceLabel}
        error={error}
        detail={tip ? `Block ${tip.height} · epoch ${tip.epoch}` : "Waiting for the public Cardano tip"}
      />
      <DonationField support={SUPPORT_CONFIG.cardano} compact />

      <section className="bsc-card" aria-label="Network Pulse">
        <div className="bsc-card-head">
          <h2 className="bsc-card-title">Network Pulse</h2>
          <span className="bsc-card-note">Cardano mainnet</span>
        </div>
        <div className="bsc-kpi-pair is-flat">
          <div className="bsc-kpi">
            <span className="bsc-label">Block Height</span>
            <strong className="bsc-kpi-value is-green" data-testid="ada-tip-height">
              {tip ? formatHeight(tip.height) : "—"}
            </strong>
            <span className="bsc-kpi-sub">{tip ? formatTimeAgo(tip.timestamp, nowMs) : "Awaiting tip"}</span>
          </div>
          <div className="bsc-kpi bsc-kpi-divider">
            <span className="bsc-label">Epoch</span>
            <strong className="bsc-kpi-value is-teal">{tip ? tip.epoch : "—"}</strong>
            <span className="bsc-kpi-sub">{tip ? `${pct.toFixed(1)}% complete` : "Awaiting tip"}</span>
          </div>
        </div>
      </section>

      <section className="bsc-card" aria-label="Epoch progress">
        <div className="bsc-card-head">
          <h2 className="bsc-card-title">Epoch Progress</h2>
          <span className="bsc-card-note">5 day cycle</span>
        </div>
        <div className="bsc-meter" aria-label={`Epoch progress ${pct}%`}>
          <div className="bsc-meter-fill is-ada" style={{ width: `${pct}%` }} />
        </div>
        <div className="bsc-pulse-rows">
          <div>
            <span>Slot in epoch</span>
            <strong>{epochSlot !== null ? `${formatCount(epochSlot)} / ${formatCount(EPOCH_SLOTS)}` : "—"}</strong>
          </div>
          <div>
            <span>Ends in</span>
            <strong>{epochSlot !== null ? formatCountdown(secondsToEpochEnd(epochSlot)) : "—"}</strong>
          </div>
          <div>
            <span>Absolute slot</span>
            <strong>{tip ? formatCount(tip.absSlot + Math.max(0, (epochSlot ?? 0) - tip.epochSlot)) : "—"}</strong>
          </div>
        </div>
      </section>

      <section className="bsc-card" aria-label="Network totals">
        <div className="bsc-card-head">
          <h2 className="bsc-card-title">Network Totals</h2>
          <span className="bsc-card-note">public data</span>
        </div>
        <dl className="bsc-inspector-grid">
          {totals.map((tile) => (
            <div key={tile.label}>
              <dt>{tile.label}</dt>
              <dd>{tile.value}</dd>
            </div>
          ))}
          {totals.length === 0 ? (
            <div>
              <dt>Totals</dt>
              <dd>—</dd>
            </div>
          ) : null}
        </dl>
        <footer className="bsc-sidebar-foot">
          <span>Source: {sourceLabel}</span>
        </footer>
      </section>
    </aside>
  );
}
