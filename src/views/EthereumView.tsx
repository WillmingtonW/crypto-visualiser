import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { DonationField } from "../components/DonationField";
import { FeedStatus } from "../components/FeedStatus";
import { SUPPORT_CONFIG } from "../config/support";
import { buildings, logoMount } from "../ethereum/architecture";
import { formatGwei, type EthereumLiveSnapshot } from "../ethereum/api";
import { crystal } from "../ethereum/crystal";
import { district, traffic } from "../ethereum/district";
import { geometry, paving } from "../ethereum/geometry";
import { activity, copper, green, labs, layout, target, teal, towerScale, type Hub } from "../ethereum/hub";
import { DONATION_GLOW, donationImpactProgress, useDonationImpactClock } from "../config/donationImpact";
import { useEthereumLive } from "../hooks/useEthereumLive";
import { drawDonationPulse } from "../utils/donationPulse";
import { formatCount, formatHeight } from "../utils/format";
import { Paint } from "../utils/paint";
import "../ethereum/hub.css";

function layer(canvas: HTMLCanvasElement, hub: Hub, density: number) {
  canvas.width = Math.round(hub.width * density);
  canvas.height = Math.round(hub.height * density);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(density, density);
  ctx.translate(...hub.origin);
  ctx.scale(hub.scale, hub.scale);
  return new Paint(ctx);
}

function Stage({ hub, paused, tick, impactStartedAt }: {
  hub: Hub; paused: boolean; tick: number; impactStartedAt: number | null;
}) {
  const ground = useRef<HTMLCanvasElement>(null);
  const street = useRef<HTMLCanvasElement>(null);
  const skyline = useRef<HTMLCanvasElement>(null);
  const impact = useRef<HTMLCanvasElement>(null);
  const logo = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const impactStartedAtRef = useRef(impactStartedAt);
  impactStartedAtRef.current = impactStartedAt;
  const inlays = useMemo(() => paving(hub), [hub]);

  // The static district and occasional score updates are outside the traffic loop.
  useLayoutEffect(() => {
    const p = layer(ground.current!, hub, Math.min(1.5, devicePixelRatio));
    district(p, hub);
    inlays(p);
  }, [hub, inlays]);
  useLayoutEffect(() => {
    buildings(layer(skyline.current!, hub, Math.min(2, Math.max(1.5, devicePixelRatio))), hub, tick);
  }, [hub, tick]);
  useEffect(() => {
    const p = layer(street.current!, hub, Math.min(1.5, Math.max(1.25, devicePixelRatio)));
    const impactPaint = layer(impact.current!, hub, Math.min(1.5, Math.max(1.25, devicePixelRatio)));
    const sculpture = new Paint(logo.current!.getContext("2d")!);
    const render = () => {
      p.ctx.save();
      p.ctx.resetTransform();
      p.ctx.clearRect(0, 0, p.ctx.canvas.width, p.ctx.canvas.height);
      p.ctx.restore();
      inlays(p, elapsed.current);
      geometry(p, hub, elapsed.current);
      traffic(p, hub, elapsed.current);
      crystal(sculpture, elapsed.current);
      impactPaint.ctx.save();
      impactPaint.ctx.resetTransform();
      impactPaint.ctx.clearRect(0, 0, impactPaint.ctx.canvas.width, impactPaint.ctx.canvas.height);
      impactPaint.ctx.restore();
      const startedAt = impactStartedAtRef.current;
      if (startedAt !== null) {
        const dest = hub.positions[0] ?? [0, 0];
        drawDonationPulse(
          impactPaint.ctx,
          [0, 0],
          dest,
          donationImpactProgress(startedAt, performance.now()),
          DONATION_GLOW.ethereum,
        );
      }
    };
    render();
    if (paused && impactStartedAt === null) return;
    let last = performance.now();
    let frame: number;
    const animate = (now: number) => {
      if (now - last >= 40) {
        elapsed.current += Math.min(now - last, 100) / 1000;
        last = now;
        render();
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [hub, paused, inlays, impactStartedAt]);

  return <>
    <canvas ref={ground} aria-hidden="true" />
    <canvas ref={street} aria-hidden="true" />
    <canvas ref={skyline} aria-hidden="true" />
    <canvas ref={impact} aria-hidden="true" />
    {/* The mark sits in front of the pedestal surface, not behind the skyline. */}
    <canvas ref={logo} aria-hidden="true" width={256} height={417}
      style={{ ...logoMount(hub), width: "auto", transform: "translateX(-50%)" }} />
  </>;
}

function Inspector({ hub, index, tick, close, live }: {
  hub: Hub; index: number; tick: number; close?: () => void; live: EthereumLiveSnapshot | null;
}) {
  const lab = labs[index];
  const [x, y] = hub.positions[index] ?? [0, 0];
  const left = hub.origin[0] + x * hub.scale;
  const offset = (lab ? 101 : 151 * towerScale) * hub.scale + 12;
  const side = x > 0 ? left - offset - 268 : left + offset;
  const top = hub.width < 640 ? (y < 0 ? hub.height - 234 : 12) : hub.origin[1] + y * hub.scale - 155;
  const score = lab && activity(index, tick);
  return (
    <aside className={`inspector${close ? " pinned" : ""}`} style={{
      left: Math.max(12, Math.min(hub.width - 280, side)),
      top: Math.max(12, Math.min(hub.height - 234, top)),
    }}>
      {close && <button aria-label="Close inspector" onClick={close}>×</button>}
      <div className="eyebrow">{lab ? "Execution layer" : "Consensus layer"}</div>
      <h2>{lab?.name ?? "Beacon Hub"}</h2>
      <p>{lab?.work ?? "Coordinates validators and finalises blocks across Ethereum."}</p>
      {score && <>
        <div className="metric">Activity <strong style={{ color: score.color }}>{score.label}</strong></div>
        <div className="metric">Relative score <strong>{score.score}/100</strong></div>
        <div className="meter"><div style={{ width: `${score.score}%`, background: score.color }} /></div>
      </>}
      <div className="metric">Beacon consensus <strong style={{ color: teal }}>{live ? "Synced" : "Awaiting feed"}</strong></div>
      {live && <>
        <div className="metric">Latest block <strong>{formatHeight(live.blockNumber)}</strong></div>
        <div className="metric">Gas price <strong>{formatGwei(live.gasPriceWei)}</strong></div>
        {!lab && <>
          <div className="metric">Base fee <strong>{formatGwei(live.baseFeeWei)}</strong></div>
          <div className="metric">Tip transactions <strong>{formatCount(live.txCount)}</strong></div>
          {live.slot !== null && <div className="metric">Beacon slot <strong>{formatCount(live.slot)}</strong></div>}
        </>}
      </>}
      {!live && !lab && <>
        <div className="metric">Slot <strong>—</strong></div>
        <div className="metric">Execution labs <strong>{labs.length} active</strong></div>
      </>}
    </aside>
  );
}

export default function EthereumView() {
  const area = useRef<HTMLDivElement>(null);
  const [[width, height], resize] = useState([0, 0]);
  const hub = useMemo(() => layout(width, height), [width, height]);
  const [paused, pause] = useState(true);
  const [tick, advance] = useState(0);
  const [hover, preview] = useState<number | null>(null);
  const [pinned, pin] = useState<number | null>(null);
  const active = pinned ?? hover;
  const feed = useEthereumLive(true);
  const impactStartedAt = useDonationImpactClock();
  function dismiss() {
    pin(null);
    preview(null);
  }

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect: box }]) => resize([box.width, box.height]));
    observer.observe(area.current!);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => pause(reduced.matches);
    sync();
    reduced.addEventListener("change", sync);
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") dismiss(); };
    window.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => advance(t => t + 1), 6000);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div className="campus beacon" ref={area} onPointerDown={e => {
      if (e.target === e.currentTarget) dismiss();
    }}>
      {width > 0 && height > 0 && <>
        <Stage hub={hub} paused={paused} tick={tick} impactStartedAt={impactStartedAt} />
        <div className="vignette" />
        {[...hub.positions, [0, 0]].map(([x, y], i) => {
          const lab = labs[i];
          const size = target(hub.scale, !!lab);
          const color = lab ? activity(i, tick).color : teal;
          return (
            <button key={i} className={`target${active === i ? " highlighted" : ""}`} style={{
              left: hub.origin[0] + x * hub.scale, top: hub.origin[1] + y * hub.scale - size.top,
              width: size.width, height: size.height, "--light": color,
            } as CSSProperties}
              aria-label={lab ? `${lab.name} lab` : "Beacon Hub consensus status"}
              aria-pressed={pinned === i}
              onPointerEnter={e => { if (e.pointerType === "mouse") preview(i); }}
              onPointerLeave={() => preview(null)}
              onFocus={e => { if (e.currentTarget.matches(":focus-visible")) preview(i); }}
              onBlur={() => preview(null)}
              onClick={() => { preview(null); pin(pinned === i ? null : i); }}>
              <span className="outline" style={{ height: size.depth * 2 }} />
              {lab && <span className="identifier"><i />{lab.name}</span>}
            </button>
          );
        })}
        {active !== null && <Inspector hub={hub} tick={tick} index={active} live={feed.data}
          close={pinned === null ? undefined : dismiss} />}
      </>}
      <section className="map-title">
        <div className="eyebrow">Ethereum <span>/</span> ETH</div>
        <h1>Beacon Hub</h1>
        <p>{labs.length} execution labs<small><span>·</span> {feed.data ? `Block ${formatHeight(feed.data.blockNumber)}` : "Consensus synced"}</small></p>
      </section>
      <aside className="map-rail" aria-label="Ethereum live status and donation">
        <FeedStatus
          mode={feed.mode}
          source={feed.data?.sourceLabel ?? "Public Ethereum RPC"}
          error={feed.error}
          detail={feed.data ? `${formatGwei(feed.data.gasPriceWei)} · ${formatCount(feed.data.txCount)} txs in tip` : "Waiting for gas price and latest block"}
        />
        <DonationField support={SUPPORT_CONFIG.ethereum} compact />
      </aside>
      <div className="legend">
        <div className="eyebrow">Execution activity</div>
        <div className="levels">
          <span><i style={{ background: green }} />High</span>
          <span><i />Steady</span>
          <span><i style={{ background: copper }} />Low</span>
        </div>
      </div>
      <div className="controls">
        <button aria-label={paused ? "Play simulation" : "Pause simulation"}
          title={paused ? "Play simulation" : "Pause simulation"} onClick={() => pause(!paused)}>
          <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7"
            fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={paused ? "M7 4L19 12L7 20Z" : "M8 5V19M16 5V19"} />
          </svg>
        </button>
      </div>
    </div>
  );
}
