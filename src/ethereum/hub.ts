import type { Point } from "../utils/paint";

export const ink = "#0D0D0D";
export const teal = "#00C9A7";
export const green = "#76B900";
export const copper = "#E07A3A";

// Illustrative execution workloads, clockwise from the far left of the plaza.
export const labs = [
  { name: "Swaps", score: 91, form: "twins", work: "Trades tokens through decentralised exchanges." },
  { name: "Rollups", score: 76, form: "terraces", work: "Posts batches of layer-two transactions to Ethereum." },
  { name: "Stablecoins", score: 87, form: "rotunda", work: "Moves tokens pegged to other assets between accounts." },
  { name: "Lending", score: 67, form: "vault", work: "Manages collateral, loans and repayments." },
  { name: "NFTs", score: 36, form: "gallery", work: "Mints and transfers unique digital assets." },
  { name: "Transfers", score: 88, form: "terraces", work: "Moves ETH directly between accounts." },
  { name: "Contracts", score: 80, form: "twins", work: "Runs application code in the Ethereum Virtual Machine." },
  { name: "Staking", score: 62, form: "rotunda", work: "Processes ETH deposits into the staking contract." },
] as const;

export function activity(index: number, tick: number) {
  const score = Math.round(labs[index].score + 8 * Math.sin(index * 2.1 + tick * 0.83));
  const [label, color] = score >= 82 ? ["High", green] : score >= 50 ? ["Steady", teal] : ["Low", copper];
  return { score, label, color, size: 0.73 + score * 0.0034 };
}

export const towerScale = 1.08;
export const towerHeight = 289 * towerScale;

// Same elevated projection as the campus, with more headroom above the tower.
export function layout(width: number, height: number) {
  const portrait = width < height * 1.08;
  const [x, y, side, inner] = portrait ? [257, 375, 168, 146] : [490, 232, 111, 227];
  const positions: Point[] = [
    [-inner, -y], [inner, -y], [x, -side], [x, side],
    [inner, y], [-inner, y], [-x, side], [-x, -side],
  ];
  const top = Math.max(towerHeight, y + 152);
  const inset = width < 640 && height > 400 ? 84 : portrait ? 65 : 16;
  const bottom = width < 640 && height > 400 ? 75 : 35;
  const scale = Math.min(width / (2 * x + 266), (height - inset - bottom) / (top + y + 75));
  const origin: Point = [width / 2, (height + inset - bottom + (top - y - 75) * scale) / 2];
  const plaza: Point = portrait ? [162, 91] : [193, 99];
  const loop = (share: number) => positions.map(([x, y]): Point => [x * share, y * share]);
  const ring = loop(portrait ? 0.68 : 0.72);
  const perimeter = loop(portrait ? 1.47 : 1.32);
  return { width, height, scale, origin, positions, portrait, plaza, ring, perimeter };
}

export type Hub = ReturnType<typeof layout>;

export function target(scale: number, lab: boolean) {
  const width = Math.max(44, scale * (lab ? 174 : 207 * towerScale));
  const depth = scale * (lab ? 42 : 68 * towerScale);
  const top = scale * (lab ? 124 : towerHeight);
  return { width, depth, top, height: Math.max(44, depth + top) };
}
