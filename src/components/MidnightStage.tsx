import { useEffect, useRef, useState, type PointerEvent } from "react";
import { pointInPolygon } from "../city/projection";
import type { ScreenPoint } from "../city/types";
import { seedDustField, stepDustField } from "../midnight/dustSim";
import {
  seedVehicles,
  seedWalkers,
  stepVehicles,
  stepWalkers,
} from "../midnight/lifeSim";
import { MIDNIGHT_LOGO_SRC, prepareNightLogoForDarkUi } from "../midnight/logo";
import { renderNightDistrict } from "../midnight/renderer";
import type { NightBuildingHitRegion, NightDistrictBuilding } from "../midnight/types";
import { isUncovered, rainClearedFor, toggleUncover } from "../midnight/uncover";
import { MidnightHoverCard } from "./MidnightHoverCard";

interface MidnightStageProps {
  buildings: NightDistrictBuilding[];
  tipHeight: number;
  sourceLabel: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  uncoveredIds: ReadonlySet<string>;
  onUncoveredChange: (next: Set<string>) => void;
  selectedId: string | null;
  onSelectBuilding: (id: string | null) => void;
}

interface HoverSnapshot {
  id: string;
  building: NightDistrictBuilding;
  anchor: ScreenPoint;
}

export function MidnightStage({
  buildings,
  tipHeight,
  sourceLabel,
  loading,
  error,
  onRetry,
  uncoveredIds,
  onUncoveredChange,
  selectedId,
  onSelectBuilding,
}: MidnightStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<NightBuildingHitRegion[]>([]);
  const dustRef = useRef(seedDustField(buildings));
  const walkersRef = useRef(seedWalkers());
  const vehiclesRef = useRef(seedVehicles());
  const hoveredIdRef = useRef<string | null>(null);
  const logoImageRef = useRef<CanvasImageSource | null>(null);

  const [stageSize, setStageSize] = useState({ width: 960, height: 540 });
  const [hoverSnap, setHoverSnap] = useState<HoverSnapshot | null>(null);
  const [logoReady, setLogoReady] = useState(false);

  const sceneRef = useRef({
    buildings,
    uncoveredIds,
    selectedId,
  });

  useEffect(() => {
    sceneRef.current = { buildings, uncoveredIds, selectedId };
  }, [buildings, uncoveredIds, selectedId]);

  // Reseed DUST only when the building set changes — not on every uncover click.
  useEffect(() => {
    dustRef.current = seedDustField(buildings);
  }, [buildings]);

  // Load the official Night logo once; remapped to teal-on-transparent for dark UI.
  useEffect(() => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      logoImageRef.current = prepareNightLogoForDarkUi(img) ?? img;
      setLogoReady(true);
    };
    img.onerror = () => {
      logoImageRef.current = null;
      setLogoReady(false);
    };
    img.src = MIDNIGHT_LOGO_SRC;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.max(320, Math.round(rect.width));
      const height = Math.max(240, Math.round(rect.height));
      setStageSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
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

    let frame = 0;
    let last = performance.now();
    let cancelled = false;

    const loop = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(48, now - last);
      last = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { width, height } = stageSize;
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dustRef.current = stepDustField(dustRef.current, sceneRef.current.buildings, dt);
      walkersRef.current = stepWalkers(walkersRef.current, dt);
      vehiclesRef.current = stepVehicles(vehiclesRef.current, dt);

      const { regions } = renderNightDistrict({
        ctx,
        width,
        height,
        nowMs: now,
        buildings: sceneRef.current.buildings,
        dust: dustRef.current,
        walkers: walkersRef.current,
        vehicles: vehiclesRef.current,
        uncoveredIds: sceneRef.current.uncoveredIds,
        hoveredId: hoveredIdRef.current,
        selectedId: sceneRef.current.selectedId,
        logoImage: logoImageRef.current,
      });
      hitRegionsRef.current = regions;

      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [stageSize, logoReady]);

  function hitTest(clientX: number, clientY: number): NightBuildingHitRegion | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const ranked = [...hitRegionsRef.current].sort((a, b) => b.depth - a.depth);
    for (const region of ranked) {
      if (pointInPolygon(x, y, region.polygon)) return region;
    }
    return null;
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const hit = hitTest(event.clientX, event.clientY);
    const nextId = hit?.id ?? null;
    if (hoveredIdRef.current !== nextId) {
      hoveredIdRef.current = nextId;
      setHoverSnap(
        hit
          ? { id: hit.id, building: hit.building, anchor: hit.anchor }
          : null,
      );
    } else if (hit && hoverSnap) {
      setHoverSnap({ id: hit.id, building: hit.building, anchor: hit.anchor });
    }
  }

  function onPointerLeave() {
    hoveredIdRef.current = null;
    setHoverSnap(null);
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    const hit = hitTest(event.clientX, event.clientY);
    if (!hit) {
      onSelectBuilding(null);
      return;
    }
    onSelectBuilding(hit.id);
    onUncoveredChange(toggleUncover(uncoveredIds, hit.id));
  }

  return (
    <section
      className="bsc-stage is-midnight"
      ref={containerRef}
      aria-label="Midnight Night District isometric view"
      data-logo-src={MIDNIGHT_LOGO_SRC}
    >
      <canvas
        ref={canvasRef}
        className="bsc-canvas is-interactive"
        style={{ touchAction: "none" }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
      />

      {hoverSnap ? (
        <MidnightHoverCard
          building={hoverSnap.building}
          rainCleared={rainClearedFor(uncoveredIds, hoverSnap.id, hoverSnap.id)}
          uncovered={isUncovered(uncoveredIds, hoverSnap.id)}
          anchor={hoverSnap.anchor}
          stageWidth={stageSize.width}
          stageHeight={stageSize.height}
        />
      ) : null}

      <div className="bsc-stage-hud">
        <div className="bsc-legend-pill">
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-teal" /> NIGHT core
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-green" /> DUST field
          </span>
          <span className="bsc-legend-item">
            <span className="bsc-swatch swatch-copper" /> Shielded seal
          </span>
        </div>
        <div className="bsc-stage-caption">
          <span>TIP {tipHeight}</span>
          <span aria-hidden="true">·</span>
          <span>{sourceLabel}</span>
          <span aria-hidden="true">·</span>
          <span>Click to uncover</span>
        </div>
      </div>

      {loading ? (
        <div className="bsc-stage-overlay" role="status">
          Loading Night District…
        </div>
      ) : null}

      {error ? (
        <div className="bsc-stage-overlay" role="alert">
          <p>{error}</p>
          <button type="button" className="bsc-btn bsc-btn-accent" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : null}
    </section>
  );
}
