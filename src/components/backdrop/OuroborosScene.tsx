import { useMemo } from "react";
import type { CSSProperties } from "react";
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

const SERPENT = {
  x0: -240,
  x1: 1840,
  baseY: 262,
  amplitude: 36,
  halfWave: 215,
  /** Fraction of the looping track the body occupies; the rest is the gap between tail and next head. */
  bodyShare: 0.76,
  layers: 12,
  cycleSeconds: 52,
  /** Where the head sits on the track at t=0 (0-1). */
  headStart: 0.42,
};

function serpentTrack(): string {
  const { x0, x1, baseY, amplitude, halfWave } = SERPENT;
  let d = `M${x0} ${baseY}`;
  let x = x0;
  let dir = -1;
  let y = baseY;
  while (x < x1) {
    const nx = Math.min(x + halfWave, x1);
    const ny = baseY + dir * amplitude;
    const k = (nx - x) * 0.38;
    d += `C${(x + k).toFixed(1)} ${y.toFixed(1)} ${(nx - k).toFixed(1)} ${ny.toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`;
    x = nx;
    y = ny;
    dir *= -1;
  }
  return d;
}

/**
 * One long segmented serpent travelling left to right on a looping track. The track is longer than the
 * stage, so the head leaves on the right, the tail follows it off, and after a short gap the head returns
 * from the left: the body is a set of tapered stroke-dash layers sharing one wrapping dash pattern, so the
 * seam is always off-screen and nothing pops. Only stroke-dashoffset and offset-distance animate.
 */
function Serpent() {
  const track = useMemo(serpentTrack, []);
  const { layers, bodyShare, cycleSeconds, headStart } = SERPENT;
  const body = bodyShare * 1000;
  const seg = body / layers;
  const tailStart = headStart * 1000 - body;
  const parts = Array.from({ length: layers }, (_, j) => {
    const t = (j + 0.5) / layers;
    const start = ((tailStart + j * seg) % 1000 + 1000) % 1000;
    return { start, width: 2.2 + 15.5 * Math.pow(t, 1.25), delay: -(start / 1000) * cycleSeconds };
  });
  const headPos = headStart * 1000;
  const headDelay = -(headPos / 1000) * cycleSeconds;
  const dash = (len: number) => `${len.toFixed(1)} ${(1000 - len).toFixed(1)}`;

  return (
    <svg className="bd-svg bd-serpent-svg" viewBox={`0 0 ${W} 900`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g className="bd-serpent" style={{ "--bd-serpent-d": `${cycleSeconds}s` } as CSSProperties}>
        <g className="bd-serpent-glow" opacity="0.16">
          {parts.map((p, j) => (
            <path key={j} d={track} pathLength={1000} className="bd-serpent-run" strokeWidth={p.width * 2.6} strokeDasharray={dash(seg + 3)} strokeDashoffset={-p.start} style={{ animationDelay: `${p.delay}s` }} />
          ))}
        </g>
        <g className="bd-serpent-bodyset">
          {parts.map((p, j) => (
            <path key={j} d={track} pathLength={1000} className="bd-serpent-run bd-serpent-body" strokeWidth={p.width} strokeDasharray={dash(seg + 3)} strokeDashoffset={-p.start} style={{ animationDelay: `${p.delay}s` }} />
          ))}
        </g>
        <path
          d={track}
          pathLength={1000}
          className="bd-serpent-run bd-serpent-core"
          strokeWidth="1.3"
          strokeDasharray={dash(body - seg)}
          strokeDashoffset={-((tailStart + seg * 1.5 + 1000) % 1000)}
          style={{ animationDelay: `${-(((tailStart + seg * 1.5 + 1000) % 1000) / 1000) * cycleSeconds}s` }}
        />
        <g
          className="bd-serpent-head"
          style={{ offsetPath: `path("${track}")`, offsetDistance: `${headStart * 100}%`, animationDelay: `${headDelay}s` }}
        >
          <path d="M-6 -9.5Q12 -14 32 -6L45 0L32 6Q12 14 -6 9.5Z" className="bd-serpent-skull" />
          <path d="M-2 -9L-14 -17L-5 -6M-2 9L-14 17L-5 6" className="bd-serpent-skull" strokeWidth="1.2" />
          <path d="M45 0L57 -3M45 0L57 3" className="bd-copper-line" fill="none" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="24" cy="-3.6" r="2.7" className="bd-neon-fill" />
          <circle cx="24" cy="-3.6" r="1.2" className="bd-ada-fill" />
        </g>
      </g>
    </svg>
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
    <>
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
    <Serpent />
    </>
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
