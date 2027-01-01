/** Rest pose of the camera-facing Cardano mark, centred between the sanctuary columns. */
export const CARDANO_LOGO_REST = { x: 0, y: -58 } as const;

/** Slight vertical travel, in the same local units as the sanctuary. */
export const CARDANO_LOGO_BOB = 4;

export interface CardanoLogoPose {
  x: number;
  y: number;
}

/**
 * Keep the disc between the columns and facing the camera.
 * Motion is a slow up-and-down bob only.
 */
export function cardanoLogoPose(seconds: number, reducedMotion: boolean): CardanoLogoPose {
  if (reducedMotion) {
    return { x: CARDANO_LOGO_REST.x, y: CARDANO_LOGO_REST.y };
  }
  return {
    x: CARDANO_LOGO_REST.x,
    y: CARDANO_LOGO_REST.y + Math.sin(seconds * 0.7) * CARDANO_LOGO_BOB,
  };
}
