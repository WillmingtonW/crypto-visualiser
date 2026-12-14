import { LANE_RADIUS, RING_RADIUS } from "./ringMapping";

export type CometPhase = "orbit" | "landing" | "docked";

export interface CometState {
  phase: CometPhase;
  angle: number;
  radius: number;
  /** Seconds spent in the orbit phase. */
  orbitTime: number;
}

export interface CometTarget {
  /** World angle of the destination building right now, or null when it is not on the ring. */
  angle: number | null;
  /** True once the watched transaction is known to be included in a block. */
  confirmed: boolean;
}

const ORBIT_SPEED = 0.62;
const LANDING_SPEED = 1.5;
const MIN_ORBIT_SECONDS = 9;
const DOCK_RADIUS = RING_RADIUS - 0.55;
const TAU = Math.PI * 2;

export function createComet(angle = 0): CometState {
  return { phase: "orbit", angle, radius: LANE_RADIUS, orbitTime: 0 };
}

export function normalizeAngle(angle: number): number {
  const wrapped = angle % TAU;
  return wrapped < 0 ? wrapped + TAU : wrapped;
}

/** Forward (clockwise on screen) distance from `from` to `to`, in [0, 2π). */
export function forwardDistance(from: number, to: number): number {
  return normalizeAngle(to - from);
}

/**
 * Advances the comet one frame. It circles the inner lane while the transaction is still being
 * matched, then, once confirmed and its block is on the ring, glides to that building and docks.
 */
export function stepComet(state: CometState, dt: number, target: CometTarget): CometState {
  const next = { ...state };
  const canLand = target.confirmed && target.angle !== null && state.orbitTime >= MIN_ORBIT_SECONDS;

  if (state.phase === "orbit") {
    next.orbitTime += dt;
    next.angle = normalizeAngle(state.angle + ORBIT_SPEED * dt);
    next.radius = LANE_RADIUS;
    if (canLand) next.phase = "landing";
    return next;
  }

  if (target.angle === null) {
    next.phase = "orbit";
    return next;
  }

  const gap = forwardDistance(state.angle, target.angle);
  const signedGap = gap > Math.PI ? gap - TAU : gap;
  const step = LANDING_SPEED * dt;

  if (Math.abs(signedGap) <= step || (state.phase === "docked" && Math.abs(signedGap) < 0.25)) {
    next.angle = target.angle;
    next.phase = state.phase === "docked" || Math.abs(signedGap) <= step ? "docked" : "landing";
  } else {
    next.angle = normalizeAngle(state.angle + Math.sign(signedGap) * Math.min(step, Math.abs(signedGap)));
    next.phase = "landing";
  }

  const close = Math.abs(signedGap) < 0.5;
  const targetRadius = close ? DOCK_RADIUS : LANE_RADIUS;
  const radiusStep = 0.9 * dt;
  next.radius =
    state.radius < targetRadius
      ? Math.min(targetRadius, state.radius + radiusStep)
      : Math.max(targetRadius, state.radius - radiusStep);
  return next;
}
