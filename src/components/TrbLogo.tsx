export function TrbLogo() {
  return (
    <svg
      className="trb-logo"
      width="34"
      height="34"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="8"
        fill="var(--trb-badge-bg)"
        stroke="var(--trb-badge-border)"
        strokeWidth="1.2"
      />
      {/* Architectural isometric cube mark for The Real Business */}
      <path
        d="M18 7.5L27.5 12.8V23.2L18 28.5L8.5 23.2V12.8L18 7.5Z"
        stroke="#00C9A7"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M18 18.2V28.5M18 18.2L27.5 12.8M18 18.2L8.5 12.8"
        stroke="#76B900"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18.2" r="2.2" fill="#00C9A7" />
    </svg>
  );
}

export function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
    </svg>
  );
}

export function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RefreshIcon({ spinning = false }: { spinning?: boolean }) {
  return (
    <svg
      className={spinning ? "icon-spin" : undefined}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-2.64-6.36" strokeLinecap="round" />
      <path d="M21 3v6h-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
