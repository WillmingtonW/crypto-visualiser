import { useDemoMode } from "../config/demoMode";

export function DemoModeToggle() {
  const { demo, toggle } = useDemoMode();
  return (
    <button
      type="button"
      className={demo ? "demo-mode is-demo" : "demo-mode is-live"}
      onClick={toggle}
      aria-pressed={demo}
      title={demo ? "Demo mode is on. Click to use live public data." : "Live mode. Click to force Demo mode."}
      data-testid="demo-mode-toggle"
    >
      <i />
      {demo ? "Demo mode" : "Live mode"}
    </button>
  );
}
