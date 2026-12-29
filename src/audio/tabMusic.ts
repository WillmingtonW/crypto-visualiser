import type { Network } from "../config/perf";

/** Low enough that later sound effects can still sit above the music. */
export const TAB_MUSIC_VOLUME = 0.12;

export const TAB_TRACKS: Record<Network["id"], string> = {
  "bittensor-research-campus": "/audio/bittensor-somewhere.mp3",
  "midnight-night-district": "/audio/midnight-forgive.mp3",
  "ouroboros-city": "/audio/cardano-summer.mp3",
  "ethereum-beacon-hub": "/audio/ethereum-silence.mp3",
  "bitcoin-settlement-city": "/audio/bitcoin-got-you.mp3",
};
