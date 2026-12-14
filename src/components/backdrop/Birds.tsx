import type { CSSProperties } from "react";
import type { SceneId } from "./themes";

interface Flock {
  /** Vertical position as a percentage of stage height. */
  top: number;
  /** Seconds to cross the stage. */
  duration: number;
  /** Negative delays start the flock mid-flight so the sky is never empty on load. */
  delay: number;
  scale: number;
  /** Per-bird offsets (px) within the flock. */
  birds: ReadonlyArray<readonly [number, number]>;
}

const GULLS: Flock[] = [
  { top: 10, duration: 70, delay: -18, scale: 1, birds: [[0, 0], [-24, 9], [-26, -7], [-50, 15]] },
  { top: 21, duration: 96, delay: -64, scale: 0.75, birds: [[0, 0], [-20, 7], [-38, 2]] },
  { top: 5, duration: 120, delay: -92, scale: 0.6, birds: [[0, 0], [-16, 6], [-32, -3], [-46, 8], [-62, 1]] },
];

const KITES: Flock[] = [
  { top: 12, duration: 84, delay: -30, scale: 0.95, birds: [[0, 0], [-26, 8], [-26, -8]] },
  { top: 24, duration: 110, delay: -76, scale: 0.7, birds: [[0, 0], [-22, 6], [-42, 0], [-60, 7]] },
];

const GULL_PATH = "M0 6Q5 -1 10 5Q15 -1 20 6";
const KITE_PATH = "M0 7L9 1L10 9L11 1L20 7";

export function Birds({ scene }: { scene: SceneId }) {
  const flocks = scene === "bitcoin" ? GULLS : KITES;
  const shape = scene === "bitcoin" ? GULL_PATH : KITE_PATH;
  return (
    <div className={`bd-birds is-${scene}`} aria-hidden="true">
      {flocks.map((flock, fi) => (
        <div
          key={fi}
          className="bd-flock"
          style={
            {
              top: `${flock.top}%`,
              animationDuration: `${flock.duration}s`,
              animationDelay: `${flock.delay}s`,
            } as CSSProperties
          }
        >
          <div className="bd-flock-bob" style={{ animationDelay: `${-fi * 2.3}s` }}>
            {flock.birds.map(([x, y], bi) => (
              <svg
                key={bi}
                className="bd-bird"
                viewBox="0 0 20 10"
                width={20 * flock.scale}
                height={10 * flock.scale}
                style={{ left: 60 + x * flock.scale, top: y * flock.scale, animationDelay: `${-bi * 0.37 - fi * 0.2}s` }}
              >
                <path d={shape} />
              </svg>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
