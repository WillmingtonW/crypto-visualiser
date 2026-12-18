import { describe, expect, it } from "vitest";
import { LOGO_PLAZA_ID, buildNightDistrict } from "./demoData";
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
    expect(isLogoRevealed(state, LOGO_PLAZA_ID)).toBe(false);
  });

  it("toggles uncover on the central plaza and reveals the logo only there", () => {
    let state = createUncoveredSet();
    state = toggleUncover(state, LOGO_PLAZA_ID);
    expect(isUncovered(state, LOGO_PLAZA_ID)).toBe(true);
    expect(isLogoRevealed(state, LOGO_PLAZA_ID)).toBe(true);

    state = toggleUncover(state, LOGO_PLAZA_ID);
    expect(isLogoRevealed(state, LOGO_PLAZA_ID)).toBe(false);
  });

  it("does not reveal the logo when a different building is uncovered", () => {
    const buildings = buildNightDistrict(1_842_200, 1_700_000_000_000);
    const other = buildings.find((b) => !b.holdsLogo && !b.isPlaza);
    expect(other).toBeTruthy();

    const state = uncoverBuilding(createUncoveredSet(), other!.id);
    expect(isUncovered(state, other!.id)).toBe(true);
    expect(isLogoRevealed(state, LOGO_PLAZA_ID)).toBe(false);
  });

  it("clears rain for pinned uncover or hover preview", () => {
    const state = uncoverBuilding(createUncoveredSet(), "night-bldg-0-0");
    expect(rainClearedFor(state, null, "night-bldg-0-0")).toBe(true);
    expect(rainClearedFor(state, "night-bldg-1-1", "night-bldg-1-1")).toBe(true);
    expect(rainClearedFor(state, null, "night-bldg-1-1")).toBe(false);
  });

  it("places exactly one logo host as the open central plaza", () => {
    const buildings = buildNightDistrict(1_842_200, 1_700_000_000_000);
    const hosts = buildings.filter((b) => b.holdsLogo);
    expect(hosts).toHaveLength(1);
    expect(hosts[0]?.id).toBe(LOGO_PLAZA_ID);
    expect(hosts[0]?.isPlaza).toBe(true);
    expect(hosts[0]?.heightUnits).toBe(0);
  });
});
