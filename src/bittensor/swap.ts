export const CAMPUS_SWAP_MS = 2400;

export interface LabPose {
  /** 1 = plot, >1 = further out along the spoke from the hub. */
  along: number;
  lift: number;
  /** Vertical construction scale. 1 = finished building. */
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

/** Outgoing buildings lift, then slide out along the existing spoke. */
export function outgoingPose(progress: number): LabPose {
  const t = clamp01(progress);
  const lift = t < 0.22 ? ease(t / 0.22) * 16 : t < 0.62 ? 16 : 16 * (1 - ease((t - 0.62) / 0.2));
  const along = t < 0.18 ? 1 : 1 + ease((t - 0.18) / 0.42) * 1.55;
  const alpha = t < 0.52 ? 1 : 1 - ease((t - 0.52) / 0.16);
  return { along, lift, rise: 1, alpha };
}

/** Incoming flatpacks slide in on the same spoke, then construct in place. */
export function incomingPose(progress: number): LabPose {
  const t = clamp01(progress);
  const travel = t < 0.38 ? 0 : ease((t - 0.38) / 0.34);
  const along = 2.55 - travel * 1.55;
  const rise = t < 0.7 ? 0.1 : 0.1 + ease((t - 0.7) / 0.3) * 0.9;
  const lift = t < 0.7 ? 8 : 8 * (1 - ease((t - 0.7) / 0.3));
  const alpha = t < 0.38 ? 0 : ease((t - 0.38) / 0.12);
  return { along, lift, rise, alpha };
}

export function swapProgress(startedAt: number, now: number, duration = CAMPUS_SWAP_MS): number {
  return clamp01((now - startedAt) / duration);
}
