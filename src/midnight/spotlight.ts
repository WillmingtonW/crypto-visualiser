/** Hover temporarily takes priority. Leave the disclosure set alone so that
 * moving away or re-covering the latest pin restores the previous pin. */
export function spotlightTarget(hovered: string | null, selected: string | null, pins: ReadonlySet<string>) {
  if (hovered !== null) return hovered;
  if (selected !== null && pins.has(selected)) return selected;
  let latest: string | null = null;
  for (const id of pins) latest = id;
  return latest;
}

/** Blend individual facades, not positions: a sweep across the map must not
 * light buildings between targets or briefly restore full ambient light. */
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
    let focus = 0;
    for (const weight of weights.values()) focus += weight;
    return { weights, focus: Math.min(1, focus) };
  };
}
