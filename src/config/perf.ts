// Metadata only. The shell imports a scene and its hooks when its tab is selected.
export const networks = [
  { id: "bittensor-research-campus", name: "Bittensor", scene: "Research Campus" },
  { id: "bitcoin-settlement-city", name: "Bitcoin", scene: "Settlement City" },
  { id: "ouroboros-city", name: "Ouroboros", scene: "Ouroboros City" },
  { id: "midnight-night-district", name: "Midnight", scene: "Night District" },
] as const;

export const campus = networks[0];
export type Network = (typeof networks)[number];
