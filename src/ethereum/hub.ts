import type { Point } from "../utils/paint";

export const ink = "#0D0D0D";
export const teal = "#00C9A7";
export const green = "#76B900";
export const copper = "#E07A3A";

// Illustrative execution workloads, in plot order.
export const labs = [
  { name: "Swaps", score: 91, form: "twins", work: "Trades tokens through decentralised exchanges." },
  { name: "Rollups", score: 76, form: "terraces", work: "Posts batches of layer-two transactions to Ethereum." },
  { name: "Stablecoins", score: 87, form: "mint", work: "Moves tokens pegged to other assets between accounts." },
  { name: "Lending", score: 67, form: "vault", work: "Manages collateral, loans and repayments." },
  { name: "NFTs", score: 36, form: "gallery", work: "Mints and transfers unique digital assets." },
  { name: "Transfers", score: 88, form: "exchange", work: "Moves ETH directly between accounts." },
  { name: "Contracts", score: 80, form: "stack", work: "Runs application code in the Ethereum Virtual Machine." },
  { name: "Staking", score: 62, form: "shards", work: "Processes ETH deposits into the staking contract." },
] as const;

export function activity(index: number, tick: number) {
  const score = Math.round(labs[index].score + 8 * Math.sin(index * 2.1 + tick * 0.83));
  const [label, color] = score >= 82 ? ["High", green] : score >= 50 ? ["Steady", teal] : ["Low", copper];
  return { score, label, color, size: 0.73 + score * 0.0034 };
}

export const towerHeight = 382;

// Same elevated projection as the campus, with more headroom above the tower.
export function layout(width: number, height: number) {
  const portrait = width < height * 1.08;
  const [x, y] = portrait ? [257, 375] : [490, 232];
  const positions: Point[] = portrait ? [
    [-162, -355], [152, -375], [252, -125], [226, 151],
    [124, 375], [-177, 319], [-247, 102], [-229, -157],
  ] : [
    [-253, -202], [183, -232], [481, -104], [394, 101],
    [141, 224], [-196, 181], [-479, 118], [-438, -78],
  ];
  const top = Math.max(towerHeight, y + 152);
  const inset = width < 640 && height > 400 ? 84 : portrait ? 65 : 16;
  const bottom = width < 640 && height > 400 ? 75 : 35;
  const scale = Math.min(width / (2 * x + 266), (height - inset - bottom) / (top + y + 75));
  const origin: Point = [width / 2, (height + inset - bottom + (top - y - 75) * scale) / 2];
  return { width, height, scale, origin, positions, portrait };
}

export type Hub = ReturnType<typeof layout>;

export function target(scale: number, lab: boolean) {
  const width = Math.max(44, scale * (lab ? 174 : 207));
  const depth = scale * (lab ? 42 : 68);
  const top = scale * (lab ? 124 : towerHeight);
  return { width, depth, top, height: Math.max(44, depth + top) };
}
