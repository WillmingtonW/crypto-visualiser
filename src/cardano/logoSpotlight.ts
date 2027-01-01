/** Rest pose of the camera-facing Cardano mark, in the same local units as the sanctuary. */
export const CARDANO_LOGO_REST = { x: 0, y: -58 } as const;

/** Keep the disc inside the gap between the sanctuary columns at x = ±82. */
export const CARDANO_LOGO_SWEEP = 26;

export interface CardanoLogoSpotlight {
  x: number;
  y: number;
  /** Horizontal aim of the beam: -1 lights the left of the city, +1 the right. */
  aim: number;
}

/**
 * Slow searchlight path between the two columns. The disc stays front-facing;
 * only its position and beam aim change.
 */
export function cardanoLogoSpotlight(seconds: number, reducedMotion: boolean): CardanoLogoSpotlight {
  if (reducedMotion) {
    return { x: CARDANO_LOGO_REST.x, y: CARDANO_LOGO_REST.y, aim: 0 };
  }
  const sweep = Math.sin(seconds * 0.17);
  return {
    x: sweep * CARDANO_LOGO_SWEEP,
    y: CARDANO_LOGO_REST.y + Math.sin(seconds * 0.11) * 5,
    aim: sweep,
  };
}
