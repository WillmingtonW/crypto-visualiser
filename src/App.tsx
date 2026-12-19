import { useState } from "react";
import { TrbLogo } from "./components/TrbLogo";
import { campus, networks, type Network } from "./config/perf";
import { BittensorView } from "./views/BittensorView";

export function NetworkPanel({ active }: { active: Network }) {
  return (
    <main role="tabpanel" id={`view-panel-${active.id}`} aria-labelledby={`view-tab-${active.id}`}>
      {active === campus ? <BittensorView /> : <p role="status">Disabled for performance testing</p>}
    </main>
  );
}

export function App() {
  const [active, select] = useState<Network>(campus);

  return (
    <div className="visualiser">
      <header>
        <div className="brand"><TrbLogo /> Crypto Visualiser</div>
        <nav role="tablist" aria-label="Network visualisers">
          {networks.map((network, index) => (
            <button key={network.id} role="tab" title={network.scene}
              id={`view-tab-${network.id}`} aria-controls={`view-panel-${network.id}`}
              aria-selected={active === network} tabIndex={active === network ? 0 : -1}
              onClick={() => select(network)}
              onKeyDown={(event) => {
                const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (!step) return;
                const next = networks[(index + step + networks.length) % networks.length];
                select(next);
                document.getElementById(`view-tab-${next.id}`)?.focus();
              }}>
              {network.name}
            </button>
          ))}
        </nav>
        <span className="demo-mode"><i />Demo mode</span>
      </header>
      <NetworkPanel active={active} />
    </div>
  );
}
