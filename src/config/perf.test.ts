import { describe, expect, it } from "vitest";
import { PERF_TEST_ONLY_MIDNIGHT } from "./perf";
import { __PERF_TEST_ONLY_MIDNIGHT, __PERF_TEST_VIEWS } from "../App";

describe("PERF_TEST_ONLY_MIDNIGHT tab gating", () => {
  it("defaults to Midnight-only performance mode", () => {
    expect(PERF_TEST_ONLY_MIDNIGHT).toBe(true);
    expect(__PERF_TEST_ONLY_MIDNIGHT).toBe(true);
  });

  it("keeps all three tabs selectable in the registry", () => {
    const ids = __PERF_TEST_VIEWS.map((v) => v.id);
    expect(ids).toEqual([
      "midnight-night-district",
      "bitcoin-settlement-city",
      "ouroboros-city",
    ]);
  });

  it("lists Midnight first so the default active view is Night District", () => {
    expect(__PERF_TEST_VIEWS[0]?.id).toBe("midnight-night-district");
  });
});
