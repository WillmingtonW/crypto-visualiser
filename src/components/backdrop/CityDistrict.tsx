import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { pointInPolygon, projectIso, ROAD_WORLD, WORLD_BOUNDS, type IsoCamera } from "../../city/projection";
import { settlementCamera } from "../../city/settlementCamera";
import type { ScreenPoint } from "../../city/types";
import { createRng } from "./geometry";

/**
 * The New York street district the Settlement City pad sits in. It is drawn in stage pixels from the same
 * isometric camera the canvas uses, so kerbs, crossings and lawns line up with the pad at every size.
 * Everything here sits behind the canvas: the pad and towers always cover it, and nothing is drawn in front.
 */

interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const SLAB: Rect = {
  x0: WORLD_BOUNDS.minX, x1: WORLD_BOUNDS.maxX, y0: WORLD_BOUNDS.minY, y1: WORLD_BOUNDS.maxY,
};
const SIDEWALK = 0.32;
const STREET = 1.0;

const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, x1: r.x1 + m, y0: r.y0 - m, y1: r.y1 + m });
const SIDEWALK_IN = grow(SLAB, SIDEWALK);
const STREET_OUT = grow(SLAB, SIDEWALK + STREET);
const SIDEWALK_OUT = grow(SLAB, SIDEWALK * 2 + STREET);
const STREET_MID = grow(SLAB, SIDEWALK + STREET / 2);

interface Size {
  width: number;
  height: number;
}

function useStageSize(): [RefObject<HTMLDivElement | null>, Size] {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 960, height: 540 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

type World = readonly [number, number];

interface Walker {
  from: World;
  to: World;
  duration: number;
  delay: number;
  /** Walks from `to` back towards `from` when true. */
  reverse: boolean;
}

const WALKERS: Walker[] = [
  { from: [-1.3, 5.96], to: [6.1, 5.96], duration: 52, delay: -33, reverse: true },
  { from: [7.6, -0.8], to: [7.6, 4.48], duration: 47, delay: -17, reverse: false },
  { from: [7.68, -0.8], to: [7.68, 4.48], duration: 55, delay: -12, reverse: true },
  { from: [-1.4, 5.8], to: [7.2, 5.8], duration: 64, delay: -9, reverse: false },
  { from: [-1.4, 5.94], to: [7.2, 5.94], duration: 78, delay: -41, reverse: true },
  { from: [-0.94, -0.95], to: [-0.94, 4.5], duration: 58, delay: -22, reverse: false },
  { from: [-0.94, -0.95], to: [-0.94, 4.5], duration: 72, delay: -55, reverse: true },
  { from: [-0.9, -0.92], to: [6.3, -0.92], duration: 66, delay: -30, reverse: false },
  { from: [-0.9, -0.92], to: [6.3, -0.92], duration: 80, delay: -12, reverse: true },
  { from: [7.58, -1.0], to: [7.58, 5.8], duration: 62, delay: -48, reverse: true },
  { from: [7.74, -1.0], to: [7.74, 5.8], duration: 76, delay: -4, reverse: false },
];

// Front (bottom) edges of the pad hide the inner sidewalk behind the slab wall, so their street furniture
// lives on the outer sidewalk instead.
const LAMPS: World[] = [
  [-0.94, -0.3], [-0.94, 1.5], [-0.94, 4.52],
  [0.9, -0.92], [2.9, -0.92], [4.9, -0.92],
  [1.3, 5.8], [3.0, 5.8], [4.7, 5.8],
  [7.62, 1.0], [7.62, 2.7], [7.62, 4.4],
];

const HYDRANTS: World[] = [[2.6, 5.8], [6.4, 5.8], [3.9, -0.95], [-0.98, 0.7]];
const BINS: World[] = [[1.0, 5.8], [-0.96, 2.4], [4.2, -0.9], [7.62, 3.9], [4.3, 5.8]];

const CROSSWALKS: ReadonlyArray<{ axis: "x" | "y"; band: readonly [number, number]; at: number }> = [
  { axis: "x", band: [STREET_OUT.x0, SIDEWALK_IN.x0], at: 2.3 },
  { axis: "y", band: [STREET_OUT.y0, SIDEWALK_IN.y0], at: 3.0 },
  { axis: "y", band: [SIDEWALK_IN.y1, STREET_OUT.y1], at: 1.2 },
  { axis: "x", band: [SIDEWALK_IN.x1, STREET_OUT.x1], at: 1.6 },
];

function pt(cam: IsoCamera, [gx, gy]: World, gz = 0): ScreenPoint {
  return projectIso(cam, gx, gy, gz);
}

function rectPoints(cam: IsoCamera, r: Rect): ScreenPoint[] {
  return [pt(cam, [r.x0, r.y0]), pt(cam, [r.x1, r.y0]), pt(cam, [r.x1, r.y1]), pt(cam, [r.x0, r.y1])];
}

function polyD(points: ScreenPoint[]): string {
  return `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}Z`;
}

function smoothD(points: ScreenPoint[]): string {
  if (points.length < 3) return `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`;
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    d += `Q${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  return d + `L${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
}

interface TreeSpot {
  x: number;
  y: number;
  r: number;
  kind: "round" | "tall";
  delay: number;
  duration: number;
}

interface Layout {
  cam: IsoCamera;
  yq: number;
  ground: {
    sidewalkOut: string;
    streetOut: string;
    sidewalkIn: string;
    approach: string;
    laneMid: string;
    curbOut: string;
    curbIn: string;
    crosswalks: string;
    paths: string[];
    ponds: Array<{ x: number; y: number; rx: number; ry: number }>;
    benches: ScreenPoint[];
  };
  trees: TreeSpot[];
  lamps: ScreenPoint[];
  hydrants: ScreenPoint[];
  bins: ScreenPoint[];
  walkers: Array<{ x: number; y: number; dx: number; dy: number; duration: number; delay: number; flip: boolean }>;
}

function crosswalkD(cam: IsoCamera): string {
  const parts: string[] = [];
  for (const cw of CROSSWALKS) {
    const [b0, b1] = cw.band;
    const span = 0.8;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const across = b0 + 0.08 + (i * (b1 - b0 - 0.16)) / (n - 1);
      const w = 0.045;
      const quad: World[] =
        cw.axis === "x"
          ? [[across - w, cw.at - span / 2], [across + w, cw.at - span / 2], [across + w, cw.at + span / 2], [across - w, cw.at + span / 2]]
          : [[cw.at - span / 2, across - w], [cw.at + span / 2, across - w], [cw.at + span / 2, across + w], [cw.at - span / 2, across + w]];
      parts.push(polyD(quad.map((p) => pt(cam, p))));
    }
  }
  return parts.join("");
}

function buildLayout({ width, height }: Size): Layout {
  const cam = settlementCamera(width, height);
  const yq = height * 0.245;
  const slab = rectPoints(cam, grow(SLAB, 0.06));
  const sidewalkOutPts = rectPoints(cam, SIDEWALK_OUT);

  const approachPts = [
    pt(cam, [STREET_OUT.x0, ROAD_WORLD.yCenter - ROAD_WORLD.halfWidth]),
    pt(cam, [SLAB.x0 + 0.04, ROAD_WORLD.yCenter - ROAD_WORLD.halfWidth]),
    pt(cam, [SLAB.x0 + 0.04, ROAD_WORLD.yCenter + ROAD_WORLD.halfWidth]),
    pt(cam, [STREET_OUT.x0, ROAD_WORLD.yCenter + ROAD_WORLD.halfWidth]),
  ];

  const mid = rectPoints(cam, STREET_MID);
  const laneA = pt(cam, [STREET_OUT.x0, ROAD_WORLD.yCenter]);
  const laneB = pt(cam, [SLAB.x0, ROAD_WORLD.yCenter]);
  const laneMid = polyD(mid) + `M${laneA.x} ${laneA.y}L${laneB.x} ${laneB.y}`;

  const rand = createRng(2718);
  const inVisible = (p: ScreenPoint, margin: number) => p.x > -margin && p.x < width + margin && p.y > yq + 10 && p.y < height * 0.9;
  const outsideSidewalk = (gx: number, gy: number) =>
    gx < SIDEWALK_OUT.x0 - 0.35 || gx > SIDEWALK_OUT.x1 + 0.35 || gy < SIDEWALK_OUT.y0 - 0.35 || gy > SIDEWALK_OUT.y1 + 0.35;

  const trees: TreeSpot[] = [];
  const baseR = cam.tileW * 0.27;
  const place = (gx: number, gy: number, scale: number, kind: TreeSpot["kind"]) => {
    const p = pt(cam, [gx, gy]);
    if (!inVisible(p, 16)) return;
    const r = baseR * scale;
    if (p.y < yq + 3.25 * r + cam.tileH * 0.8) return;
    const crown = { x: p.x, y: p.y - r * 2.1 };
    const frontOfPad = gy > SLAB.y1 || gx > SLAB.x1;
    if (frontOfPad && [pt(cam, [gx, gy]), crown, { x: p.x - r, y: crown.y }, { x: p.x + r, y: crown.y }, { x: p.x, y: crown.y - r }].some((q) => pointInPolygon(q.x, q.y, slab))) return;
    if (trees.some((t) => Math.hypot(t.x - p.x, (t.y - p.y) * 1.6) < (t.r + r) * 1.15)) return;
    trees.push({ x: p.x, y: p.y, r, kind, delay: -rand() * 9, duration: 6 + rand() * 4 });
  };

  for (let i = 0; i < 1400 && trees.length < 80; i++) {
    const gx = -9 + rand() * 24;
    const gy = -9 + rand() * 24;
    if (!outsideSidewalk(gx, gy)) continue;
    place(gx, gy, 0.62 + rand() * 0.75, rand() < 0.3 ? "tall" : "round");
  }
  const streetTrees: World[] = [];
  for (let gx = -1.2; gx < 7.4; gx += 1.7) streetTrees.push([gx, SIDEWALK_OUT.y1 - SIDEWALK / 2]);
  for (let gy = -1.6; gy < 5.8; gy += 1.7) streetTrees.push([SIDEWALK_OUT.x0 + SIDEWALK / 2, gy], [SIDEWALK_OUT.x1 - SIDEWALK / 2, gy]);
  for (let gx = -1.2; gx < 7.4; gx += 1.7) streetTrees.push([gx, SIDEWALK_OUT.y0 + SIDEWALK / 2]);
  for (const [gx, gy] of streetTrees) place(gx, gy, 0.5, "round");
  trees.sort((a, b) => a.y - b.y);

  const paths: string[] = [];
  const pathWorld: World[][] = [
    [[-0.2, 8.9], [0.6, 7.6], [2.0, 6.9], [3.6, 7.3], [4.9, 8.4]],
    [[9.6, -1.0], [9.2, 0.9], [9.9, 2.8], [9.4, 4.6], [10.4, 6.2]],
    [[-4.4, 0.4], [-3.8, 1.9], [-4.6, 3.4], [-4.0, 5.2]],
  ];
  for (const poly of pathWorld) paths.push(smoothD(poly.map((p) => pt(cam, p))));

  const ponds = [
    { c: [6.4, 8.4] as World, r: 0.8 },
    { c: [-5.6, 1.9] as World, r: 0.7 },
  ]
    .map(({ c, r }) => {
      const p = pt(cam, c);
      return { x: p.x, y: p.y, rx: r * Math.SQRT2 * cam.tileW, ry: r * Math.SQRT2 * cam.tileH };
    })
    .filter((p) => inVisible(p, -8));

  const benches = ([[1.4, 7.2], [3.9, 7.4], [9.5, 2.0]] as World[]).map((p) => pt(cam, p)).filter((p) => inVisible(p, 0));

  const walkers = WALKERS.map((w) => {
    const a = pt(cam, w.reverse ? w.to : w.from);
    const b = pt(cam, w.reverse ? w.from : w.to);
    return { x: a.x, y: a.y, dx: b.x - a.x, dy: b.y - a.y, duration: w.duration, delay: w.delay, flip: b.x < a.x };
  });

  return {
    cam,
    yq,
    ground: {
      sidewalkOut: polyD(sidewalkOutPts),
      streetOut: polyD(rectPoints(cam, STREET_OUT)),
      sidewalkIn: polyD(rectPoints(cam, SIDEWALK_IN)),
      approach: polyD(approachPts),
      laneMid,
      curbOut: polyD(rectPoints(cam, STREET_OUT)),
      curbIn: polyD(rectPoints(cam, SIDEWALK_IN)),
      crosswalks: crosswalkD(cam),
      paths,
      ponds,
      benches,
    },
    trees,
    lamps: LAMPS.map((p) => pt(cam, p)),
    hydrants: HYDRANTS.map((p) => pt(cam, p)),
    bins: BINS.map((p) => pt(cam, p)),
    walkers,
  };
}

function Tree({ spot }: { spot: TreeSpot }) {
  const { x, y, r, kind } = spot;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${r})`}>
      <ellipse rx="1.2" ry=".45" fill="#051217" opacity="0.35" />
      <g className="bd-sway" style={{ animationDelay: `${spot.delay}s`, animationDuration: `${spot.duration}s` }}>
        <rect x="-.1" y="-.95" width=".2" height=".95" className="bd-d-trunk" />
        <g className="bd-sway-crown" style={{ animationDelay: `${spot.delay * 0.6}s` }}>
          {kind === "round" ? (
            <>
              <path d="M-1 -1.5L-.5 -2.55L.42 -2.55L1 -1.5L.65 -.6L-.52 -.6Z" className="bd-d-tree" />
              <path d="M-1 -1.5L-.5 -2.55L.42 -2.55L0 -1.33Z" className="bd-d-tree-hi" />
              <path d="M0 -1.33L.42 -2.55L1 -1.5L.65 -.6L-.52 -.6Z" fill="#05172066" />
            </>
          ) : (
            <>
              <path d="M0 -3.2L.73 -.84L0 -.47L-.73 -.84Z" className="bd-d-tree" />
              <path d="M0 -3.2V-.47L-.73 -.84Z" className="bd-d-tree-hi" />
            </>
          )}
        </g>
      </g>
    </g>
  );
}

function Lamp({ p, tw }: { p: ScreenPoint; tw: number }) {
  const h = tw * 0.36;
  return (
    <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
      <ellipse cx={0} cy={0} rx={tw * 0.5} ry={tw * 0.2} className="bd-d-pool" />
      <rect x={-0.7} y={-h} width="1.4" height={h} className="bd-d-pole" />
      <path d={`M0 ${-h}Q${tw * 0.1} ${-h - tw * 0.08} ${tw * 0.2} ${-h + 1}`} className="bd-d-pole" fill="none" strokeWidth="1.2" />
      <circle cx={tw * 0.2} cy={-h + 1.5} r={tw * 0.23} fill="url(#btc-lamp-glow)" />
      <circle cx={tw * 0.2} cy={-h + 1.5} r={Math.max(1.3, tw * 0.035)} className="bd-d-lamp" />
    </g>
  );
}

function Hydrant({ p, tw }: { p: ScreenPoint; tw: number }) {
  const s = Math.max(0.75, tw / 48);
  return (
    <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${s.toFixed(2)})`} className="bd-d-hydrant">
      <rect x="-1.8" y="-5.4" width="3.6" height="5.4" rx="0.8" />
      <rect x="-2.4" y="-6.6" width="4.8" height="1.7" rx="0.8" />
      <rect x="-3.2" y="-3.8" width="6.4" height="1.4" rx="0.6" />
    </g>
  );
}

function Bin({ p, tw }: { p: ScreenPoint; tw: number }) {
  const s = Math.max(0.75, tw / 48);
  return (
    <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${s.toFixed(2)})`} className="bd-d-bin">
      <path d="M-2.4 -6L-2 0H2L2.4 -6Z" />
      <rect x="-2.9" y="-7.2" width="5.8" height="1.4" rx="0.5" />
    </g>
  );
}

function Bench({ p, tw }: { p: ScreenPoint; tw: number }) {
  const s = Math.max(0.75, tw / 48);
  return (
    <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${s.toFixed(2)})`} className="bd-d-bin">
      <rect x="-5" y="-4.4" width="10" height="1.3" />
      <rect x="-5" y="-7" width="10" height="1.1" />
      <rect x="-4.2" y="-4" width="1" height="4" />
      <rect x="3.2" y="-4" width="1" height="4" />
    </g>
  );
}

/** A small walking silhouette with a briefcase; faces right and is mirrored for the other direction. */
function Walker({ w, tw }: { w: Layout["walkers"][number]; tw: number }) {
  const k = Math.max(0.72, tw / 51);
  const style = { "--dx": `${w.dx.toFixed(1)}px`, "--dy": `${w.dy.toFixed(1)}px`, animationDuration: `${w.duration}s`, animationDelay: `${w.delay}s` } as CSSProperties;
  return (
    <g transform={`translate(${w.x.toFixed(1)} ${w.y.toFixed(1)})`}>
      <g className="bd-walker" style={style}>
        <g transform={`scale(${w.flip ? -k : k} ${k})`}>
          <g className="bd-step" style={{ animationDelay: `${w.delay}s` }}>
            <circle cx="0" cy="-9.4" r="1.5" className="bd-d-ped" />
            <path d="M-2 -7.8H2L2.6 -3.2H-2.6Z" className="bd-d-ped" />
            <path d="M-1.7 -3.2L-2.2 0M1.7 -3.2L2.2 0" className="bd-d-ped btc-stride" fill="none" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M1.2 -7L2.8 -4.4" className="bd-d-ped" fill="none" strokeWidth="1" strokeLinecap="round" />
            <rect x="2.2" y="-4.5" width="3.3" height="2.4" rx="0.4" className="bd-d-case" />
          </g>
        </g>
      </g>
    </g>
  );
}

/** Street grid, kerbs, crossings, lawns, paths and ponds. Static, so it rasterises once per size. */
function Ground({ layout, size }: { layout: Layout; size: Size }) {
  const { ground: g, yq, cam } = layout;
  const tw = cam.tileW;
  const clipId = "bd-district-clip";
  return (
    <svg className="bd-svg bd-district-svg" width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y={yq} width={size.width} height={size.height - yq} />
        </clipPath>
        <linearGradient id="bd-district-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="bd-stop-haze" />
          <stop offset="1" className="bd-stop-clear" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y={yq} width={size.width} height={size.height - yq} className="bd-d-lawn" />
        {g.ponds.map((p, i) => (
          <g key={i}>
            <ellipse cx={p.x} cy={p.y + 1.5} rx={p.rx + 2} ry={p.ry + 1.4} className="bd-d-bank" />
            <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} className="bd-d-pond" />
          </g>
        ))}
        {g.paths.map((d, i) => (
          <path key={i} d={d} className="bd-d-path" fill="none" strokeWidth={Math.max(5, tw * 0.2)} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        <path d={g.sidewalkOut} className="bd-d-walk" />
        <path d={g.streetOut} className="bd-d-street" />
        <path d={g.sidewalkIn} className="bd-d-walk" />
        <path d={g.curbOut} className="bd-d-curb" fill="none" strokeWidth="1.2" />
        <path d={g.curbIn} className="bd-d-curb" fill="none" strokeWidth="1.2" />
        <path d={g.approach} className="bd-d-street" />
        <path d={g.laneMid} className="bd-d-lane" fill="none" strokeWidth="1.3" strokeDasharray={`${(tw * 0.34).toFixed(1)} ${(tw * 0.3).toFixed(1)}`} />
        <path d={g.crosswalks} className="bd-d-cross" />
        {/* Join the far approaches to a cross street behind the waterfront rail. */}
        <rect x="0" y={yq} width={size.width} height={cam.tileH * 0.88} className="bd-d-street" />
        <path d={`M0 ${yq + cam.tileH * 0.5}H${size.width}`} className="bd-d-lane" strokeDasharray="9 14" />
        <rect x="0" y={yq} width={size.width} height={cam.tileH * 0.2} className="bd-d-walk" />
        <rect x="0" y={yq} width={size.width} height={Math.max(36, size.height * 0.07)} fill="url(#bd-district-haze)" opacity="0.7" />
      </g>
      <rect x="0" y={yq - 1} width={size.width} height="4" className="bd-d-wall" />
      <path d={`M0 ${yq - 5}H${size.width}`} className="bd-d-rail" strokeWidth="3" strokeDasharray="1.2 11" fill="none" />
    </svg>
  );
}

/** Street traffic stays on the perimeter, separate from the live mempool lanes. */
function Sedan({ cam, right, delay }: { cam: IsoCamera; right: boolean; delay: number }) {
  const start = pt(cam, right ? [STREET_MID.x1 + 0.22, STREET_MID.y0] : [STREET_MID.x0, STREET_MID.y1 - 0.22]);
  const end = pt(cam, right ? [STREET_MID.x1 + 0.22, STREET_MID.y1] : [STREET_MID.x1, STREET_MID.y1 - 0.22]);
  const style = {
    "--dx": `${end.x - start.x}px`, "--dy": `${end.y - start.y}px`,
    animationDuration: right ? "21s" : "26s", animationDelay: `${delay}s`,
  } as CSSProperties;
  return (
    <g transform={`translate(${start.x} ${start.y})`}>
      <g className="btc-sedan" style={style}>
        <g transform={`scale(${(right ? -1 : 1) * cam.tileW / 100} ${cam.tileH / 55})`}>
          <path d="M-31 -5L-12 -16L30 6L12 17Z" fill="#06141B" opacity=".65" />
          <path d="M-27 -16L-10 -24L27 -5V4L10 13L-27 -6Z" fill="#344A55" />
          <path d="M-27 -16L-10 -24L27 -5L10 4Z" fill={right ? "#78919B" : "#B1A37E"} />
          <path d="M-19 -13L-14 -19L-3 -25L9 -18L17 -10L2 -2Z" fill="#132532" />
          <path d="M-14 -19L-3 -25L9 -18L-2 -12Z" fill="#9DABB1" />
          <circle cx="-18" cy="-1" r="3.5" fill="#091118" />
          <circle cx="3" cy="10" r="3.5" fill="#091118" />
          <path d="M11 6L15 4M21 1L26 -2" stroke="#EEFFFC" strokeWidth="2.5" />
        </g>
      </g>
    </g>
  );
}

/** Street furniture, pedestrians, passing cars and swaying trees. */
function Life({ layout, size }: { layout: Layout; size: Size }) {
  const tw = layout.cam.tileW;
  const things = useMemo(() => {
    const items: Array<{ y: number; node: ReactNode }> = [];
    layout.trees.forEach((t, i) => items.push({ y: t.y, node: <Tree key={`t${i}`} spot={t} /> }));
    layout.lamps.forEach((p, i) => items.push({ y: p.y, node: <Lamp key={`l${i}`} p={p} tw={tw} /> }));
    layout.hydrants.forEach((p, i) => items.push({ y: p.y, node: <Hydrant key={`h${i}`} p={p} tw={tw} /> }));
    layout.bins.forEach((p, i) => items.push({ y: p.y, node: <Bin key={`b${i}`} p={p} tw={tw} /> }));
    layout.ground.benches.forEach((p, i) => items.push({ y: p.y, node: <Bench key={`n${i}`} p={p} tw={tw} /> }));
    layout.walkers.forEach((w, i) => items.push({ y: w.y + Math.max(0, w.dy) * 0.5, node: <Walker key={`w${i}`} w={w} tw={tw} /> }));
    return items.sort((a, b) => a.y - b.y).map((it) => it.node);
  }, [layout, tw]);
  return (
    <svg className="bd-svg bd-district-svg" width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="btc-lamp-glow">
          <stop stopColor="var(--bd-lamp)" stopOpacity=".42" />
          <stop offset="1" stopColor="var(--bd-lamp)" stopOpacity="0" />
        </radialGradient>
        <clipPath id="bd-district-life-clip">
          <rect x="0" y={layout.yq} width={size.width} height={size.height - layout.yq + 40} />
        </clipPath>
      </defs>
      <g clipPath="url(#bd-district-life-clip)">
        <Sedan cam={layout.cam} right delay={-4} />
        <Sedan cam={layout.cam} right={false} delay={-10} />
        {things}
      </g>
    </svg>
  );
}

/** The street-level district behind the Bitcoin pad. */
export function CityDistrict() {
  const [ref, size] = useStageSize();
  const layout = useMemo(() => buildLayout(size), [size]);
  return (
    <div className="bd-district" ref={ref}>
      <Ground layout={layout} size={size} />
      <Life layout={layout} size={size} />
    </div>
  );
}
