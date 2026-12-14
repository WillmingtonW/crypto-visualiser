import { useEffect, useMemo, useRef } from "react";
import { createRng, obeliskPath, zigguratPath } from "./geometry";

/**
 * SVG scene for the Cardano tab: a vast serpent-ring portal on the horizon, ziggurats and obelisks,
 * floating shards and a faint circuit grid. Teal neon is the hero light; Cardano blue appears only as
 * tiny seal lights.
 */
const W = 1600;
const H = 414;
const PORTAL = { cx: 800, cy: 438, r: 330 };

const SHARDS: ReadonlyArray<{ x: number; y: number; s: number; delay: number; neon: boolean }> = [
  { x: 330, y: 215, s: 1, delay: 0, neon: true },
  { x: 560, y: 150, s: 0.6, delay: -3, neon: false },
  { x: 1090, y: 135, s: 0.75, delay: -5, neon: true },
  { x: 1300, y: 240, s: 1.1, delay: -2, neon: false },
  { x: 215, y: 120, s: 0.5, delay: -6, neon: false },
  { x: 1450, y: 150, s: 0.55, delay: -4, neon: true },
];

const TRACES = [
  "M120 900V760L220 690H470L540 620V520",
  "M360 900V800L430 740H640L690 690V560",
  "M1480 900V770L1380 700H1130L1060 640V520",
  "M1240 900V810L1170 750H980L920 700V570",
  "M780 900V700M820 900V700",
];

const TRACE_NODES: ReadonlyArray<readonly [number, number]> = [
  [540, 520],
  [690, 560],
  [1060, 520],
  [920, 570],
  [470, 690],
  [1130, 700],
];

function SerpentRing() {
  const { cx, cy, r } = PORTAL;
  return (
    <g className="bd-portal">
      <circle cx={cx} cy={cy} r={r} className="bd-ring-halo" fill="none" strokeWidth="46" />
      <circle cx={cx} cy={cy} r={r} className="bd-ring-faint" fill="none" strokeWidth="1.4" />
      <g className="bd-spin bd-spin-slow" style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <circle cx={cx} cy={cy} r={r + 52} className="bd-ring-ticks" fill="none" strokeWidth="9" strokeDasharray="2 25" />
        <circle cx={cx} cy={cy} r={r + 36} className="bd-ring-line" fill="none" strokeWidth="1" strokeDasharray="30 10 4 10" />
      </g>
      <g className="bd-spin bd-spin-rev" style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <circle cx={cx} cy={cy} r={r - 40} className="bd-ring-line" fill="none" strokeWidth="1" strokeDasharray="3 13" />
      </g>
    </g>
  );
}

/**
 * One long serpent travels a closed loop: the visible portal arc (1000 units, the first `ARC.visible`
 * of the loop) plus a hidden stretch behind the towers. Its body fills the loop except for a small
 * constant gap, so the head always trails just behind the tail it is about to bite.
 *
 * Everything is derived from a single value, the head's position on the loop. A Web Animation on the
 * group is the clock (so it can be paused/seeked like any CSS animation); each frame the body ribbon,
 * glow, core line and head transform are all recomputed from that one position, so they cannot drift
 * apart. The geometry is plain circle maths in SVG user units, with no `pathLength`, dash or
 * `offset-path` units involved.
 */
const ARC = {
  start: 156,
  end: 384,
  visible: 1000,
  loop: 1300,
  gap: 120,
  /** Fraction of the body over which the tail tapers up to full width. */
  taper: 0.55,
  maxWidth: 21,
  tailWidth: 3,
  cycleSeconds: 72,
  /** Fraction of the cycle at the phase the page starts on. */
  phase: 0.3,
  /** Head position used when motion is reduced (head just behind the tail, both on the arc). */
  parked: 330,
  step: 10,
};

interface SerpentPose {
  glow: string;
  body: string;
  core: string;
  head: string;
  headVisible: boolean;
}

function widthAt(d: number, bodyLen: number): number {
  const t = Math.min(1, d / bodyLen / ARC.taper);
  const eased = t * t * (3 - 2 * t);
  return ARC.tailWidth + (ARC.maxWidth - ARC.tailWidth) * Math.pow(eased, 1.25);
}

function serpentPose(headPos: number): SerpentPose {
  const { cx, cy, r } = PORTAL;
  const { start, end, visible, loop, gap, step } = ARC;
  const bodyLen = loop - gap;
  const tail = headPos - bodyLen;
  const angle = (s: number) => ((start + (s / visible) * (end - start)) * Math.PI) / 180;
  const at = (s: number, off: number) => {
    const a = angle(s);
    const rr = r + off;
    return `${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`;
  };

  const spans: { lo: number; hi: number; from: number }[] = [];
  for (const k of [-1, 0, 1]) {
    const lo = Math.max(0, tail + k * loop);
    const hi = Math.min(visible, headPos + k * loop);
    if (hi > lo) spans.push({ lo, hi, from: tail + k * loop });
  }

  const ribbon = (scale: number, extra: number) =>
    spans
      .map(({ lo, hi, from }) => {
        const n = Math.max(2, Math.ceil((hi - lo) / step));
        const samples = Array.from({ length: n + 1 }, (_, i) => {
          const s = lo + ((hi - lo) * i) / n;
          return { s, half: (widthAt(s - from, bodyLen) * scale + extra) / 2 };
        });
        const left = samples.map(({ s, half }) => at(s, -half));
        const right = samples.map(({ s, half }) => at(s, half)).reverse();
        return `M${left.join("L")}L${right.join("L")}Z`;
      })
      .join("");

  const core = spans
    .map(({ lo, hi, from }) => {
      const a = Math.max(lo, from + 70);
      if (hi - a < 2) return "";
      const n = Math.max(2, Math.ceil((hi - a) / (step * 2)));
      return `M${Array.from({ length: n + 1 }, (_, i) => at(a + ((hi - a) * i) / n, 0)).join("L")}`;
    })
    .join("");

  const wrapped = ((headPos % loop) + loop) % loop;
  const headVisible = wrapped <= visible;
  const ha = angle(Math.min(wrapped, visible));
  const head = `translate(${(cx + r * Math.cos(ha)).toFixed(1)} ${(cy + r * Math.sin(ha)).toFixed(1)}) rotate(${((ha * 180) / Math.PI + 90).toFixed(2)})`;
  return { glow: ribbon(2.2, 4), body: ribbon(1, 0), core, head, headVisible };
}

function ArcSerpent() {
  const groupRef = useRef<SVGGElement>(null);
  const glowRef = useRef<SVGPathElement>(null);
  const bodyRef = useRef<SVGPathElement>(null);
  const coreRef = useRef<SVGPathElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const parkedPose = useMemo(() => serpentPose(ARC.parked), []);

  useEffect(() => {
    const group = groupRef.current;
    if (!group || typeof group.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const ms = ARC.cycleSeconds * 1000;
    const clock = group.animate([{ opacity: 1 }, { opacity: 1 }], {
      duration: ms,
      iterations: Infinity,
      delay: -ARC.phase * ms,
    });
    let frame = 0;
    let last = -1;
    const draw = () => {
      const progress = clock.effect?.getComputedTiming().progress ?? 0;
      const pos = Number(progress) * ARC.loop;
      if (pos !== last) {
        last = pos;
        const pose = serpentPose(pos);
        glowRef.current?.setAttribute("d", pose.glow);
        bodyRef.current?.setAttribute("d", pose.body);
        coreRef.current?.setAttribute("d", pose.core);
        headRef.current?.setAttribute("transform", pose.head);
        headRef.current?.setAttribute("opacity", pose.headVisible ? "1" : "0");
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      clock.cancel();
    };
  }, []);

  return (
    <g ref={groupRef} className="bd-arc-serpent">
      <path ref={glowRef} d={parkedPose.glow} className="bd-arc-glow" />
      <path ref={bodyRef} d={parkedPose.body} className="bd-arc-body" />
      <path ref={coreRef} d={parkedPose.core} className="bd-arc-core" />
      <g ref={headRef} className="bd-arc-head" transform={parkedPose.head} opacity={parkedPose.headVisible ? 1 : 0}>
        <g transform="translate(-4 0) scale(1.4)">
          <path d="M-4 -9L0 -15L4.5 -10.5M6 -11L10 -16L14 -11.5" className="bd-arc-skull" fill="none" strokeWidth="1.1" />
          <path d="M-6 -8.5C2 -12 14 -12.5 24 -7C30 -4.5 34 -2.5 35 -0.6L18 1.2L-6 3Z" className="bd-arc-skull" />
          <g transform="rotate(17 2 3)">
            <path d="M-6 3L18 2.4C26 2.4 31 3 33 4.6C30 7.4 24 8.8 16 9.8C8 10.8 0 9.6 -6 8Z" className="bd-arc-skull" />
            <path d="M25 3L26.6 -2.6L28.4 3.2Z" className="bd-neon-fill" />
          </g>
          <path d="M24.5 -0.6L26.4 5.4L28.2 -0.8Z" className="bd-neon-fill" />
          <path d="M14 -6Q19 -8.6 25 -6.2" className="bd-arc-skull" fill="none" strokeWidth="1" />
          <path d="M30 5.5L38.5 10M38.5 10L43 8.4M38.5 10L42 13.4" className="bd-copper-line" fill="none" strokeWidth="1" strokeLinecap="round" />
          <circle cx="31.4" cy="-1.6" r="0.9" className="bd-neon-fill" />
          <circle cx="19" cy="-3.6" r="2.8" className="bd-neon-fill" />
          <circle cx="19.4" cy="-3.6" r="1.1" className="bd-ada-fill" />
        </g>
      </g>
    </g>
  );
}

export function OuroborosScene() {
  const shapes = useMemo(() => {
    const rand = createRng(5);
    const stars = Array.from({ length: 80 }, () => ({
      x: Math.round(rand() * W),
      y: Math.round(rand() * 340),
      r: rand() < 0.12 ? 1.7 : 1,
      group: rand() < 0.5 ? 0 : 1,
    }));
    const slits: string[] = [];
    const slitRand = createRng(18);
    for (const [cx, base, w, h, steps] of [
      [330, H, 270, 150, 6],
      [1270, H, 310, 172, 6],
    ] as const) {
      for (let i = 0; i < steps; i++) {
        const stepH = h / steps;
        const y = base - i * stepH - stepH * 0.55;
        const half = (w * (1 - (0.34 * i) / steps)) / 2;
        for (let k = 0; k < 3; k++) {
          const x = cx - half + 14 + slitRand() * (half * 2 - 28);
          slits.push(`M${Math.round(x)} ${Math.round(y)}h${6 + Math.round(slitRand() * 8)}v1.6h-12z`);
        }
      }
    }
    return {
      stars,
      farZig: zigguratPath(160, H, 210, 96, 5) + zigguratPath(1430, H, 250, 118, 5) + zigguratPath(640, H, 130, 54, 4),
      farObelisk: obeliskPath(60, H, 18, 150) + obeliskPath(470, H, 14, 108) + obeliskPath(1130, H, 14, 120) + obeliskPath(1540, H, 18, 160),
      midZig: zigguratPath(330, H, 270, 150, 6) + zigguratPath(1270, H, 310, 172, 6),
      midObelisk: obeliskPath(120, H, 28, 230) + obeliskPath(560, H, 22, 170) + obeliskPath(1030, H, 22, 180) + obeliskPath(1500, H, 30, 250),
      slits: slits.join(""),
    };
  }, []);

  const grid = useMemo(() => {
    const radial: string[] = [];
    for (let x = -2400; x <= 4000; x += 200) radial.push(`M800 ${H}L${x} 900`);
    const horizontal = Array.from({ length: 11 }, (_, i) => {
      const t = Math.pow((i + 1) / 11, 2);
      return { y: H + (900 - H) * t, opacity: 0.25 + 0.75 * t };
    });
    return { radial: radial.join(""), horizontal };
  }, []);

  return (
    <svg className="bd-svg" viewBox={`0 0 ${W} 900`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bd-oc-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="bd-stop-clear" />
          <stop offset="1" className="bd-stop-haze" />
        </linearGradient>
        <linearGradient id="bd-oc-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="bd-stop-ground-top" />
          <stop offset="1" className="bd-stop-ground-bottom" />
        </linearGradient>
        <radialGradient id="bd-oc-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" className="bd-stop-glow" />
          <stop offset="1" className="bd-stop-glow-clear" />
        </radialGradient>
      </defs>

      <g className="bd-stars">
        {[0, 1].map((group) => (
          <g key={group} className={`bd-twinkle bd-twinkle-${group}`}>
            {shapes.stars
              .filter((s) => s.group === group)
              .map((s, i) => (
                <circle key={i} cx={s.x} cy={s.y} r={s.r} />
              ))}
          </g>
        ))}
      </g>

      <ellipse cx={800} cy={H - 20} rx={860} ry={260} fill="url(#bd-oc-glow)" />

      <g className="bd-clouds">
        <g className="bd-cloud-drift bd-cloud-a">
          <rect x="120" y="130" width="340" height="8" rx="4" />
          <rect x="190" y="148" width="220" height="6" rx="3" />
        </g>
        <g className="bd-cloud-drift bd-cloud-b">
          <rect x="1020" y="190" width="380" height="9" rx="4.5" />
          <rect x="1100" y="208" width="230" height="6" rx="3" />
        </g>
      </g>

      <SerpentRing />
      <ArcSerpent />

      <g>
        <path d={shapes.farZig} className="bd-fill-far" />
        <path d={shapes.farObelisk} className="bd-fill-far" />
      </g>
      <rect x="0" y={H - 140} width={W} height="140" fill="url(#bd-oc-haze)" />

      <g className="bd-shards">
        {SHARDS.map((shard, i) => (
          <g key={i} transform={`translate(${shard.x} ${shard.y}) scale(${shard.s})`}>
            <g className="bd-float" style={{ animationDelay: `${shard.delay}s`, animationDuration: `${9 + (i % 3) * 3}s` }}>
              <path d="M0 -26L13 -4L5 28L-9 6Z" className="bd-fill-mid" />
              <path d="M0 -26L13 -4L5 28" className={shard.neon ? "bd-ring-line" : "bd-ring-faint"} fill="none" strokeWidth="1.4" />
            </g>
          </g>
        ))}
      </g>

      <g>
        <path d={shapes.midZig} className="bd-fill-mid" />
        <path d={shapes.midObelisk} className="bd-fill-mid" />
        <path d={shapes.slits} className="bd-neon-fill bd-slits" />
        {[120, 560, 1030, 1500].map((x, i) => (
          <circle key={x} cx={x} cy={H - [230, 170, 180, 250][i] - 6} r="2.4" className="bd-neon-fill bd-beacon" style={{ animationDelay: `${-i * 1.1}s` }} />
        ))}
        <circle cx={330} cy={H - 156} r="2.2" className="bd-ada-fill" />
        <circle cx={1270} cy={H - 178} r="2.2" className="bd-ada-fill" />
      </g>
      <rect x="0" y={H - 60} width={W} height="60" fill="url(#bd-oc-haze)" opacity="0.8" />

      <rect x="0" y={H} width={W} height={900 - H} fill="url(#bd-oc-ground)" />
      <g className="bd-grid" fill="none">
        <path d={grid.radial} strokeWidth="1" />
        {grid.horizontal.map((line, i) => (
          <path key={i} d={`M0 ${line.y.toFixed(1)}H${W}`} strokeWidth="1" opacity={line.opacity} />
        ))}
      </g>
      <g className="bd-traces" fill="none">
        {TRACES.map((d, i) => (
          <path key={i} d={d} strokeWidth="1.4" />
        ))}
        {TRACE_NODES.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3" className="bd-neon-fill" />
        ))}
      </g>
    </svg>
  );
}

/** Corner monoliths carved with serpent-loop glyphs; the only foreground weight on this tab. */
export function OuroborosForeground() {
  return (
    <>
      <svg className="bd-fore bd-fore-left bd-mono" viewBox="0 0 180 400" aria-hidden="true" focusable="false">
        <path d="M96 400L108 112L146 96L168 120L176 400Z" className="bd-fill-near" />
        <path d="M14 400L24 78L64 54L110 82L124 400Z" className="bd-fill-fore" />
        <path d="M24 78L64 54L110 82" className="bd-ring-line" fill="none" strokeWidth="1.2" />
        <g className="bd-glyph" fill="none" strokeLinecap="round">
          <circle cx="68" cy="140" r="21" strokeWidth="6" className="bd-glyph-glow" />
          <path d="M68 119A21 21 0 1 1 52 130" strokeWidth="2.2" />
          <path d="M52 130L44 124L50 138" strokeWidth="1.6" />
          <path d="M50 214H86M50 232H78M50 250H90M50 268H72" strokeWidth="1.8" />
          <path d="M60 296L68 284L76 296L68 308Z" strokeWidth="1.6" />
        </g>
        <path d="M70 60V400" className="bd-ring-faint" strokeWidth="1" />
        <circle cx="52" cy="372" r="3" className="bd-ada-fill" />
      </svg>

      <svg className="bd-fore bd-fore-right bd-mono" viewBox="0 0 180 340" aria-hidden="true" focusable="false">
        <path d="M0 340L10 130L40 108L78 134L92 340Z" className="bd-fill-near" />
        <path d="M56 340L66 52L108 28L156 58L168 340Z" className="bd-fill-fore" />
        <path d="M66 52L108 28L156 58" className="bd-ring-line" fill="none" strokeWidth="1.2" />
        <g className="bd-glyph" fill="none" strokeLinecap="round">
          <path d="M112 84L134 122H90Z" strokeWidth="2.2" />
          <circle cx="112" cy="110" r="4" strokeWidth="1.6" />
          <path d="M82 164H140M82 182H128M82 200H142" strokeWidth="1.8" />
          <circle cx="112" cy="250" r="18" strokeWidth="2" />
          <path d="M112 232V268M94 250H130" strokeWidth="1.4" />
        </g>
        <circle cx="132" cy="318" r="2.6" className="bd-green-fill" />
      </svg>
    </>
  );
}
