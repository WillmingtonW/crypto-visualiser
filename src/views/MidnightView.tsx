import { useCallback, useEffect, useState } from "react";
import { MidnightStage } from "../components/MidnightStage";
import { useNightDemo, type NightLiveMeta } from "../hooks/useNightDemo";
import { createUncoveredSet } from "../midnight/uncover";

export type { NightLiveMeta };

interface MidnightViewProps {
  onLiveMeta: (meta: NightLiveMeta) => void;
}

/**
 * Midnight — Night District tab body.
 * Lazy-loaded from App so Bitcoin / Cardano modules stay const-folded out under PERF_TEST.
 */
export default function MidnightView({ onLiveMeta }: MidnightViewProps) {
  const live = useNightDemo(true);
  const [uncoveredIds, setUncoveredIds] = useState(() => createUncoveredSet());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    onLiveMeta({
      tipHeight: live.snapshot.tipHeight,
      connection: live.connection,
      refreshing: live.refreshing,
      refresh: live.refresh,
    });
  }, [
    live.snapshot.tipHeight,
    live.connection,
    live.refreshing,
    live.refresh,
    onLiveMeta,
  ]);

  const onUncoveredChange = useCallback((next: Set<string>) => {
    setUncoveredIds(next);
  }, []);

  return (
    <main
      id="view-panel-midnight-night-district"
      role="tabpanel"
      aria-labelledby="view-tab-midnight-night-district"
      className="bsc-main is-midnight"
    >
      <MidnightStage
        buildings={live.snapshot.buildings}
        tipHeight={live.snapshot.tipHeight}
        sourceLabel={live.snapshot.sourceLabel}
        loading={live.loading}
        error={live.error}
        onRetry={live.refresh}
        uncoveredIds={uncoveredIds}
        onUncoveredChange={onUncoveredChange}
        selectedId={selectedId}
        onSelectBuilding={setSelectedId}
      />

      <aside className="bsc-sidebar is-midnight" aria-label="Night District inspector">
        <section className="bsc-card">
          <div className="bsc-card-head">
            <h2 className="bsc-card-title">Night District</h2>
          </div>
          <p className="bsc-empty-note">
            Quiet night district under fine rain. Click a building or the central plaza to clear
            precipitation and light a controlled pool. The official Night mark appears only when the
            plaza is uncovered.
          </p>
        </section>

        <section className="bsc-card">
          <div className="bsc-card-head">
            <h2 className="bsc-card-title">Mapping</h2>
          </div>
          <ul className="bsc-midnight-map-list">
            <li>
              <strong>NIGHT</strong> — steady public cores (always visible).
            </li>
            <li>
              <strong>DUST</strong> — regenerating local field around cores.
            </li>
            <li>
              <strong>Shielded</strong> — muted seal under rain.
            </li>
            <li>
              <strong>Public</strong> — lit patch + reduced rain when uncovered.
            </li>
          </ul>
        </section>

        <section className="bsc-card">
          <div className="bsc-card-head">
            <h2 className="bsc-card-title">Data</h2>
          </div>
          <p className="bsc-empty-note">
            {live.snapshot.sourceLabel}. Tip {live.snapshot.tipHeight}. Swap{" "}
            <code>fetchNightDistrictSnapshot</code> for a real explorer later.
          </p>
        </section>
      </aside>
    </main>
  );
}
