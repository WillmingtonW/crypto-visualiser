import { useMemo, useState } from "react";
import { useNow } from "../hooks/useNow";
import {
  AVG_BLOCK_SECONDS,
  averageBlockInterval,
  EPOCH_SLOTS,
  estimateEpochSlot,
  secondsToEpochEnd,
} from "../cardano/slots";
import type { CardanoBlock, CardanoTip } from "../cardano/types";
import {
  formatAdaFromLovelace,
  formatBytes,
  formatCount,
  formatHeight,
  formatTimeAgo,
  formatUtcTime,
  truncateHash,
} from "../utils/format";

interface CardanoBlockPanelProps {
  tip: CardanoTip | null;
  blocks: CardanoBlock[];
  selectedHeight: number | null;
  lastUpdatedMs: number | null;
  sourceLabel: string;
  onSelectBlock: (height: number) => void;
}

const EPOCH_END_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

export function CardanoBlockPanel({
  tip,
  blocks,
  selectedHeight,
  lastUpdatedMs,
  sourceLabel,
  onSelectBlock,
}: CardanoBlockPanelProps) {
  const nowMs = useNow(1000);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const tipBlock = blocks[0] ?? null;
  const selected = useMemo(
    () => (selectedHeight !== null ? blocks.find((b) => b.height === selectedHeight) : undefined) ?? tipBlock,
    [blocks, selectedHeight, tipBlock],
  );

  const sinceTip = tip ? Math.max(0, nowMs / 1000 - tip.timestamp) : null;
  const interval = averageBlockInterval(blocks.slice(0, 12));
  const epochSlot = tip ? estimateEpochSlot(tip, nowMs) : null;
  const epochEnd = tip ? new Date((nowMs / 1000 + secondsToEpochEnd(epochSlot ?? 0)) * 1000) : null;

  function copyHash(hash: string) {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(hash).then(() => {
      setCopiedHash(hash);
      window.setTimeout(() => setCopiedHash((curr) => (curr === hash ? null : curr)), 1500);
    });
  }

  return (
    <aside className="bsc-sidebar is-ada-rail" aria-label="Cardano block details">
      <section className="bsc-card" aria-label="Next block estimate">
        <div className="bsc-card-head">
          <h2 className="bsc-card-title">Next Block</h2>
          <span className="bsc-card-note">avg {AVG_BLOCK_SECONDS}s</span>
        </div>
        <div className="bsc-kpi-pair is-flat">
          <div className="bsc-kpi">
            <span className="bsc-label">Since Tip</span>
            <strong className="bsc-kpi-value is-teal">{sinceTip !== null ? `${Math.floor(sinceTip)}s` : "—"}</strong>
            <span className="bsc-kpi-sub">
              {sinceTip === null
                ? "Awaiting tip"
                : sinceTip < AVG_BLOCK_SECONDS
                  ? `~${Math.max(1, Math.round(AVG_BLOCK_SECONDS - sinceTip))}s to average`
                  : "Past average, normal variance"}
            </span>
          </div>
          <div className="bsc-kpi bsc-kpi-divider">
            <span className="bsc-label">Recent Interval</span>
            <strong className="bsc-kpi-value is-green">{interval !== null ? `${interval.toFixed(1)}s` : "—"}</strong>
            <span className="bsc-kpi-sub">over the last {Math.min(blocks.length, 12)} blocks</span>
          </div>
        </div>
      </section>

      <section className="bsc-card" aria-label="Epoch horizon">
        <div className="bsc-card-head">
          <h2 className="bsc-card-title">Epoch Horizon</h2>
          <span className="bsc-card-note">projected</span>
        </div>
        <div className="bsc-pulse-rows">
          <div>
            <span>Next epoch</span>
            <strong>{tip ? tip.epoch + 1 : "—"}</strong>
          </div>
          <div>
            <span>Starts</span>
            <strong>{epochEnd ? `${EPOCH_END_FORMAT.format(epochEnd)} UTC` : "—"}</strong>
          </div>
          <div>
            <span>Slots left</span>
            <strong>{epochSlot !== null ? formatCount(EPOCH_SLOTS - epochSlot) : "—"}</strong>
          </div>
        </div>
      </section>

      <section className="bsc-card bsc-inspector" aria-label="Block inspector">
        <div className="bsc-card-head">
          <div className="bsc-inspector-title-wrap">
            <h2 className="bsc-card-title">Block Inspector</h2>
            {selected && tipBlock && selected.height === tipBlock.height ? (
              <span className="bsc-tip-tag is-ada">CHAIN TIP</span>
            ) : null}
          </div>
          {selected && tipBlock && selected.height !== tipBlock.height ? (
            <button type="button" className="bsc-link-btn" onClick={() => onSelectBlock(tipBlock.height)}>
              Jump to Tip
            </button>
          ) : null}
        </div>

        {selected ? (
          <>
            <div className="bsc-inspector-hero">
              <div>
                <div className="bsc-inspector-height">{formatHeight(selected.height)}</div>
                <div className="bsc-inspector-pool">
                  Epoch {selected.epoch} · {formatTimeAgo(selected.timestamp, nowMs)}
                </div>
              </div>
              <button
                type="button"
                className="bsc-hash-btn"
                onClick={() => copyHash(selected.hash)}
                title="Copy full block hash"
              >
                {copiedHash === selected.hash ? "Copied hash" : truncateHash(selected.hash, 6, 6)}
              </button>
            </div>

            <dl className="bsc-inspector-grid">
              <div>
                <dt>Transactions</dt>
                <dd>{formatCount(selected.txCount)}</dd>
              </div>
              <div>
                <dt>Block Size</dt>
                <dd>{formatBytes(selected.size)}</dd>
              </div>
              <div>
                <dt>Slot</dt>
                <dd>{formatCount(selected.epochSlot)}</dd>
              </div>
              <div>
                <dt>Total Fees</dt>
                <dd>{selected.fees !== null ? formatAdaFromLovelace(selected.fees) : "—"}</dd>
              </div>
              <div>
                <dt>Producer</dt>
                <dd>{selected.poolId ? truncateHash(selected.poolId, 7, 4) : "—"}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{formatUtcTime(selected.timestamp)}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="bsc-empty-note">Select any building on the ring to inspect block details.</p>
        )}

        <footer className="bsc-sidebar-foot">
          <span>Source: {sourceLabel}</span>
          <span>
            {lastUpdatedMs
              ? `Synced ${new Intl.DateTimeFormat("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  timeZone: "UTC",
                }).format(new Date(lastUpdatedMs))} UTC`
              : "Syncing…"}
          </span>
        </footer>
      </section>
    </aside>
  );
}
