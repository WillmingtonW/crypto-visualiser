import { useCallback, useEffect, useState } from "react";
import { DonationField } from "../components/DonationField";
import { FeedStatus } from "../components/FeedStatus";
import { MidnightStage } from "../components/MidnightStage";
import { SUPPORT_CONFIG } from "../config/support";
import { useNightDemo, type NightLiveMeta } from "../hooks/useNightDemo";
import { createUncoveredSet } from "../midnight/uncover";

export type { NightLiveMeta };

interface MidnightViewProps {
  onLiveMeta: (meta: NightLiveMeta) => void;
}

export default function MidnightView({ onLiveMeta }: MidnightViewProps) {
  const live = useNightDemo(true);
  const [uncoveredIds, setUncoveredIds] = useState(() => createUncoveredSet());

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
          <FeedStatus
            mode={live.live ? "live" : live.connection === "connecting" ? "connecting" : "demo"}
            source={live.snapshot.sourceLabel}
            error={live.error}
            detail={`Tip ${live.snapshot.tipHeight}`}
          />
          <p className="bsc-empty-note">
            {live.live
              ? "Tip height and recent transaction activity come from the public Midnight indexer. District lighting and selective disclosure stay local."
              : "Demo state: no live Midnight snapshot is active. Spotlight and selective disclosure still work."}
          </p>
        </section>
        <DonationField support={SUPPORT_CONFIG.midnight} />
      </aside>
    </main>
  );
}
