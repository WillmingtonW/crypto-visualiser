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
import { useDonationPlacement, useDonationSighting } from "../config/incomingDonation";
import { createNightDistrict } from "../midnight/renderer";
import type { NightBuildingHitRegion, NightDistrictBuilding } from "../midnight/types";
import { isUncovered, rainClearedFor, toggleUncover } from "../midnight/uncover";
import { MidnightHoverCard } from "./MidnightHoverCard";
import { MusicCredit } from "./MusicCredit";
import "../midnight/district.css";

interface MidnightStageProps {
  buildings: NightDistrictBuilding[];
  tipHeight: number;
  sourceLabel: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  uncoveredIds: ReadonlySet<string>;
  onUncoveredChange: (next: Set<string>) => void;
}

interface HoverSnapshot {
  id: string;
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
}: MidnightStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<NightBuildingHitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const logoImageRef = useRef<CanvasImageSource | null>(null);

  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [hoverSnap, setHoverSnap] = useState<HoverSnapshot | null>(null);
  const hovered = buildings.find(building => building.id === hoverSnap?.id);
  const sighting = useDonationSighting();
  const { setPlaced } = useDonationPlacement();
  const donation = sighting?.network === "midnight" ? sighting : null;
  const donationId = donation?.blockHeight !== null && donation?.blockHeight !== undefined
    ? buildings.find((building) => building.block.height === donation.blockHeight)?.id ?? null
    : null;
  const donationIdRef = useRef(donationId);
  donationIdRef.current = donationId;

  useEffect(() => {
    if (!donation) return;
    setPlaced(donationId !== null);
  }, [donation, donationId, setPlaced]);

  // Click/tap disclosure belongs to the card, not to the hover lighting.
  const buildingsRef = useRef(buildings);

  useEffect(() => {
    buildingsRef.current = buildings;
  }, [buildings]);

  // Load the official Night logo once; remapped to teal-on-transparent for dark UI.
  useEffect(() => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      logoImageRef.current = prepareNightLogoForDarkUi(img);
    };
    img.src = MIDNIGHT_LOGO_SRC;
    return () => {
      img.onload = null;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const width = el.clientWidth;
      const height = Math.max(240, el.clientHeight);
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
    if (!canvas || stageSize.width < 100) return;
    hoveredIdRef.current = null;
    setHoverSnap(null);
    const snapshot = createNightDistrict(canvas, stageSize.width, stageSize.height);
    let current = buildingsRef.current;
    let scene = snapshot(current);
    hitRegionsRef.current = scene.regions;
    let dust = seedDustField(current);
    let walkers = seedWalkers();
    let vehicles = seedVehicles();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastReduced = false;
    let clock = 0;
    let lastHover: string | null = null;
    let lastLogo: CanvasImageSource | null = null;

    let frame = 0;
    let last = performance.now();

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 1000 / 30 - 1) return;
      if (reduced.matches && lastReduced && current === buildingsRef.current &&
          lastHover === hoveredIdRef.current && lastLogo === logoImageRef.current &&
          donationIdRef.current === null) return;
      const dt = Math.min(100, now - last);
      last = now;
      if (buildingsRef.current !== current) {
        const next = buildingsRef.current;
        const sameShape = next.length === current.length && next.every((building, index) => {
          const prev = current[index];
          return prev && prev.id === building.id && prev.heightUnits === building.heightUnits
            && prev.hasNightCore === building.hasNightCore && prev.block.disclosure === building.block.disclosure;
        });
        current = next;
        scene = snapshot(current);
        hitRegionsRef.current = scene.regions;
        if (!sameShape) dust = seedDustField(current);
      }
      if (!reduced.matches) {
        clock += dt;
        dust = stepDustField(dust, current, dt);
        walkers = stepWalkers(walkers, dt);
        vehicles = stepVehicles(vehicles, dt);
      }
      lastReduced = reduced.matches;
      lastHover = hoveredIdRef.current;
      lastLogo = logoImageRef.current;
      scene.draw({
        nowMs: clock,
        reducedMotion: reduced.matches,
        dust, walkers, vehicles,
        hoveredId: lastHover,
        logoImage: lastLogo,
        donationId: donationIdRef.current,
      });
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [stageSize]);

  function hitTest(clientX: number, clientY: number): NightBuildingHitRegion | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const region of hitRegionsRef.current) {
      if (pointInPolygon(x, y, region.polygon)) return region;
    }
    return null;
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const hit = hitTest(event.clientX, event.clientY);
    const nextId = hit?.id ?? null;
    if (hoveredIdRef.current !== nextId) {
      hoveredIdRef.current = nextId;
      setHoverSnap(hit);
    }
  }

  function onPointerLeave() {
    hoveredIdRef.current = null;
    setHoverSnap(null);
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    const hit = hitTest(event.clientX, event.clientY);
    if (!hit) return;
    onUncoveredChange(toggleUncover(uncoveredIds, hit.id));
  }

  return (
    <section
      className="bsc-stage is-midnight"
      ref={containerRef}
      aria-label="Midnight Night District isometric view"
      data-logo-src={MIDNIGHT_LOGO_SRC}
      data-dust-remaining={buildings
        .filter((building) => building.hasNightCore)
        .map((building) => `${building.id}:${Math.round(building.block.dustLevel * 100)}`)
        .join(",")}
    >
      <canvas
        ref={canvasRef}
        className="bsc-canvas is-interactive"
        style={{ touchAction: "none" }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
      />

      {hoverSnap && hovered ? (
        <MidnightHoverCard
          building={hovered}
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
      <MusicCredit />
    </section>
  );
}
