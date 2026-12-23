// Metadata only. The shell imports a scene and its hooks when its tab is selected.
export const campus = { id: "bittensor-research-campus", name: "Bittensor", scene: "Research Campus" } as const;
export const beacon = { id: "ethereum-beacon-hub", name: "Ethereum", scene: "Beacon Hub" } as const;
export const networks = [
  { id: "bitcoin-settlement-city", name: "Bitcoin", scene: "Settlement City" },
  beacon,
  { id: "ouroboros-city", name: "Cardano", scene: "Ouroboros City" },
  { id: "midnight-night-district", name: "Midnight", scene: "Night District" },
  campus,
] as const;

export type Network = (typeof networks)[number];
