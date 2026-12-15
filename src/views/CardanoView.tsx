import { useEffect, useState } from "react";
import { CardanoBlockPanel } from "../components/CardanoBlockPanel";
import { CardanoCityStage } from "../components/CardanoCityStage";
import { CardanoPulsePanel } from "../components/CardanoPulsePanel";
import { SupportFooter } from "../components/SupportFooter";
import { SUPPORT_CONFIG } from "../config/support";
import type { ThemeMode } from "../data/types";
import { useCardanoLive, type LiveCardanoState } from "../hooks/useCardanoLive";
import { useCardanoWatch } from "../hooks/useCardanoWatch";

const CARDANO_WATCH_BLURB =
  "Paste a transaction id or address and watch a real transaction travel the ring as a copper marker until its block is built. Cardano has no public mempool feed, so it appears once a block includes it. Read-only, no accounts.";

export interface CardanoLiveMeta {
  tipHeight: number | null;
  connection: LiveCardanoState["connection"];
  refreshing: boolean;
  refresh: () => void;
}

/**
 * Full Ouroboros City tab: live Cardano data, ring stage, panels, and support footer.
 * Kept in its own module so `PERF_TEST_ONLY_BITCOIN` can leave it out of the Bitcoin-only bundle.
 */
export function CardanoView({
  theme,
  onLiveMeta,
}: {
  theme: ThemeMode;
  onLiveMeta: (meta: CardanoLiveMeta) => void;
}) {
  const [selectedAdaHeight, setSelectedAdaHeight] = useState<number | null>(null);
  const ada = useCardanoLive(true);
  const adaTipHeight = ada.tip?.height ?? null;
  const adaWatch = useCardanoWatch(adaTipHeight);

  useEffect(() => {
    onLiveMeta({
      tipHeight: adaTipHeight,
      connection: ada.connection,
      refreshing: ada.refreshing,
      refresh: ada.refresh,
    });
  }, [adaTipHeight, ada.connection, ada.refreshing, ada.refresh, onLiveMeta]);

  return (
    <>
      <main
        id="view-panel-ouroboros-city"
        role="tabpanel"
        aria-labelledby="view-tab-ouroboros-city"
        className="bsc-main is-ada"
      >
        <CardanoPulsePanel
          tip={ada.tip}
          extras={ada.extras}
          sourceLabel={ada.sourceLabel}
          error={ada.error}
          hasBlocks={ada.blocks.length > 0}
        />

        <CardanoCityStage
          blocks={ada.blocks}
          tip={ada.tip}
          theme={theme}
          selectedHeight={selectedAdaHeight ?? adaTipHeight}
          risingBlocks={ada.risingBlocks}
          loading={ada.loading}
          error={ada.error}
          onSelectBlock={setSelectedAdaHeight}
          onRetry={ada.refresh}
          watchedTx={adaWatch.cityTx}
          onDismissWatch={adaWatch.stop}
        />

        <CardanoBlockPanel
          tip={ada.tip}
          blocks={ada.blocks}
          selectedHeight={selectedAdaHeight}
          lastUpdatedMs={ada.lastUpdatedMs}
          sourceLabel={ada.sourceLabel}
          onSelectBlock={setSelectedAdaHeight}
        />
      </main>

      <SupportFooter
        key="cardano"
        support={SUPPORT_CONFIG.cardano}
        watch={adaWatch}
        watchPlaceholder="Paste a Cardano txid or address"
        watchBlurb={CARDANO_WATCH_BLURB}
      />
    </>
  );
}

export default CardanoView;
