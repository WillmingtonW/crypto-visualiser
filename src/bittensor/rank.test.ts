import { describe, expect, it } from "vitest";
import { groupLabel, groupSubnets, labsForGroup, rankSubnets, type RankableSubnet } from "./rank";
import { constructingPose, deconstructingPose, incomingPose, outgoingPose } from "./swap";

const row = (partial: Partial<RankableSubnet> & { id: number }): RankableSubnet => ({
  name: `SN${partial.id}`,
  transactionCount: 0,
  volume24hTao: 0,
  emissionPercent: 0,
  emissionsPerDayTao: 0,
  ...partial,
});

describe("subnet popularity", () => {
  it("ranks by activity and recognition, then lower netuid", () => {
    const ranked = rankSubnets([
      row({ id: 0, name: "root", transactionCount: 9_999_999, emissionPercent: 100 }),
      row({ id: 9, transactionCount: 100, volume24hTao: 10, emissionPercent: 4 }),
      row({ id: 4, transactionCount: 400, volume24hTao: 8, emissionPercent: 2 }),
      row({ id: 2, transactionCount: 100, volume24hTao: 10, emissionPercent: 4 }),
    ]);
    expect(ranked.map((item) => item.id)).toEqual([4, 2, 9]);
    expect(ranked[0]!.popularity).toBeGreaterThan(ranked[1]!.popularity);
  });

  it("splits ranked subnets into groups of eight, highest first", () => {
    const ranked = rankSubnets(
      Array.from({ length: 18 }, (_, i) => row({ id: i + 1, transactionCount: 100 - i, emissionPercent: 1 })),
    );
    const groups = groupSubnets(ranked);
    expect(groups).toHaveLength(3);
    expect(groups[0]).toHaveLength(8);
    expect(groups[2]).toHaveLength(2);
    expect(groups[0]![0]!.id).toBe(1);
    expect(groupLabel(0, 8, "Apex")).toBe("1–8 · Apex");
    expect(labsForGroup(ranked, 1)).toHaveLength(8);
    expect(labsForGroup(ranked, 1)[0]!.form).toBe("training");
  });
});

describe("campus swap poses", () => {
  it("deconstructs current labs in place before they leave", () => {
    const start = deconstructingPose(0);
    expect(start.along).toBe(1);
    expect(start.lift).toBe(0);
    expect(start.rise).toBeCloseTo(1);
    expect(start.alpha).toBe(1);
    expect(deconstructingPose(0.45).rise).toBeLessThan(deconstructingPose(0.1).rise);
    const done = deconstructingPose(1);
    expect(done.along).toBe(1);
    expect(done.lift).toBe(0);
    expect(done.rise).toBeLessThan(0.12);
    expect(done.alpha).toBe(1);
  });

  it("lifts outgoing labs before they leave the plot", () => {
    expect(outgoingPose(0).along).toBe(1);
    expect(outgoingPose(0.2).lift).toBeGreaterThan(10);
    expect(outgoingPose(0.55).along).toBeGreaterThan(1.4);
    expect(outgoingPose(1).alpha).toBe(0);
  });

  it("slides incoming flatpacks onto the plots before they construct", () => {
    expect(incomingPose(0.2).alpha).toBe(0);
    expect(incomingPose(0.5).along).toBeGreaterThan(1);
    expect(incomingPose(0.5).rise).toBeLessThan(0.2);
    const arrived = incomingPose(1);
    expect(arrived.along).toBeCloseTo(1);
    expect(arrived.lift).toBeCloseTo(0);
    expect(arrived.rise).toBeLessThan(0.2);
    expect(arrived.alpha).toBeCloseTo(1);
  });

  it("constructs arrived labs in place from a low slab to a finished building", () => {
    expect(constructingPose(0).along).toBe(1);
    expect(constructingPose(0).rise).toBeLessThan(0.2);
    expect(constructingPose(0.45).rise).toBeGreaterThan(constructingPose(0.1).rise);
    const done = constructingPose(1);
    expect(done.along).toBe(1);
    expect(done.lift).toBe(0);
    expect(done.rise).toBeCloseTo(1);
    expect(done.alpha).toBe(1);
  });
});
