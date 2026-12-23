import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { SceneBackdrop, SceneForeground } from "./backdrop/SceneBackdrop";
import { createComet, stepComet, type CometState } from "../cardano/cometSim";
import { DONATION_IMPACT_MS, useDonationImpact } from "../config/donationImpact";
import { mapBlocksToRing, RING_SLOTS, RING_START_ANGLE, slotAngle } from "../cardano/ringMapping";
import { createRingCamera, renderOuroborosCity, type RingHitRegion } from "../cardano/ringRenderer";
import { epochProgress, estimateEpochSlot } from "../cardano/slots";
import type { CardanoBlock, CardanoTip } from "../cardano/types";
import { pointInPolygon } from "../city/projection";
import type { ScreenPoint } from "../city/types";
import type { ThemeMode } from "../data/types";
import type { WatchedTx } from "../watch/types";
import { CardanoHoverCard } from "./CardanoHoverCard";
import { WatchedTxCard } from "./WatchedTxCard";
import "../cardano/ouroboros.css";

interface CardanoCityStageProps {
  blocks: CardanoBlock[];
  tip: CardanoTip | null;
  theme: ThemeMode;
  selectedHeight: number | null;
  risingBlocks: Record<number, number>;
  loading: boolean;
  error: string | null;
  onSelectBlock: (height: number) => void;
  onRetry: () => void;
  watchedTx?: WatchedTx | null;
  onDismissWatch?: () => void;
}

const WATCH_CARD_WIDTH = 252;
const WATCH_CARD_HEIGHT = 156;
const ROTATION_SPEED = 0.022;

interface HoverSnapshot {
  height: number;
  anchor: ScreenPoint;
}

export function CardanoCityStage({
  blocks,
  tip,
  theme,
  selectedHeight,
  risingBlocks,
  loading,
  error,
  onSelectBlock,
  onRetry,
  watchedTx = null,
  onDismissWatch,
}: CardanoCityStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const regionsRef = useRef<RingHitRegion[]>([]);
  const hoverLiftsRef = useRef<Map<number, number>>(new Map());
  const hoveredHeightRef = useRef<number | null>(null);
  const rotationRef = useRef(0);
  const speedRef = useRef(ROTATION_SPEED);
  const cometRef = useRef<CometState | null>(null);
  const donationCometRef = useRef<CometState | null>(null);
  const donationHeightRef = useRef<number | null>(null);
  const watchCardRef = useRef<HTMLDivElement | null>(null);

  const [stageSize, setStageSize] = useState({ width: 960, height: 540 });
  const [hoverSnap, setHoverSnap] = useState<HoverSnapshot | null>(null);

  const buildings = useMemo(() => mapBlocksToRing(blocks), [blocks]);
  const tipHeight = tip?.height ?? blocks[0]?.height ?? null;

  const watchedHeight = useMemo(() => {
    const h = watchedTx?.blockHeight ?? null;
    return h !== null && buildings.some((b) => b.block.height === h) ? h : null;
  }, [watchedTx?.blockHeight, buildings]);

  const sceneRef = useRef({
    theme,
    buildings,
    selectedHeight,
    risingBlocks,
    tip,
    watchedHeight,
    watchedConfirmed: watchedTx?.status === "confirmed",
    hasWatched: watchedTx !== null,
  });

  useEffect(() => {
    sceneRef.current = {
      theme,
      buildings,
      selectedHeight,
      risingBlocks,
      tip,
      watchedHeight,
      watchedConfirmed: watchedTx?.status === "confirmed",
      hasWatched: watchedTx !== null,
    };
  }, [theme, buildings, selectedHeight, risingBlocks, tip, watchedHeight, watchedTx]);

  const watchedId = watchedTx?.txid ?? null;
  useEffect(() => {
    cometRef.current = watchedId ? createComet(RING_START_ANGLE) : null;
  }, [watchedId]);

  const { seq: donationSeq } = useDonationImpact();
  const seenDonationSeq = useRef(donationSeq);
  useEffect(() => {
    if (donationSeq === seenDonationSeq.current) return;
    seenDonationSeq.current = donationSeq;
    donationCometRef.current = createComet(RING_START_ANGLE);
    donationHeightRef.current = tipHeight;
    const timer = window.setTimeout(() => {
      donationCometRef.current = null;
      donationHeightRef.current = null;
    }, DONATION_IMPACT_MS);
    return () => window.clearTimeout(timer);
  }, [donationSeq]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (!width || !height) return;
      setStageSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Blue mark masked from the first frame of the supplied Scene7_b5bc clip.
    const logo = new Image();
    logo.src = "/cardano-mark.png";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      // The rotating lots need redrawing, but their slow motion doesn't
      // benefit from repainting the whole city at high refresh rates.
      if (now - lastTime < 1000 / 30 - 1) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(2, Math.max(1.4, window.devicePixelRatio || 1));
      const targetW = Math.round(stageSize.width * dpr);
      const targetH = Math.round(stageSize.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const state = sceneRef.current;
      const hovered = hoveredHeightRef.current;

      const speedTarget = hovered !== null ? 0 : ROTATION_SPEED;
      speedRef.current += (speedTarget - speedRef.current) * Math.min(1, dt * 3);
      if (!reducedMotion.matches) rotationRef.current += speedRef.current * dt;

      const lifts = hoverLiftsRef.current;
      const lerpRate = Math.min(1, dt * 8);
      for (const b of state.buildings) {
        const h = b.block.height;
        const current = lifts.get(h) ?? 0;
        const target = hovered === h ? 1 : 0;
        const next = current + (target - current) * lerpRate;
        if (Math.abs(next) < 0.002 && target === 0) lifts.delete(h);
        else lifts.set(h, next);
      }

      if (state.hasWatched && cometRef.current) {
        const targetBuilding =
          state.watchedHeight !== null
            ? state.buildings.find((b) => b.block.height === state.watchedHeight)
            : undefined;
        cometRef.current = stepComet(cometRef.current, dt, {
          angle: targetBuilding ? slotAngle(targetBuilding.slot, rotationRef.current) : null,
          confirmed: state.watchedConfirmed,
        });
      }

      if (donationCometRef.current) {
        const donationBuilding =
          donationHeightRef.current !== null
            ? state.buildings.find((b) => b.block.height === donationHeightRef.current)
            : state.buildings.find((b) => b.isTip) ?? state.buildings[0];
        if (donationBuilding) donationHeightRef.current = donationBuilding.block.height;
        donationCometRef.current = stepComet(
          { ...donationCometRef.current, orbitTime: 12 },
          dt,
          {
            angle: donationBuilding ? slotAngle(donationBuilding.slot, rotationRef.current) : null,
            confirmed: true,
          },
        );
      }

      const progress = state.tip ? epochProgress(estimateEpochSlot(state.tip, Date.now())) : 0;

      ctx.save();
      ctx.scale(dpr, dpr);
      const { regions, cometAnchor } = renderOuroborosCity({
        ctx,
        width: stageSize.width,
        height: stageSize.height,
        nowMs: now,
        reducedMotion: reducedMotion.matches,
        logo: logo.complete && logo.naturalWidth ? logo : null,
        theme: state.theme,
        buildings: state.buildings,
        rotation: rotationRef.current,
        epochProgress: progress,
        hoveredHeight: hovered,
        selectedHeight: state.selectedHeight,
        hoverLifts: lifts,
        risingBlocks: state.risingBlocks,
        comet: state.hasWatched ? cometRef.current : null,
        watchedHeight: state.watchedHeight,
        donationComet: donationCometRef.current,
        donationHeight: donationHeightRef.current,
      });
      ctx.restore();
      regionsRef.current = regions;

      const watchCard = watchCardRef.current;
      if (watchCard) {
        const fallback = createRingCamera(stageSize.width, stageSize.height);
        const anchor = cometAnchor ?? { x: fallback.originX, y: fallback.originY };
        const left = Math.max(12, Math.min(stageSize.width - WATCH_CARD_WIDTH - 12, anchor.x - WATCH_CARD_WIDTH * 0.5));
        const top = Math.max(12, Math.min(stageSize.height - WATCH_CARD_HEIGHT - 62, anchor.y - WATCH_CARD_HEIGHT - 44));
        watchCard.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
      }

      if (hovered !== null) {
        const match = regions.find((r) => r.height === hovered);
        if (match) {
          setHoverSnap((prev) =>
            prev &&
            prev.height === match.height &&
            Math.abs(prev.anchor.x - match.anchor.x) < 1 &&
            Math.abs(prev.anchor.y - match.anchor.y) < 1
              ? prev
              : { height: match.height, anchor: match.anchor },
          );
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [stageSize.width, stageSize.height]);

  function findHit(clientX: number, clientY: number): RingHitRegion | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    return regionsRef.current.find((r) => pointInPolygon(px, py, r.polygon)) ?? null;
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
    if (hit) onSelectBlock(hit.height);
  }

  const hoveredBlock = useMemo(
    () => (hoverSnap ? (blocks.find((b) => b.height === hoverSnap.height) ?? null) : null),
    [blocks, hoverSnap],
  );

  return (
    <section className="bsc-stage is-ada" ref={containerRef} aria-label="Ouroboros City isometric view">
      <SceneBackdrop scene="cardano" theme={theme} />
      <canvas
        ref={canvasRef}
        className={hoverSnap ? "bsc-canvas is-interactive" : "bsc-canvas"}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
      />
      <SceneForeground scene="cardano" theme={theme} />

      {hoverSnap && hoveredBlock ? (
        <CardanoHoverCard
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
            <span className="bsc-swatch swatch-green" />
            <span>Chain Tip</span>
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-teal" />
            <span>Confirmed Blocks</span>
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-ada" />
            <span>Verification Seal</span>
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-copper" />
            <span>Watched</span>
          </span>
        </div>

        <div className="bsc-stage-caption">
          <span>
            {Math.min(buildings.length, RING_SLOTS)} of {RING_SLOTS} ring slots
          </span>
          <span aria-hidden="true">·</span>
          <span>Hover or click a building</span>
        </div>
      </div>

      {loading && blocks.length === 0 ? (
        <div className="bsc-stage-overlay" role="status">
          <div className="bsc-overlay-card">
            <span className="bsc-overlay-dot" />
            <span>Connecting to live Cardano mainnet data…</span>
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
    </section>
  );
}
