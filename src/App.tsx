import { useState } from "react";
import { CityStage } from "./components/CityStage";
import { Header } from "./components/Header";
import { TelemetrySidebar } from "./components/TelemetrySidebar";
import type { ThemeMode } from "./data/types";
import { useMempoolLive } from "./hooks/useMempoolLive";

export function App() {
  const [theme, setTheme] = useState<ThemeMode>("night");
  const [selectedHeight, setSelectedHeight] = useState<number | null>(null);

  const live = useMempoolLive();
  const tipHeight = live.blocks[0]?.height ?? null;

  function toggleTheme() {
    setTheme((curr) => (curr === "night" ? "day" : "night"));
  }

  return (
    <div className="bsc-shell" data-theme={theme}>
      <Header
        tipHeight={tipHeight}
        connection={live.connection}
        theme={theme}
        refreshing={live.refreshing}
        onToggleTheme={toggleTheme}
        onRefresh={live.refresh}
      />

      <main className="bsc-main">
        <CityStage
          blocks={live.blocks}
          mempool={live.mempool}
          fees={live.fees}
          projectedBlocks={live.projectedBlocks}
          theme={theme}
          selectedHeight={selectedHeight ?? tipHeight}
          risingBlocks={live.risingBlocks}
          settlementPulseSeq={live.settlementPulseSeq}
          loading={live.loading}
          error={live.error}
          onSelectBlock={setSelectedHeight}
          onRetry={live.refresh}
        />

        <TelemetrySidebar
          blocks={live.blocks}
          mempool={live.mempool}
          fees={live.fees}
          projectedBlocks={live.projectedBlocks}
          selectedHeight={selectedHeight}
          lastUpdatedMs={live.lastUpdatedMs}
          error={live.error}
          onSelectBlock={setSelectedHeight}
        />
      </main>
    </div>
  );
}
