import { useEffect, useRef } from "react";
import type { Campus, Lab } from "../bittensor/campus";
import { drawCampus, drawCampusLabs } from "../bittensor/grounds";
import { drawMotion } from "../bittensor/motion";
import {
  CAMPUS_CHANGE_MS, CAMPUS_DECONSTRUCT_MS, CAMPUS_SWAP_MS, buildProgress, constructingPose,
  deconstructingPose, incomingPose, outgoingPose, swapProgress, type LabPose,
} from "../bittensor/swap";
import { DONATION_GLOW } from "../config/donationImpact";

function prepare(canvas: HTMLCanvasElement, camera: Campus, density: number) {
  const { width, height, scale, origin } = camera;
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(density, density);
  ctx.translate(...origin);
  ctx.scale(scale, scale);
  return ctx;
}

export interface CampusSwap {
  from: readonly Lab[];
  to: readonly Lab[];
  startedAt: number;
}

interface Props {
  camera: Campus;
  paused: boolean;
  labs: readonly Lab[];
  swap?: CampusSwap | null;
  highlightIndex?: number | null;
  onSwapEnd?: () => void;
}

function posesFor(swap: CampusSwap, now: number, side: "from" | "to"): LabPose[] {
  const elapsed = now - swap.startedAt;
  const travelStart = swap.startedAt + CAMPUS_DECONSTRUCT_MS;
  if (side === "from") {
    if (elapsed < CAMPUS_DECONSTRUCT_MS) {
      const pose = deconstructingPose(elapsed / CAMPUS_DECONSTRUCT_MS);
      return swap.from.map(() => pose);
    }
    const leaving = outgoingPose(swapProgress(travelStart, now));
    const slab = deconstructingPose(1).rise;
    return swap.from.map(() => ({ ...leaving, rise: slab }));
  }
  if (elapsed < CAMPUS_DECONSTRUCT_MS) {
    return swap.to.map(() => ({ along: 2.55, lift: 8, rise: 0.08, alpha: 0 }));
  }
  const pose = elapsed < CAMPUS_DECONSTRUCT_MS + CAMPUS_SWAP_MS
    ? incomingPose(swapProgress(travelStart, now))
    : constructingPose(buildProgress(travelStart, now));
  return swap.to.map(() => pose);
}

export function CampusStage({
  camera, paused, labs, swap = null, highlightIndex = null, onSwapEnd,
}: Props) {
  const art = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);
  const labsRef = useRef(labs);
  const swapRef = useRef(swap);
  const highlightRef = useRef(highlightIndex);
  const onSwapEndRef = useRef(onSwapEnd);
  labsRef.current = labs;
  swapRef.current = swap;
  highlightRef.current = highlightIndex;
  onSwapEndRef.current = onSwapEnd;

  const labKey = labs.map((lab) => `${lab.id}:${lab.score}:${lab.name}`).join("|");

  // Grounds and hub stay cached. Labs are redrawn only when the settled group changes.
  useEffect(() => {
    const ctx = prepare(art.current!, camera, Math.min(2, Math.max(1.4, devicePixelRatio)));
    const logo = new Image();
    const paint = () => drawCampus(ctx, camera, logo.complete && logo.naturalWidth ? logo : null, labsRef.current, !swapRef.current);
    logo.onload = paint;
    logo.onerror = paint;
    logo.src = "/tao.png";
    paint();
    return () => { logo.onload = logo.onerror = null; };
  }, [camera, labKey, swap]);

  useEffect(() => {
    const ctx = prepare(overlay.current!, camera, Math.min(1.5, devicePixelRatio));
    let ended = false;
    const render = () => {
      ctx.save();
      ctx.resetTransform();
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
      const active = swapRef.current;
      if (active) {
        const now = performance.now();
        drawCampusLabs(ctx, camera, active.from, posesFor(active, now, "from"));
        drawCampusLabs(ctx, camera, active.to, posesFor(active, now, "to"));
        if (!ended && now - active.startedAt >= CAMPUS_CHANGE_MS) {
          ended = true;
          onSwapEndRef.current?.();
        }
      }
      drawMotion(ctx, camera, clock.current);
      const highlight = highlightRef.current;
      if (highlight !== null) {
        const point = highlight < camera.positions.length ? camera.positions[highlight] : [0, 0];
        if (point) {
          ctx.save();
          ctx.strokeStyle = DONATION_GLOW.bittensor;
          ctx.lineWidth = 2.4;
          ctx.shadowColor = DONATION_GLOW.bittensor;
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.ellipse(point[0], point[1] + 8, highlight < camera.positions.length ? 46 : 78, highlight < camera.positions.length ? 20 : 32, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    };
    render();
    if (paused && !swap && highlightIndex === null) return;
    let previous = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      if (now - previous >= 1000 / 30 - 1) {
        clock.current += Math.min(100, now - previous) / 1000;
        previous = now;
        render();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [camera, paused, swap, highlightIndex]);

  return (
    <>
      <canvas ref={art} aria-hidden="true" />
      <canvas ref={overlay} aria-hidden="true" />
    </>
  );
}
