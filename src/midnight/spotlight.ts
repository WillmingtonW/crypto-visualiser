/** Blend hovered facades, not positions. With no hover, all weights fade to
 * zero regardless of which cards have been uncovered. */
export function createSpotlight() {
  let target: string | null = null;
  let start = 0;
  let from = new Map<string, number>();
  const weights = new Map<string, number>();

  return (next: string | null, now: number, reduced: boolean) => {
    if (target !== next) {
      from = new Map(weights);
      target = next;
      start = now;
    }
    const duration = target ? 320 : 420;
    if (reduced) start = now - duration;
    const t = Math.min(1, (now - start) / duration);
    const ease = t * t * (3 - 2 * t);
    weights.clear();
    for (const [id, initial] of from) {
      const value = initial * (1 - ease);
      if (value > 0.001) weights.set(id, value);
    }
    if (target && ease > 0) weights.set(target, (weights.get(target) ?? 0) + ease);
    return weights;
  };
}
