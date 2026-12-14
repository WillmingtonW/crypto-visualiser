import { useMemo, useState } from "react";
import { computeMempoolVisuals } from "../city/mapping";
import type {
  ConfirmedBlock,
  MempoolStats,
  ProjectedBlock,
  RecommendedFees,
} from "../data/types";
import {
  formatBtcFromSats,
  formatBytesMb,
  formatCount,
  formatHeight,
  formatSatVb,
  formatSatVbShort,
  formatTimeAgo,
  formatUtcTime,
  formatVsize,
  formatWeightMwu,
  truncateHash,
} from "../utils/format";

interface TelemetrySidebarProps {
  blocks: ConfirmedBlock[];
  mempool: MempoolStats;
  fees: RecommendedFees;
  projectedBlocks: ProjectedBlock[];
  selectedHeight: number | null;
  lastUpdatedMs: number | null;
  error: string | null;
  onSelectBlock: (height: number) => void;
}

export function TelemetrySidebar({
  blocks,
  mempool,
  fees,
  projectedBlocks,
  selectedHeight,
  lastUpdatedMs,
  error,
  onSelectBlock,
}: TelemetrySidebarProps) {
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const tipBlock = blocks[0] ?? null;
  const selectedBlock = useMemo(() => {
    if (selectedHeight !== null) {
      const found = blocks.find((b) => b.height === selectedHeight);
      if (found) return found;
    }
    return tipBlock;
  }, [blocks, selectedHeight, tipBlock]);

  const mempoolProfile = useMemo(
    () => computeMempoolVisuals(mempool, fees, projectedBlocks),
    [mempool, fees, projectedBlocks],
  );

  function copyBlockHash(hash: string) {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(hash).then(() => {
      setCopiedHash(hash);
      window.setTimeout(() => {
        setCopiedHash((curr) => (curr === hash ? null : curr));
      }, 1500);
    });
  }

  return (
    <aside className="bsc-sidebar" aria-label="Live Bitcoin network telemetry">
      {error && blocks.length > 0 ? (
        <div className="bsc-inline-banner" role="status">
          Feed notice: {error}
        </div>
      ) : null}

      {/* Panel 1: Chain Tip & Next Block Fee */}
      <section className="bsc-card bsc-kpi-pair">
        <div className="bsc-kpi">
          <span className="bsc-label">Latest Block Tip</span>
          <strong className="bsc-kpi-value is-btc">
            {tipBlock ? formatHeight(tipBlock.height) : "—"}
          </strong>
          <span className="bsc-kpi-sub">
            {tipBlock
              ? `${tipBlock.extras.poolName} · ${formatTimeAgo(tipBlock.timestamp)}`
              : "Awaiting tip"}
          </span>
        </div>

        <div className="bsc-kpi bsc-kpi-divider">
          <span className="bsc-label">Next-Block Fee</span>
          <strong className="bsc-kpi-value is-teal">{formatSatVb(fees.fastestFee)}</strong>
          <span className="bsc-kpi-sub">
            30m {formatSatVbShort(fees.halfHourFee)} · 1h {formatSatVbShort(fees.hourFee)} sat/vB
          </span>
        </div>
      </section>

      {/* Panel 2: Mempool Volume & Pressure */}
      <section className="bsc-card">
        <div className="bsc-card-head">
          <h2 className="bsc-card-title">Mempool Queue</h2>
          <span className={`bsc-pressure-badge pressure-${mempoolProfile.pressureLevel}`}>
            {mempoolProfile.label}
          </span>
        </div>

        <div className="bsc-metric-row">
          <div className="bsc-metric">
            <span className="bsc-label">Queued Txs</span>
            <strong className="bsc-metric-val">{formatCount(mempool.count)}</strong>
          </div>
          <div className="bsc-metric">
            <span className="bsc-label">Virtual Size</span>
            <strong className="bsc-metric-val">{formatVsize(mempool.vsize)}</strong>
          </div>
          <div className="bsc-metric">
            <span className="bsc-label">Queued Fees</span>
            <strong className="bsc-metric-val">{formatBtcFromSats(mempool.totalFee)}</strong>
          </div>
        </div>

        <div className="bsc-meter" aria-label={`Mempool pressure ${Math.round(mempoolProfile.pressureRatio * 100)}%`}>
          <div
            className={`bsc-meter-fill pressure-${mempoolProfile.pressureLevel}`}
            style={{ width: `${Math.round(mempoolProfile.pressureRatio * 100)}%` }}
          />
        </div>

        <div className="bsc-fee-tiers" aria-label="Recommended fee market tiers">
          <div className="bsc-tier">
            <span>Fast</span>
            <strong>{formatSatVbShort(fees.fastestFee)}</strong>
          </div>
          <div className="bsc-tier">
            <span>30m</span>
            <strong>{formatSatVbShort(fees.halfHourFee)}</strong>
          </div>
          <div className="bsc-tier">
            <span>1 hr</span>
            <strong>{formatSatVbShort(fees.hourFee)}</strong>
          </div>
          <div className="bsc-tier">
            <span>Econ</span>
            <strong>{formatSatVbShort(fees.economyFee)}</strong>
          </div>
          <div className="bsc-tier">
            <span>Min</span>
            <strong>{formatSatVbShort(fees.minimumFee)}</strong>
          </div>
        </div>
      </section>

      {/* Panel 3: Projected Mempool Blocks */}
      <section className="bsc-card">
        <div className="bsc-card-head">
          <h2 className="bsc-card-title">Projected Blocks</h2>
          <span className="bsc-card-note">sat/vB median</span>
        </div>

        {projectedBlocks.length > 0 ? (
          <div className="bsc-projected-list">
            {projectedBlocks.slice(0, 3).map((proj, index) => {
              const fillPct = Math.min(100, Math.round((proj.blockVSize / 1_000_000) * 100));
              return (
                <div className="bsc-projected-row" key={index}>
                  <div className="bsc-projected-top">
                    <span className="bsc-projected-eta">
                      +{index + 1} · ~{(index + 1) * 10}m
                    </span>
                    <strong className="bsc-projected-fee">
                      {formatSatVb(proj.medianFee)}
                    </strong>
                  </div>
                  <div className="bsc-projected-bar">
                    <div
                      className={index === 0 ? "bsc-projected-fill is-next" : "bsc-projected-fill"}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                  <div className="bsc-projected-meta">
                    <span>{formatCount(proj.nTx)} txs</span>
                    <span>{formatBtcFromSats(proj.totalFees)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="bsc-empty-note">Waiting for projected block stream…</p>
        )}
      </section>

      {/* Panel 4: Selected Block Inspector */}
      <section className="bsc-card bsc-inspector">
        <div className="bsc-card-head">
          <div className="bsc-inspector-title-wrap">
            <h2 className="bsc-card-title">Block Inspector</h2>
            {selectedBlock && tipBlock && selectedBlock.height === tipBlock.height ? (
              <span className="bsc-tip-tag">CHAIN TIP</span>
            ) : null}
          </div>
          {selectedBlock && tipBlock && selectedBlock.height !== tipBlock.height ? (
            <button
              type="button"
              className="bsc-link-btn"
              onClick={() => onSelectBlock(tipBlock.height)}
            >
              Jump to Tip
            </button>
          ) : null}
        </div>

        {selectedBlock ? (
          <>
            <div className="bsc-inspector-hero">
              <div>
                <div className="bsc-inspector-height">{formatHeight(selectedBlock.height)}</div>
                <div className="bsc-inspector-pool">
                  {selectedBlock.extras.poolName} · {formatTimeAgo(selectedBlock.timestamp)}
                </div>
              </div>
              <button
                type="button"
                className="bsc-hash-btn"
                onClick={() => copyBlockHash(selectedBlock.id)}
                title="Copy full block hash"
              >
                {copiedHash === selectedBlock.id
                  ? "Copied hash"
                  : truncateHash(selectedBlock.id, 6, 6)}
              </button>
            </div>

            <dl className="bsc-inspector-grid">
              <div>
                <dt>Transactions</dt>
                <dd>{formatCount(selectedBlock.txCount)}</dd>
              </div>
              <div>
                <dt>Block Size</dt>
                <dd>{formatBytesMb(selectedBlock.size)}</dd>
              </div>
              <div>
                <dt>Weight</dt>
                <dd>{formatWeightMwu(selectedBlock.weight)}</dd>
              </div>
              <div>
                <dt>Total Fees</dt>
                <dd>{formatBtcFromSats(selectedBlock.extras.totalFees)}</dd>
              </div>
              <div>
                <dt>Median Fee</dt>
                <dd>{formatSatVb(selectedBlock.extras.medianFee)}</dd>
              </div>
              <div>
                <dt>Mined Time</dt>
                <dd>{formatUtcTime(selectedBlock.timestamp)}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="bsc-empty-note">Select any tower in the city to inspect block details.</p>
        )}

        <footer className="bsc-sidebar-foot">
          <span>Source: mempool.space public API</span>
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
