/**
 * Selective disclosure helpers for Night District.
 * Pure functions so uncover / logo-reveal behaviour is unit-testable without canvas.
 */

export function createUncoveredSet(ids: Iterable<string> = []): Set<string> {
  return new Set(ids);
}

/** Toggle a building's uncovered state (click). */
export function toggleUncover(current: ReadonlySet<string>, buildingId: string): Set<string> {
  const next = new Set(current);
  if (next.has(buildingId)) next.delete(buildingId);
  else next.add(buildingId);
  return next;
}

/** Ensure a building is uncovered (hover can soft-preview via a separate set). */
export function uncoverBuilding(current: ReadonlySet<string>, buildingId: string): Set<string> {
  if (current.has(buildingId)) return new Set(current);
  const next = new Set(current);
  next.add(buildingId);
  return next;
}

export function isUncovered(state: ReadonlySet<string>, buildingId: string): boolean {
  return state.has(buildingId);
}

/**
 * The Night logo is visible only when its host building is selectively disclosed.
 * Until then it stays hidden / heavily obscured by rain + shadow.
 */
export function isLogoRevealed(
  uncoveredIds: ReadonlySet<string>,
  logoBuildingId: string | null | undefined,
): boolean {
  if (!logoBuildingId) return false;
  return uncoveredIds.has(logoBuildingId);
}

/** Effective rain clearance for a plot: pinned uncover OR transient hover preview. */
export function rainClearedFor(
  uncoveredIds: ReadonlySet<string>,
  hoveredId: string | null,
  buildingId: string,
): boolean {
  return uncoveredIds.has(buildingId) || hoveredId === buildingId;
}
