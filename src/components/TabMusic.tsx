import { useEffect, useRef, useState } from "react";
import { TAB_MUSIC_VOLUME, TAB_TRACKS } from "../audio/tabMusic";
import type { Network } from "../config/perf";

interface TabMusicProps {
  networkId: Network["id"];
  muted: boolean;
}

export function TabMusic({ networkId, muted }: TabMusicProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const mutedRef = useRef(muted);
  const [needsGesture, setNeedsGesture] = useState(false);
  const src = TAB_TRACKS[networkId];
  mutedRef.current = muted;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = TAB_MUSIC_VOLUME;
    audio.loop = true;
    audio.muted = mutedRef.current;
    if (audio.getAttribute("src") !== src) {
      audio.src = src;
      audio.load();
    }
    const play = audio.play();
    void play?.then(() => setNeedsGesture(false)).catch(() => setNeedsGesture(true));
  }, [src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted;
    audio.volume = TAB_MUSIC_VOLUME;
  }, [muted]);

  useEffect(() => {
    if (!needsGesture) return;
    const unlock = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.volume = TAB_MUSIC_VOLUME;
      audio.muted = mutedRef.current;
      void audio.play().then(() => setNeedsGesture(false)).catch(() => {});
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [needsGesture]);

  return (
    <audio
      ref={audioRef}
      loop
      preload="auto"
      data-testid="tab-music"
      data-track={src}
      data-volume={String(TAB_MUSIC_VOLUME)}
      data-muted={muted ? "true" : "false"}
      data-needs-gesture={needsGesture ? "true" : "false"}
    />
  );
}
