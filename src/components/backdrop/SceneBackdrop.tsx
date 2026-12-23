import { lazy, Suspense } from "react";
import type { ThemeMode } from "../../data/types";
import { Birds } from "./Birds";
import { backdropStyle, type SceneId } from "./themes";
import "./backdrop.css";

const CityDistrict = lazy(() => import("./CityDistrict").then(m => ({ default: m.CityDistrict })));
const NewYorkScene = lazy(() => import("./NewYorkScene").then(m => ({ default: m.NewYorkScene })));
const OuroborosScene = lazy(() => import("./OuroborosScene").then(m => ({ default: m.OuroborosScene })));
const OuroborosForeground = lazy(() => import("./OuroborosScene").then(m => ({ default: m.OuroborosForeground })));

interface SceneProps {
  scene: SceneId;
  theme: ThemeMode;
}

/** Scenery behind the canvas: sky, sun, layered SVG silhouettes, birds and a readability scrim. */
export function SceneBackdrop({ scene, theme }: SceneProps) {
  return (
    <div className="bd-root" data-scene={scene} data-mode={theme} style={backdropStyle(scene, theme)} aria-hidden="true">
      <div className="bd-sky" />
      <div className="bd-sun" />
      <Suspense fallback={null}>
        {scene === "bitcoin" ? <><NewYorkScene /><CityDistrict /></> : <OuroborosScene />}
      </Suspense>
      <div className="bd-glimmer" />
      <Birds scene={scene} />
      <div className="bd-scrim" />
    </div>
  );
}

/** Monoliths in the lower corners of the Ouroboros tab, drawn above the canvas but never interactive. The Bitcoin tab has no foreground layer. */
export function SceneForeground({ scene, theme }: SceneProps) {
  if (scene === "bitcoin") return null;
  return (
    <div className="bd-fore-root" data-scene={scene} data-mode={theme} style={backdropStyle(scene, theme)} aria-hidden="true">
      <Suspense fallback={null}><OuroborosForeground /></Suspense>
    </div>
  );
}
