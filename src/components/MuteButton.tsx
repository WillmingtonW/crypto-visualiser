interface MuteButtonProps {
  muted: boolean;
  onToggle: () => void;
}

function NoteIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 18V6.2L19 4v11.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="6.6" cy="18" r="2.35" fill="currentColor" />
      <circle cx="16.6" cy="15.6" r="2.35" fill="currentColor" />
      {muted ? <path d="M4 4.5L20 19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /> : null}
    </svg>
  );
}

export function MuteButton({ muted, onToggle }: MuteButtonProps) {
  return (
    <button
      type="button"
      className="mute-music"
      onClick={onToggle}
      aria-pressed={muted}
      aria-label={muted ? "Unmute music" : "Mute music"}
      title={muted ? "Unmute music" : "Mute music"}
      data-testid="tab-music-mute"
    >
      <NoteIcon muted={muted} />
    </button>
  );
}
