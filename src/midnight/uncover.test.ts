import { describe, expect, it } from "vitest";
import { LOGO_BUILDING_ID, buildNightDistrict } from "./demoData";
import {
  createUncoveredSet,
  isLogoRevealed,
  isUncovered,
  rainClearedFor,
  toggleUncover,
  uncoverBuilding,
} from "./uncover";

describe("Night District uncover / reveal", () => {
  it("starts with no plots uncovered", () => {
    const state = createUncoveredSet();
    expect(state.size).toBe(0);
    expect(isLogoRevealed(state, LOGO_BUILDING_ID)).toBe(false);
  });

  it("toggles uncover on click and reveals the logo only on its plaza", () => {
    let state = createUncoveredSet();
    state = toggleUncover(state, LOGO_BUILDING_ID);
    expect(isUncovered(state, LOGO_BUILDING_ID)).toBe(true);
    expect(isLogoRevealed(state, LOGO_BUILDING_ID)).toBe(true);

    state = toggleUncover(state, LOGO_BUILDING_ID);
    expect(isLogoRevealed(state, LOGO_BUILDING_ID)).toBe(false);
  });

  it("does not reveal the logo when a different building is uncovered", () => {
    const buildings = buildNightDistrict(1_842_200, 1_700_000_000_000);
    const other = buildings.find((b) => !b.holdsLogo);
    expect(other).toBeTruthy();

    const state = uncoverBuilding(createUncoveredSet(), other!.id);
    expect(isUncovered(state, other!.id)).toBe(true);
    expect(isLogoRevealed(state, LOGO_BUILDING_ID)).toBe(false);
  });

  it("clears rain for pinned uncover or hover preview", () => {
    const state = uncoverBuilding(createUncoveredSet(), "night-bldg-0-0");
    expect(rainClearedFor(state, null, "night-bldg-0-0")).toBe(true);
    expect(rainClearedFor(state, "night-bldg-1-1", "night-bldg-1-1")).toBe(true);
    expect(rainClearedFor(state, null, "night-bldg-1-1")).toBe(false);
  });

  it("marks exactly one building as the logo host in demo data", () => {
    const buildings = buildNightDistrict(1_842_200, 1_700_000_000_000);
    const hosts = buildings.filter((b) => b.holdsLogo);
    expect(hosts).toHaveLength(1);
    expect(hosts[0]?.id).toBe(LOGO_BUILDING_ID);
  });
});
