import { useMemo } from "react";
import { createRng, skylinePath, windowDots } from "./geometry";

/** SVG scene for the Bitcoin tab: a hazy New York skyline with the Brooklyn Bridge across the river. */
const W = 1600;
const H = 414;
/** The river line is lifted to 30% of the stage and the skyline scaled to fit, leaving room for the street district below. */
const HORIZON_Y = 270;
const SCENE_SCALE = 0.76;
const BRIDGE_TOWERS = [520, 1080] as const;
const TOWER_TOP = 238;
const DECK_Y = 396;

function archD(x: number, w: number, yBase: number, yTop: number): string {
  const shoulder = yTop + w * 0.9;
  const q = yTop + w * 0.25;
  return `M${x} ${yBase}V${shoulder}Q${x} ${q} ${x + w / 2} ${yTop}Q${x + w} ${q} ${x + w} ${shoulder}V${yBase}Z`;
}

function towerD(cx: number): string {
  const body = `M${cx - 42} 432V262L${cx - 36} 250H${cx + 36}L${cx + 42} 262V432Z`;
  const cap = `M${cx - 30} 250V${TOWER_TOP}H${cx + 30}V250Z`;
  const lowerArches = archD(cx - 31, 22, 432, 330) + archD(cx + 9, 22, 432, 330);
  const upperArches = archD(cx - 25, 14, 322, 272) + archD(cx + 11, 14, 322, 272);
  return body + cap + lowerArches + upperArches;
}

function Bridge() {
  const [a, b] = BRIDGE_TOWERS;
  const mid = (a + b) / 2;
  const hangers: string[] = [];
  for (let x = a + 22; x < b - 10; x += 22) {
    const t = (x - a) / (b - a);
    const cableY = TOWER_TOP + 14 + 476 * t * (1 - t);
    hangers.push(`M${x} ${cableY.toFixed(1)}V${DECK_Y}`);
  }
  const stays: string[] = [];
  for (let k = 1; k <= 14; k++) {
    const dx = k * 28;
    stays.push(`M${a} ${TOWER_TOP + 14}L${a - dx} ${DECK_Y}`);
    stays.push(`M${b} ${TOWER_TOP + 14}L${b + dx} ${DECK_Y}`);
    if (a + dx < mid + 30) {
      stays.push(`M${a} ${TOWER_TOP + 14}L${a + dx} ${DECK_Y}`);
      stays.push(`M${b} ${TOWER_TOP + 14}L${b - dx} ${DECK_Y}`);
    }
  }
  return (
    <g className="bd-bridge">
      <g className="bd-cable-lines" fill="none">
        <path d={`M${a} ${TOWER_TOP + 14}Q${mid} ${TOWER_TOP + 14 + 238} ${b} ${TOWER_TOP + 14}`} strokeWidth="2" />
        <path d={`M${a} ${TOWER_TOP + 14}Q${a - 230} ${TOWER_TOP + 80} ${-300} 388`} strokeWidth="2" />
        <path d={`M${b} ${TOWER_TOP + 14}Q${b + 230} ${TOWER_TOP + 80} ${W + 300} 388`} strokeWidth="2" />
        <path d={hangers.join("")} strokeWidth="0.8" />
        <path d={stays.join("")} strokeWidth="0.7" opacity="0.8" />
      </g>
      <rect x={-400} y={DECK_Y} width={W + 800} height="6" className="bd-fill-mid" />
      <rect x={-400} y={DECK_Y + 6} width={W + 800} height="2" className="bd-fill-mid" opacity="0.5" />
      {BRIDGE_TOWERS.map((cx) => (
        <path key={cx} d={towerD(cx)} fillRule="evenodd" className="bd-fill-mid" />
      ))}
      <g className="bd-lit-fill">
        {Array.from({ length: 36 }, (_, i) => (
          <rect key={i} x={20 + i * 44} y={DECK_Y - 2} width="2" height="2" />
        ))}
        {BRIDGE_TOWERS.map((cx) => (
          <rect key={cx} x={cx - 1.5} y={TOWER_TOP - 6} width="3" height="3" />
        ))}
      </g>
    </g>
  );
}


interface CraneProps {
  x: number;
  baseY: number;
  height: number;
  jib: number;
  /** Seconds for one full swing cycle; negative delay staggers cranes. */
  swing: number;
  delay: number;
  fill?: string;
  stroke?: string;
}

/** Tower-crane silhouette: static lattice mast, plus a jib that swings and a trolley and hook that travel. */
function Crane({ x, baseY, height, jib, swing, delay, fill = "bd-fill-mid", stroke = "bd-stroke-mid" }: CraneProps) {
  const top = baseY - height;
  const back = jib * 0.32;
  const jibY = top - 8;
  const lattice: string[] = [];
  for (let y = baseY; y > top + 6; y -= 8) {
    lattice.push(`M${x - 2.2} ${y}L${x + 2.2} ${y - 8}`);
    lattice.push(`M${x + 2.2} ${y}L${x - 2.2} ${y - 8}`);
  }
  const jibLattice: string[] = [];
  for (let dx = 0; dx < jib - 4; dx += 7) {
    jibLattice.push(`M${x + dx} ${jibY + 2.6}L${x + dx + 3.5} ${jibY + 6}L${x + dx + 7} ${jibY + 2.6}`);
  }
  const trolleyStart = x + jib * 0.3;
  const travel = jib * 0.5;
  const cable = Math.max(18, height * 0.28);
  const style = { transformOrigin: `${x}px ${top}px`, animationDuration: `${swing}s`, animationDelay: `${delay}s` };
  return (
    <g>
      <rect x={x - 2.6} y={top} width="1.2" height={height} className={fill} />
      <rect x={x + 1.4} y={top} width="1.2" height={height} className={fill} />
      <path d={lattice.join("")} className={stroke} fill="none" strokeWidth="0.7" />
      <rect x={x - 3.4} y={top - 3} width="6.8" height="5" className={fill} />
      <rect x={x - 1} y={top - 22} width="2" height="19" className={fill} />
      <g className="bd-swing" style={style}>
        <rect x={x - back} y={jibY} width={back + jib} height="2.6" className={fill} />
        <path d={jibLattice.join("")} className={stroke} fill="none" strokeWidth="0.6" />
        <rect x={x - back} y={jibY + 2} width="9" height="7" className={fill} />
        <path
          d={`M${x} ${top - 22}L${x + jib * 0.6} ${jibY}M${x} ${top - 22}L${x + jib} ${jibY}M${x} ${top - 22}L${x - back} ${jibY}`}
          className={stroke}
          fill="none"
          strokeWidth="0.5"
        />
        <g className="bd-trolley" style={{ ["--travel" as string]: `${travel}px`, animationDuration: `${swing * 0.7}s`, animationDelay: `${delay * 0.6}s` }}>
          <rect x={trolleyStart - 2.5} y={jibY + 2.6} width="5" height="3" className={fill} />
          <g className="bd-hook" style={{ animationDuration: `${swing * 0.45}s`, animationDelay: `${delay * 0.3}s` }}>
            <rect x={trolleyStart - 0.4} y={jibY + 5} width="0.8" height={cable} className={fill} />
            <path d={`M${trolleyStart - 2} ${jibY + 5 + cable}h4v4h-4z`} className={fill} />
          </g>
        </g>
        <circle cx={x + jib} cy={jibY - 1.5} r="1.3" className="bd-lamp-fill bd-blink" />
      </g>
      <circle cx={x} cy={top - 23} r="1.4" className="bd-lamp-fill bd-blink" />
    </g>
  );
}

interface SiteProps {
  x: number;
  width: number;
  built: number;
  frame: number;
  craneJib: number;
  swing: number;
  delay: number;
}

/** A tower partly built: solid lower floors, then an open concrete frame with a crane climbing from it. */
function ConstructionSite({ x, width, built, frame, craneJib, swing, delay }: SiteProps) {
  const topSolid = H - built;
  const topFrame = topSolid - frame;
  const columns = [0, 1, 2, 3].map((i) => x + (i * (width - 1.6)) / 3);
  const floors: number[] = [];
  for (let y = topSolid - 9; y >= topFrame; y -= 9) floors.push(y);
  return (
    <g>
      <rect x={x} y={topSolid} width={width} height={built} className="bd-fill-mid" />
      {columns.map((cx) => (
        <rect key={cx} x={cx} y={topFrame} width="1.6" height={frame} className="bd-fill-mid" />
      ))}
      {floors.map((y) => (
        <rect key={y} x={x} y={y} width={width} height="1.8" className="bd-fill-mid" />
      ))}
      <rect x={x} y={topSolid - 27} width={width * 0.34} height="27" className="bd-fill-mid" opacity="0.55" />
      <g className="bd-lit-fill">
        <rect x={x + width * 0.5} y={topSolid - 16} width="3" height="2" />
        <rect x={x + width * 0.16} y={topSolid - 34} width="3" height="2" />
        <rect x={x + width * 0.76} y={topFrame + 12} width="3" height="2" />
      </g>
      <Crane x={x + width * 0.72} baseY={topSolid} height={frame + 46} jib={craneJib} swing={swing} delay={delay} />
    </g>
  );
}

interface TreeProps {
  x: number;
  y: number;
  scale: number;
  delay: number;
  fill: string;
  /** Round-crowned or tall and narrow. */
  kind?: "round" | "tall";
}

/** Flat-vector tree. The outer group positions it; the inner groups sway about the trunk base. */
function Tree({ x, y, scale, delay, fill, kind = "round" }: TreeProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className="bd-sway" style={{ animationDelay: `${delay}s`, animationDuration: `${7 + (Math.abs(delay) % 3)}s` }}>
        <rect x="-1.6" y="-26" width="3.2" height="26" className={fill} />
        <g className="bd-sway-crown" style={{ animationDelay: `${delay * 0.7}s` }}>
          {kind === "round" ? (
            <>
              <circle cx="0" cy="-38" r="14" className={fill} />
              <circle cx="-12" cy="-29" r="10" className={fill} />
              <circle cx="12" cy="-30" r="11" className={fill} />
              <circle cx="3" cy="-50" r="10" className={fill} />
            </>
          ) : (
            <>
              <ellipse cx="0" cy="-42" rx="9" ry="22" className={fill} />
              <ellipse cx="-4" cy="-34" rx="7" ry="14" className={fill} />
            </>
          )}
        </g>
      </g>
    </g>
  );
}

const SITES: SiteProps[] = [
  { x: 70, width: 40, built: 150, frame: 62, craneJib: 70, swing: 96, delay: -20 },
  { x: 215, width: 44, built: 182, frame: 66, craneJib: 78, swing: 118, delay: -64 },
  { x: 394, width: 36, built: 128, frame: 48, craneJib: 60, swing: 104, delay: -41 },
  { x: 1176, width: 40, built: 92, frame: 48, craneJib: 62, swing: 112, delay: -77 },
  { x: 1384, width: 44, built: 74, frame: 44, craneJib: 66, swing: 126, delay: -9 },
];

const MID_TREES: ReadonlyArray<Omit<TreeProps, "fill">> = [
  { x: 262, y: H + 3, scale: 0.9, delay: 0, kind: "round" },
  { x: 318, y: H + 3, scale: 1.15, delay: -2.2, kind: "tall" },
  { x: 392, y: H + 3, scale: 0.8, delay: -4.1, kind: "round" },
  { x: 1272, y: H + 3, scale: 1, delay: -1.3, kind: "round" },
  { x: 1346, y: H + 3, scale: 1.2, delay: -3.4, kind: "tall" },
  { x: 1452, y: H + 3, scale: 0.85, delay: -5.2, kind: "round" },
];

function Ship() {
  return (
    <g className="bd-ship">
      <path d="M0 8H46L40 15H8Z" className="bd-fill-near" />
      <rect x="12" y="1" width="14" height="7" className="bd-fill-near" />
      <rect x="29" y="4" width="5" height="4" className="bd-fill-near" />
      <rect x="16" y="-4" width="2.5" height="5" className="bd-fill-near" />
      <rect x="14" y="3" width="2" height="2" className="bd-lit-fill" />
      <rect x="38" y="5" width="2" height="2" className="bd-lamp-fill" />
    </g>
  );
}

export function NewYorkScene() {
  const shapes = useMemo(() => {
    const far = skylinePath({
      seed: 11, x0: -170, x1: W + 170, baseY: H, minH: 30, maxH: 110, minW: 20, maxW: 46, tiers: 2, spireChance: 0.1,
      heightBias: (x) => (x < 480 ? 1.55 : x > 1100 ? 0.75 : 0.5),
    });
    const manhattan = skylinePath({
      seed: 4, x0: -170, x1: 470, baseY: H, minH: 80, maxH: 230, minW: 24, maxW: 48, tiers: 3, spireChance: 0.35, gap: 3,
      heightBias: (x) => 1 + Math.max(0, (360 - x) / 650),
    });
    const brooklyn = skylinePath({
      seed: 9, x0: 1110, x1: W + 170, baseY: H, minH: 24, maxH: 120, minW: 26, maxW: 50, tiers: 2, spireChance: 0.12, gap: 5,
      heightBias: (x) => (x > 1250 && x < 1450 ? 1.2 : 0.9),
    });
    const near = skylinePath({
      seed: 21, x0: -170, x1: 330, baseY: H + 18, minH: 8, maxH: 20, minW: 30, maxW: 64, gap: 6,
    });
    const nearRight = skylinePath({
      seed: 33, x0: 1260, x1: W + 170, baseY: H + 18, minH: 8, maxH: 18, minW: 34, maxW: 70, gap: 8,
    });
    const rand = createRng(77);
    const stars = Array.from({ length: 70 }, () => ({
      x: Math.round(rand() * W),
      y: Math.round(rand() * 330),
      r: rand() < 0.15 ? 1.6 : 1,
      group: rand() < 0.5 ? 0 : 1,
    }));
    return {
      far,
      manhattan,
      brooklyn,
      near,
      nearRight,
      stars,
      windows: windowDots(3, 150, -20, 470, 215, 405) + windowDots(5, 40, 1120, W, 360, 408),
    };
  }, []);

  return (
    <svg className="bd-svg" viewBox={`0 0 ${W} 900`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bd-ny-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="bd-stop-clear" />
          <stop offset="1" className="bd-stop-haze" />
        </linearGradient>
        <linearGradient id="bd-ny-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="bd-stop-water-top" />
          <stop offset="1" className="bd-stop-water-bottom" />
        </linearGradient>
        <radialGradient id="bd-ny-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" className="bd-stop-glow" />
          <stop offset="1" className="bd-stop-glow-clear" />
        </radialGradient>
        <clipPath id="bd-ny-clip-mid">
          <path d={shapes.manhattan} />
          <path d={shapes.brooklyn} />
        </clipPath>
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

      <g className="bd-clouds">
        <g className="bd-cloud-drift bd-cloud-a">
          <rect x="140" y="120" width="360" height="9" rx="4.5" />
          <rect x="210" y="138" width="250" height="7" rx="3.5" />
        </g>
        <g className="bd-cloud-drift bd-cloud-b">
          <rect x="980" y="170" width="420" height="10" rx="5" />
          <rect x="1060" y="190" width="260" height="7" rx="3.5" />
        </g>
      </g>


      <g transform={`translate(800 ${HORIZON_Y}) scale(${SCENE_SCALE}) translate(-800 ${-H})`}>
      <ellipse cx={800} cy={H - 10} rx={900} ry={190} fill="url(#bd-ny-glow)" />

      <path d={shapes.far} className="bd-fill-far" />
      <Crane x={812} baseY={H} height={104} jib={56} swing={130} delay={-50} fill="bd-fill-far" stroke="bd-stroke-far" />
      <Crane x={1528} baseY={H} height={150} jib={64} swing={142} delay={-96} fill="bd-fill-far" stroke="bd-stroke-far" />
      <rect x={-1200} y={H - 150} width={W + 2400} height="150" fill="url(#bd-ny-haze)" />

      <g>
        <path d={shapes.manhattan} className="bd-fill-mid" />
        <path d="M312 414V290H322V262H330V232H334V160L336 118L338 160V232H342V262H350V290H360V414Z" className="bd-fill-mid" />
        <path d="M112 414V232L136 150L142 84L148 150L172 232V414Z" className="bd-fill-mid" />
        <path d={shapes.brooklyn} className="bd-fill-mid" />
        {SITES.map((site) => (
          <ConstructionSite key={site.x} {...site} />
        ))}
        <g clipPath="url(#bd-ny-clip-mid)" className="bd-lit-fill">
          <path d={shapes.windows} />
        </g>
      </g>
      <rect x={-1200} y={H - 90} width={W + 2400} height="90" fill="url(#bd-ny-haze)" opacity="0.7" />

      <Bridge />

      <rect x={-1200} y={H} width={W + 2400} height={2000} fill="url(#bd-ny-water)" />
      <g className="bd-ripples">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={120 + i * 210 + (i % 2) * 60} y={H + 26 + i * 36} width={110 + i * 18} height="1.6" rx="0.8" />
        ))}
      </g>

      <path d={shapes.near} className="bd-fill-near" />
      <path d={shapes.nearRight} className="bd-fill-near" />
      <g>
        {MID_TREES.map((tree) => (
          <Tree key={tree.x} {...tree} fill="bd-fill-near" />
        ))}
      </g>

      <g transform={`translate(0 ${H + 22})`}>
        <Ship />
      </g>
      </g>
    </svg>
  );
}
