import type { ThemeMode } from "../../data/types";
import { Birds } from "./Birds";
import { NewYorkForeground, NewYorkScene } from "./NewYorkScene";
import { OuroborosForeground, OuroborosScene } from "./OuroborosScene";
import { backdropStyle, type SceneId } from "./themes";
import "./backdrop.css";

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
      {scene === "bitcoin" ? <NewYorkScene /> : <OuroborosScene />}
      <div className="bd-glimmer" />
      <Birds scene={scene} />
      <div className="bd-scrim" />
    </div>
  );
}

/** Small, sparse silhouettes in the lower corners, drawn above the canvas but never interactive. */
export function SceneForeground({ scene, theme }: SceneProps) {
  return (
    <div className="bd-fore-root" data-scene={scene} data-mode={theme} style={backdropStyle(scene, theme)} aria-hidden="true">
      {scene === "bitcoin" ? <NewYorkForeground /> : <OuroborosForeground />}
    </div>
  );
}
