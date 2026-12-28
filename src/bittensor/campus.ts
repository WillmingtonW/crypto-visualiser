import type { Point } from "../utils/paint";
export { between, type Point } from "../utils/paint";

export const teal = "#00C9A7";
export const green = "#76B900";
export const copper = "#E07A3A";

export const SLOT_FORMS = [
  "training", "observatory", "tower", "storage", "terraces", "dome", "compute", "archive",
] as const;

export type LabForm = (typeof SLOT_FORMS)[number];

export interface Lab {
  id: number;
  name: string;
  work: string;
  form: LabForm;
  score: number;
  emissions: number;
}

// Fallback campus when the live subnet list is unavailable. Clockwise, starting just west of north.
export const labs: Lab[] = [
  { id: 9, name: "Templar", work: "Distributed training", form: "training", score: 81, emissions: 13 },
  { id: 4, name: "Targon", work: "Model inference", form: "observatory", score: 72, emissions: 11 },
  { id: 64, name: "Chutes", work: "Serverless compute", form: "tower", score: 97, emissions: 20 },
  { id: 13, name: "Data Universe", work: "Data collection", form: "storage", score: 69, emissions: 10 },
  { id: 18, name: "Cortex.t", work: "Model inference", form: "terraces", score: 84, emissions: 14 },
  { id: 5, name: "OpenKaito", work: "Decentralised search", form: "dome", score: 58, emissions: 7 },
  { id: 12, name: "Compute Horde", work: "GPU compute", form: "compute", score: 91, emissions: 16 },
  { id: 21, name: "Omega", work: "Multimodal data", form: "archive", score: 66, emissions: 9 },
];

export function performanceOf(score: number) {
  if (score >= 90) return { color: green, tier: "High" };
  if (score >= 65) return { color: teal, tier: "Steady" };
  return { color: copper, tier: "Low" };
}

export function buildingScale(score: number) {
  return 0.68 + score * 0.004;
}

export function targetSize(scale: number, lab?: Lab) {
  const size = lab ? scale * buildingScale(lab.score) : scale;
  const depth = (lab ? 44 : 65) * size;
  const top = (lab ? 126 : 168) * size;
  const width = Math.max(44, (lab ? 172 : 278) * size);
  return { width, height: Math.max(44, top + depth), depth, top };
}

// Projection in screen-space world units. Reflow the eight spokes for portrait
// instead of cropping a landscape map or shrinking the targets to a few pixels.
export function layout(width: number, height: number) {
  const portrait = width < height * 1.08;
  const rx = portrait ? 274 : 510;
  const ry = portrait ? 393 : 236;
  const side = portrait ? ry * 0.43 : ry * 0.50;
  const positions: Point[] = [
    [-rx * 0.44, -ry], [rx * 0.44, -ry], [rx, -side], [rx, side],
    [rx * 0.44, ry], [-rx * 0.44, ry], [-rx, side], [-rx, -side],
  ];
  const top = height < 430 ? 15 : width < 640 ? 95 : 54;
  const bottom = height < 430 ? 25 : width < 640 ? 64 : 45;
  const scale = Math.min(width / (2 * rx + 300), (height - top - bottom) / (2 * ry + 227));
  const origin: Point = [width / 2, (height + top - bottom) / 2 + 34 * scale];
  return { width, height, positions, scale, origin, portrait };
}

export type Campus = ReturnType<typeof layout>;
