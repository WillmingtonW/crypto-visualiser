import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { labs, layout, performanceOf, targetSize, type Lab, type Point, teal } from "../bittensor/campus";
import type { BittensorLiveSnapshot } from "../bittensor/api";
import { CampusStage } from "../components/CampusStage";
import { DonationField } from "../components/DonationField";
import { FeedStatus } from "../components/FeedStatus";
import { useDonationImpactClock } from "../config/donationImpact";
import { SUPPORT_CONFIG } from "../config/support";
import { useBittensorLive } from "../hooks/useBittensorLive";
import { formatCount } from "../utils/format";

const hub = labs.length;
const home = { zoom: 1, x: 0, y: 0 };
const clamp = (n: number, bound: number) => Math.max(-bound, Math.min(bound, n));
const subnet = (lab: Lab) => `SN${String(lab.id).padStart(2, "0")}`;

function Icon({ path }: { path: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7"
      fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function Inspector({ index, style, close, live }: {
  index: number; style: CSSProperties; close?: () => void; live: BittensorLiveSnapshot | null;
}) {
  const lab = labs[index];
  const liveLab = lab ? live?.labs.find((row) => row.id === lab.id) : undefined;
  const score = liveLab?.score ?? lab?.score ?? 0;
  const { color, tier } = lab ? performanceOf(score) : { color: teal, tier: null };
  const rank = lab && live
    ? 1 + live.labs.filter((other) => other.score > score).length
    : lab && 1 + labs.filter((other) => other.score > lab.score).length;
  const emission = liveLab?.emissionPercent ?? lab?.emissions;
  return (
    <aside className={`inspector${close ? " pinned" : ""}`} style={style} aria-live="polite">
      {close && <button aria-label="Close inspector" onClick={close}><Icon path="M6 6L18 18M6 18L18 6" /></button>}
      <div className="eyebrow" style={{ color }}>{lab ? `Subnet ${subnet(lab)}` : "Network status"}</div>
      <h2>{lab ? (liveLab?.name ?? lab.name) : "TAO Hub"}</h2>
      <p>{lab ? lab.work : "Bittensor · Research Campus"}</p>
      {lab ? <>
        <div className="metric">Performance <strong style={{ color }}>{tier} · {score}/100</strong></div>
        <div className="meter"><div style={{ width: `${score}%`, background: color }} /></div>
        <div className="metric">Campus rank <strong>{rank} of {labs.length}</strong></div>
        <div className="metric">Emission share <strong>{emission !== undefined && emission !== null ? `${emission.toFixed(2)}%` : "—"}</strong></div>
        {liveLab?.emissionsPerDayTao != null && (
          <div className="metric">Emission / day <strong>{liveLab.emissionsPerDayTao.toFixed(1)} TAO</strong></div>
        )}
      </> : <>
        <div className="metric">Network <strong style={{ color }}>{live?.block ? "Live" : "Operational"}</strong></div>
        <div className="metric">Campus subnets <strong>{labs.length} mapped</strong></div>
        <div className="metric">Latest block <strong>{live?.block !== null && live?.block !== undefined ? formatCount(live.block) : "—"}</strong></div>
        <div className="metric">Campus emission <strong>{
          live ? `${live.labs.reduce((sum, row) => sum + (row.emissionPercent ?? 0), 0).toFixed(2)}%` : "—"
        }</strong></div>
        <div className="metric">Campus TAO / day <strong>{
          live ? live.labs.reduce((sum, row) => sum + (row.emissionsPerDayTao ?? 0), 0).toFixed(1) : "—"
        }</strong></div>
      </>}
    </aside>
  );
}

export function BittensorView() {
  const area = useRef<HTMLDivElement>(null);
  const [{ width, height }, resize] = useState({ width: 0, height: 0 });
  const camera = useMemo(() => layout(width, height), [width, height]);
  const [view, setView] = useState(home);
  const [paused, setPaused] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, pin] = useState<number | null>(null);
  const active = pinned ?? hover;
  const feed = useBittensorLive(true);
  const impactStartedAt = useDonationImpactClock();
  const drag = useRef<Point | null>(null);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      resize({ width: contentRect.width, height: contentRect.height });
      setView(home);
    });
    observer.observe(area.current!);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(reduced.matches);
    sync();
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
    };
  }, []);

  function dismiss() {
    pin(null);
    setHover(null);
  }

  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") dismiss(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);

  function zoomTo(zoom: number) {
    setView({ ...home, zoom });
    dismiss();
  }

  const scale = camera.scale * view.zoom;
  function project([x, y]: Point): Point {
    return [
      width / 2 + view.x + scale * x,
      height / 2 + view.y + scale * y + (camera.origin[1] - height / 2) * view.zoom,
    ];
  }
  function inspectorPosition(index: number) {
    const [x, y] = project(camera.positions[index] ?? [0, 0]);
    const offset = (index === hub ? 154 : 92) * scale + 16;
    const left = x > width / 2 ? x - offset - 268 : x + offset;
    const top = width < 640 ? (y < height / 2 ? height - 251 : 12) : y - 145;
    return {
      left: Math.max(12, Math.min(width - 280, left)),
      top: Math.max(12, Math.min(height - 249, top)),
    };
  }
  return (
    <div ref={area} className="campus"
      onPointerDown={(e) => {
        if (view.zoom === 1 || !e.isPrimary || !(e.target as Element).closest(".map, .target")) return;
        drag.current = [e.clientX - view.x, e.clientY - view.y];
      }}
      onPointerMove={(e) => {
        if (!drag.current || !e.isPrimary || !e.buttons) return;
        const x = e.clientX - drag.current[0];
        const y = e.clientY - drag.current[1];
        // Capture only after moving, so a tap on a zoomed lab still selects it.
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
          if (Math.hypot(x - view.x, y - view.y) < 5) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dismiss();
        }
        setView({
          zoom: view.zoom,
          x: clamp(x, (view.zoom - 1) * width / 2),
          y: clamp(y, (view.zoom - 1) * height / 2),
        });
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}>
      {width > 0 && height > 0 && <>
        <div className="map" style={{
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
          cursor: view.zoom > 1 ? "grab" : "default",
        }} onPointerDown={dismiss}>
          <CampusStage camera={camera} paused={paused} impactStartedAt={impactStartedAt} />
        </div>
        <div className="vignette" />
        {[...camera.positions, [0, 0] as Point].map((point, index) => {
          const lab = labs[index];
          const [x, y] = project(point);
          const size = targetSize(scale, lab);
          const color = lab ? performanceOf(lab.score).color : teal;
          return (
            <button key={index} className={`target${active === index ? " highlighted" : ""}`}
              style={{
                left: x, top: y - size.top, width: size.width, height: size.height, "--light": color,
              } as CSSProperties}
              aria-label={lab ? `${subnet(lab)} · ${lab.name}` : "TAO Hub"}
              aria-pressed={pinned === index}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(index); }}
              onPointerLeave={() => setHover(null)}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible")) {
                  setView(home);
                  setHover(index);
                }
              }}
              onBlur={() => setHover(null)}
              onClick={() => { setHover(null); pin(pinned === index ? null : index); }}>
              <span className="outline" style={{ height: size.depth * 2 }} />
              {lab && <span className="identifier"><i />{subnet(lab)}<span>{lab.name}</span></span>}
            </button>
          );
        })}
        {active !== null && <Inspector index={active} style={inspectorPosition(active)} live={feed.data}
          close={pinned !== null ? dismiss : undefined} />}
      </>}

      <section className="map-title">
        <div className="eyebrow">Bittensor <span>/</span> TAO</div>
        <h1>Research Campus</h1>
        <p>{labs.length} subnets <span>·</span> {feed.data?.block ? `block ${formatCount(feed.data.block)}` : "64 validators"}</p>
      </section>
      <aside className="map-rail" aria-label="Bittensor live status and donation">
        <FeedStatus
          mode={feed.mode}
          source={feed.data?.sourceLabel ?? "tao.com public Data API"}
          error={feed.error}
          detail={feed.data?.block ? `Mapped ${labs.length} campus subnets from live emissions` : "Waiting for subnet emissions"}
        />
        <DonationField support={SUPPORT_CONFIG.bittensor} compact />
      </aside>
      <div className="legend">
        <div className="eyebrow">Subnet performance</div>
        <div className="levels">
          {[95, 75, 50].map(score => {
            const tier = performanceOf(score);
            return <span key={tier.tier}><i style={{ background: tier.color }} />{tier.tier}</span>;
          })}
        </div>
      </div>
      <div className="controls">
        <button aria-label={paused ? "Play simulation" : "Pause simulation"}
          title={paused ? "Play simulation" : "Pause simulation"} onClick={() => setPaused(!paused)}>
          <Icon path={paused ? "M7 4L19 12L7 20Z" : "M8 5V19M16 5V19"} />
        </button>
        <div>
          <button aria-label="Zoom out" title="Zoom out" disabled={view.zoom <= 1}
            onClick={() => zoomTo(view.zoom - 0.25)}><Icon path="M5 12H19" /></button>
          <button aria-label="Reset view" title="Reset view" onClick={() => zoomTo(1)}>
            <Icon path="M9 4H4V9M15 4H20V9M20 15V20H15M4 15V20H9M10 12H14M12 10V14" />
          </button>
          <button aria-label="Zoom in" title="Zoom in" disabled={view.zoom >= 2}
            onClick={() => zoomTo(view.zoom + 0.25)}><Icon path="M5 12H19M12 5V19" /></button>
        </div>
      </div>
    </div>
  );
}
