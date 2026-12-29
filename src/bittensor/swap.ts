export const CAMPUS_DECONSTRUCT_MS = 800;
export const CAMPUS_SWAP_MS = 2400;
export const CAMPUS_BUILD_MS = 1200;
export const CAMPUS_CHANGE_MS = CAMPUS_DECONSTRUCT_MS + CAMPUS_SWAP_MS + CAMPUS_BUILD_MS;

export interface LabPose {
  /** 1 = plot, >1 = further out along the spoke from the hub. */
  along: number;
  lift: number;
  /** Vertical construction progress. 1 = finished building. */
  rise: number;
  alpha: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function ease(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Current buildings fold down in place before they lift and leave. */
export function deconstructingPose(progress: number): LabPose {
  const t = clamp01(progress);
  return { along: 1, lift: 0, rise: 1 - ease(t) * 0.92, alpha: 1 };
}

/** Outgoing buildings lift, then slide out along the existing spoke. */
export function outgoingPose(progress: number): LabPose {
  const t = clamp01(progress);
  const lift = t < 0.22 ? ease(t / 0.22) * 16 : t < 0.62 ? 16 : 16 * (1 - ease((t - 0.62) / 0.2));
  const along = t < 0.18 ? 1 : 1 + ease((t - 0.18) / 0.42) * 1.55;
  const alpha = t < 0.52 ? 1 : 1 - ease((t - 0.52) / 0.16);
  return { along, lift, rise: 1, alpha };
}

/** Incoming flatpacks slide in on the same spoke and stay low until they reach the plot. */
export function incomingPose(progress: number): LabPose {
  const t = clamp01(progress);
  const travel = t < 0.38 ? 0 : ease((t - 0.38) / 0.34);
  const along = 2.55 - travel * 1.55;
  const arrived = t >= 0.72;
  const lift = arrived ? 8 * (1 - ease((t - 0.72) / 0.28)) : 8;
  const alpha = t < 0.38 ? 0 : ease((t - 0.38) / 0.12);
  return { along, lift, rise: 0.08, alpha };
}

/** After the slide, the lab constructs upward on its plot. */
export function constructingPose(progress: number): LabPose {
  const t = clamp01(progress);
  return { along: 1, lift: 0, rise: 0.08 + ease(t) * 0.92, alpha: 1 };
}

export function swapProgress(startedAt: number, now: number, duration = CAMPUS_SWAP_MS): number {
  return clamp01((now - startedAt) / duration);
}

export function buildProgress(startedAt: number, now: number): number {
  return clamp01((now - startedAt - CAMPUS_SWAP_MS) / CAMPUS_BUILD_MS);
}
