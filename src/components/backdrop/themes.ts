import type { CSSProperties } from "react";
import type { ThemeMode } from "../../data/types";

export type SceneId = "bitcoin" | "cardano";

/**
 * Per-tab, per-mode scenery tokens. Every colour used by the backdrop layers lives here and is
 * applied as CSS custom properties on the backdrop root, so a scene is restyled by editing this file.
 * Scenery stays deliberately lower-contrast than the city canvas and panels.
 */
export type BackdropTokens = Record<`--bd-${string}`, string>;

/** Horizon line as a percentage of stage height; the SVG scenes are drawn to match. */
export const HORIZON_PCT = 46;

const BITCOIN_NIGHT: BackdropTokens = {
  "--bd-sky-top": "#06080a",
  "--bd-sky-mid": "#0c1015",
  "--bd-sky-low": "#32211a",
  "--bd-glow": "rgba(247, 147, 26, 0.3)",
  "--bd-sun-core": "#cfd8dc",
  "--bd-sun-halo": "rgba(207, 216, 220, 0.16)",
  "--bd-sun-x": "79%",
  "--bd-sun-y": "15%",
  "--bd-sun-size": "3.4%",
  "--bd-far": "#1f2a31",
  "--bd-mid": "#141c22",
  "--bd-near": "#0c1115",
  "--bd-fore": "#030405",
  "--bd-haze": "rgba(70, 48, 34, 0.55)",
  "--bd-water-top": "#16222b",
  "--bd-water-bottom": "#0b1218",
  "--bd-reflect": "rgba(247, 147, 26, 0.26)",
  "--bd-lit": "#f7b457",
  "--bd-lit-opacity": "0.5",
  "--bd-lamp": "#f7931a",
  "--bd-cable": "rgba(150, 168, 178, 0.5)",
  "--bd-star-opacity": "0.85",
  "--bd-bird": "#7f949c",
  "--bd-bird-opacity": "0.55",
  "--bd-cloud": "rgba(110, 130, 140, 0.06)",
  "--bd-scrim": "rgba(13, 13, 13, 0.38)",
};

const BITCOIN_DAY: BackdropTokens = {
  "--bd-sky-top": "#34202f",
  "--bd-sky-mid": "#a8472c",
  "--bd-sky-low": "#f3993f",
  "--bd-glow": "rgba(247, 147, 26, 0.55)",
  "--bd-sun-core": "#fff0c4",
  "--bd-sun-halo": "rgba(255, 190, 100, 0.8)",
  "--bd-sun-x": "26%",
  "--bd-sun-y": "27%",
  "--bd-sun-size": "8%",
  "--bd-far": "#a65a4b",
  "--bd-mid": "#5c3040",
  "--bd-near": "#2b1927",
  "--bd-fore": "#170f18",
  "--bd-haze": "rgba(244, 150, 78, 0.42)",
  "--bd-water-top": "#b45a3b",
  "--bd-water-bottom": "#35202c",
  "--bd-reflect": "rgba(255, 204, 128, 0.6)",
  "--bd-lit": "#ffd08a",
  "--bd-lit-opacity": "0.28",
  "--bd-lamp": "#ffc477",
  "--bd-cable": "rgba(48, 26, 36, 0.55)",
  "--bd-star-opacity": "0",
  "--bd-bird": "#2c1822",
  "--bd-bird-opacity": "0.7",
  "--bd-cloud": "rgba(255, 168, 108, 0.26)",
  "--bd-scrim": "rgba(45, 22, 22, 0.28)",
};

const CARDANO_NIGHT: BackdropTokens = {
  "--bd-sky-top": "#05080a",
  "--bd-sky-mid": "#08110f",
  "--bd-sky-low": "#0c2220",
  "--bd-glow": "rgba(0, 201, 167, 0.22)",
  "--bd-sun-core": "#c4efe6",
  "--bd-sun-halo": "rgba(0, 201, 167, 0.2)",
  "--bd-sun-x": "21%",
  "--bd-sun-y": "15%",
  "--bd-sun-size": "3.2%",
  "--bd-far": "#0d1a1b",
  "--bd-mid": "#091314",
  "--bd-near": "#060b0c",
  "--bd-fore": "#040708",
  "--bd-haze": "rgba(0, 201, 167, 0.08)",
  "--bd-ground-top": "#0a1618",
  "--bd-ground-bottom": "#050909",
  "--bd-neon": "#00c9a7",
  "--bd-green": "#76b900",
  "--bd-ada": "#0033ad",
  "--bd-copper": "#e07a3a",
  "--bd-grid": "rgba(0, 201, 167, 0.16)",
  "--bd-ring": "rgba(0, 201, 167, 0.55)",
  "--bd-ring-glow": "rgba(0, 201, 167, 0.12)",
  "--bd-star-opacity": "0.9",
  "--bd-bird": "#1fd9b8",
  "--bd-bird-opacity": "0.5",
  "--bd-cloud": "rgba(0, 201, 167, 0.05)",
  "--bd-scrim": "rgba(13, 13, 13, 0.34)",
};

const CARDANO_DAY: BackdropTokens = {
  "--bd-sky-top": "#06282e",
  "--bd-sky-mid": "#0f6258",
  "--bd-sky-low": "#d4813b",
  "--bd-glow": "rgba(0, 201, 167, 0.5)",
  "--bd-sun-core": "#ffe3a6",
  "--bd-sun-halo": "rgba(0, 201, 167, 0.6)",
  "--bd-sun-x": "22%",
  "--bd-sun-y": "23%",
  "--bd-sun-size": "6.5%",
  "--bd-far": "#1f6a60",
  "--bd-mid": "#0f3f42",
  "--bd-near": "#082a2f",
  "--bd-fore": "#041a1f",
  "--bd-haze": "rgba(214, 134, 60, 0.38)",
  "--bd-ground-top": "#0c4a44",
  "--bd-ground-bottom": "#052229",
  "--bd-neon": "#00e0b9",
  "--bd-green": "#8bd400",
  "--bd-ada": "#0033ad",
  "--bd-copper": "#e07a3a",
  "--bd-grid": "rgba(0, 240, 200, 0.26)",
  "--bd-ring": "rgba(0, 224, 185, 0.7)",
  "--bd-ring-glow": "rgba(0, 224, 185, 0.18)",
  "--bd-star-opacity": "0",
  "--bd-bird": "#052229",
  "--bd-bird-opacity": "0.75",
  "--bd-cloud": "rgba(224, 122, 58, 0.3)",
  "--bd-scrim": "rgba(4, 30, 34, 0.3)",
};

export const BACKDROP_THEMES: Record<SceneId, Record<ThemeMode, BackdropTokens>> = {
  bitcoin: { night: BITCOIN_NIGHT, day: BITCOIN_DAY },
  cardano: { night: CARDANO_NIGHT, day: CARDANO_DAY },
};

export function backdropStyle(scene: SceneId, theme: ThemeMode): CSSProperties {
  return { ...BACKDROP_THEMES[scene][theme], "--bd-horizon": `${HORIZON_PCT}%` } as CSSProperties;
}
