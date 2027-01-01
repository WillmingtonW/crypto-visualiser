import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { SceneBackdrop, SceneForeground } from "./backdrop/SceneBackdrop";
import { computeMempoolVisuals, mapBlocksToTowers } from "../city/mapping";
import { pointInPolygon, projectIso, ROAD_WORLD } from "../city/projection";
import { settlementCamera } from "../city/settlementCamera";
import "../styles/bitcoin.css";
import { renderSettlementCity } from "../city/renderer";
import { TruckTrafficSim } from "../city/truckSim";
import { useDonationPlacement, useDonationSighting } from "../config/incomingDonation";
import type { ScreenPoint, TowerHitRegion } from "../city/types";
import type {
  ConfirmedBlock,
  MempoolStats,
  ProjectedBlock,
  RecommendedFees,
  ThemeMode,
} from "../data/types";
import type { WatchedTx } from "../watch/types";
import { HoverCard } from "./HoverCard";
import { MusicCredit } from "./MusicCredit";
import { WatchedTxCard } from "./WatchedTxCard";

interface CityStageProps {
  blocks: ConfirmedBlock[];
  mempool: MempoolStats;
  fees: RecommendedFees;
  projectedBlocks: ProjectedBlock[];
  theme: ThemeMode;
  selectedHeight: number | null;
  risingBlocks: Record<number, number>;
  settlementPulseSeq: number;
  loading: boolean;
  error: string | null;
  onSelectBlock: (height: number) => void;
  onRetry: () => void;
  watchedTx?: WatchedTx | null;
  onDismissWatch?: () => void;
}

const WATCH_CARD_WIDTH = 252;
const WATCH_CARD_HEIGHT = 156;

interface HoverSnapshot {
  height: number;
  anchor: ScreenPoint;
}

export function CityStage({
  blocks,
  mempool,
  fees,
  projectedBlocks,
  theme,
  selectedHeight,
  risingBlocks,
  settlementPulseSeq,
  loading,
  error,
  onSelectBlock,
  onRetry,
  watchedTx = null,
  onDismissWatch,
}: CityStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const truckSimRef = useRef<TruckTrafficSim>(new TruckTrafficSim());
  const hitRegionsRef = useRef<TowerHitRegion[]>([]);
  const hoverLiftsRef = useRef<Map<number, number>>(new Map());
  const hoveredHeightRef = useRef<number | null>(null);
  const watchCardRef = useRef<HTMLDivElement | null>(null);

  const [stageSize, setStageSize] = useState({ width: 960, height: 540 });
  const [hoverSnap, setHoverSnap] = useState<HoverSnapshot | null>(null);

  const towers = useMemo(() => mapBlocksToTowers(blocks), [blocks]);
  const mempoolProfile = useMemo(
    () => computeMempoolVisuals(mempool, fees, projectedBlocks),
    [mempool, fees, projectedBlocks],
  );

  const sighting = useDonationSighting();
  const { setPlaced } = useDonationPlacement();
  const donation = sighting?.network === "bitcoin" ? sighting : null;
  const donatedHeight = donation?.status === "confirmed" && donation.blockHeight !== null
    && blocks.some((block) => block.height === donation.blockHeight)
    ? donation.blockHeight
    : null;
  const donationCab = donation?.status === "pending";

  // Store latest render inputs in a ref so the 60fps loop never restarts on state updates.
  const sceneRef = useRef({
    theme,
    towers,
    mempoolProfile,
    selectedHeight,
    risingBlocks,
    settlementPulseSeq,
    donatedHeight,
  });

  useEffect(() => {
    sceneRef.current = {
      theme,
      towers,
      mempoolProfile,
      selectedHeight,
      risingBlocks,
      settlementPulseSeq,
      donatedHeight,
    };
  }, [theme, towers, mempoolProfile, selectedHeight, risingBlocks, settlementPulseSeq, donatedHeight]);

  const watchedId = watchedTx?.txid ?? null;
  const watchedStatus = watchedTx?.status ?? "pending";
  useEffect(() => {
    truckSimRef.current.setWatched(watchedId, watchedStatus);
  }, [watchedId, watchedStatus]);

  useEffect(() => {
    if (donationCab) truckSimRef.current.startDonation();
    else truckSimRef.current.clearDonation();
  }, [donationCab]);

  useEffect(() => {
    if (!donation) return;
    setPlaced(donationCab || donatedHeight !== null);
  }, [donation, donationCab, donatedHeight, setPlaced]);

  // Observe container dimensions for crisp DPR-scaled Canvas rendering.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const width = Math.max(1, el.clientWidth);
      const height = Math.max(1, el.clientHeight);
      setStageSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Main animation loop: truck simulation + hover lift interpolation + isometric render.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(stageSize.width * dpr);
      const targetH = Math.round(stageSize.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const state = sceneRef.current;
      truckSimRef.current.step(dt, state.mempoolProfile, state.settlementPulseSeq);

      // Smoothly interpolate vertical hover lift for every tower.
      const lifts = hoverLiftsRef.current;
      const activeHovered = hoveredHeightRef.current;
      const lerpRate = Math.min(1, dt * 10);
      for (const tower of state.towers) {
        const h = tower.block.height;
        const current = lifts.get(h) ?? 0;
        const target = activeHovered === h ? 1 : 0;
        const next = current + (target - current) * lerpRate;
        if (Math.abs(next) < 0.002 && target === 0) {
          lifts.delete(h);
        } else {
          lifts.set(h, next);
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const regions = renderSettlementCity({
        ctx,
        width: stageSize.width,
        height: stageSize.height,
        nowMs: now,
        theme: state.theme,
        towers: state.towers,
        trucks: truckSimRef.current.renderTrucks,
        mempoolProfile: state.mempoolProfile,
        hoveredHeight: activeHovered,
        selectedHeight: state.selectedHeight,
        hoverLifts: lifts,
        risingBlocks: state.risingBlocks,
        gateFlash: truckSimRef.current.gateFlash,
        donatedHeight: state.donatedHeight,
      });
      ctx.restore();

      hitRegionsRef.current = regions;

      const watchCard = watchCardRef.current;
      if (watchCard) {
        const cam = settlementCamera(stageSize.width, stageSize.height);
        const truck = truckSimRef.current.watchedTruckState;
        const anchorX = truck ? truck.x : ROAD_WORLD.gateX - 1.2;
        const anchor = projectIso(cam, anchorX, ROAD_WORLD.yCenter, 0.5);
        const left = Math.max(
          12,
          Math.min(stageSize.width - WATCH_CARD_WIDTH - 12, anchor.x - WATCH_CARD_WIDTH * 0.5),
        );
        const top = Math.max(
          12,
          Math.min(stageSize.height - WATCH_CARD_HEIGHT - 62, anchor.y - WATCH_CARD_HEIGHT - 58),
        );
        watchCard.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
      }

      // Keep floating hover card anchored smoothly as the building lifts.
      if (activeHovered !== null) {
        const match = regions.find((r) => r.height === activeHovered);
        if (match) {
          setHoverSnap((prev) => {
            if (
              prev &&
              prev.height === match.height &&
              Math.abs(prev.anchor.x - match.anchor.x) < 1 &&
              Math.abs(prev.anchor.y - match.anchor.y) < 1
            ) {
              return prev;
            }
            return { height: match.height, anchor: match.anchor };
          });
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [stageSize.width, stageSize.height]);

  function findHit(clientX: number, clientY: number): TowerHitRegion | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    for (const region of hitRegionsRef.current) {
      if (pointInPolygon(px, py, region.polygon)) {
        return region;
      }
    }
    return null;
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const hit = findHit(event.clientX, event.clientY);
    if (hit) {
      hoveredHeightRef.current = hit.height;
      setHoverSnap({ height: hit.height, anchor: hit.anchor });
    } else if (hoveredHeightRef.current !== null) {
      hoveredHeightRef.current = null;
      setHoverSnap(null);
    }
  }

  function handlePointerLeave() {
    hoveredHeightRef.current = null;
    setHoverSnap(null);
  }

  function handleClick(event: PointerEvent<HTMLCanvasElement>) {
    const hit = findHit(event.clientX, event.clientY);
    if (hit) {
      onSelectBlock(hit.height);
    }
  }

  const hoveredBlock = useMemo(() => {
    if (!hoverSnap) return null;
    return blocks.find((b) => b.height === hoverSnap.height) ?? null;
  }, [blocks, hoverSnap]);

  const tipHeight = blocks[0]?.height ?? null;

  return (
    <section className="bsc-stage is-bitcoin" ref={containerRef} aria-label="Bitcoin Settlement City isometric view">
      <SceneBackdrop scene="bitcoin" theme={theme} />
      <canvas
        ref={canvasRef}
        className={hoverSnap ? "bsc-canvas is-interactive" : "bsc-canvas"}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
      />
      <SceneForeground scene="bitcoin" theme={theme} />

      {hoverSnap && hoveredBlock ? (
        <HoverCard
          block={hoveredBlock}
          isTip={hoveredBlock.height === tipHeight}
          anchor={hoverSnap.anchor}
          stageWidth={stageSize.width}
          stageHeight={stageSize.height}
        />
      ) : null}

      {watchedTx ? (
        <WatchedTxCard
          key={watchedTx.txid}
          tx={watchedTx}
          cardRef={watchCardRef}
          onDismiss={() => onDismissWatch?.()}
        />
      ) : null}

      <div className="bsc-stage-hud">
        <div className="bsc-legend-pill">
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-btc" />
            <span>Chain Tip</span>
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-teal" />
            <span>Confirmed Blocks</span>
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-green" />
            <span>High Tx Density</span>
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-copper" />
            <span>High Fee Tier</span>
          </span>
        </div>

        <div className="bsc-stage-caption">
          <span>{blocks.length} towers</span>
          <span aria-hidden="true">·</span>
          <span>{mempoolProfile.targetTruckCount} mempool trucks</span>
          <span aria-hidden="true">·</span>
          <span>Hover or click a tower</span>
        </div>
      </div>

      {loading && blocks.length === 0 ? (
        <div className="bsc-stage-overlay" role="status">
          <div className="bsc-overlay-card">
            <span className="bsc-overlay-dot" />
            <span>Connecting to live Bitcoin mainnet telemetry…</span>
          </div>
        </div>
      ) : null}

      {error && blocks.length === 0 ? (
        <div className="bsc-stage-overlay" role="alert">
          <div className="bsc-overlay-card is-error">
            <p>{error}</p>
            <button type="button" className="bsc-btn bsc-btn-accent" onClick={onRetry}>
              Retry Connection
            </button>
          </div>
        </div>
      ) : null}
      <MusicCredit />
    </section>
  );
}
