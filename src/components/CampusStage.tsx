import { useEffect, useRef } from "react";
import type { Campus } from "../bittensor/campus";
import { drawCampus } from "../bittensor/grounds";
import { drawMotion } from "../bittensor/motion";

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

interface Props {
  camera: Campus;
  paused: boolean;
}

export function CampusStage({ camera, paused }: Props) {
  const art = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);

  // One cached bitmap for all architecture and landscaping. Never repaint it
  // for an animation frame, hover, selection or camera translation.
  useEffect(() => {
    const ctx = prepare(art.current!, camera, Math.min(2, Math.max(1.4, devicePixelRatio)));
    const logo = new Image();
    logo.onload = () => drawCampus(ctx, camera, logo);
    logo.onerror = () => drawCampus(ctx, camera, null);
    logo.src = "/tao.png";
    return () => { logo.onload = logo.onerror = null; };
  }, [camera]);

  useEffect(() => {
    const ctx = prepare(overlay.current!, camera, Math.min(1.5, devicePixelRatio));
    const render = () => {
      ctx.save();
      ctx.resetTransform();
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
      drawMotion(ctx, camera, clock.current);
    };
    render();
    if (paused) return;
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
  }, [camera, paused]);

  return (
    <>
      <canvas ref={art} aria-hidden="true" />
      <canvas ref={overlay} aria-hidden="true" />
    </>
  );
}
