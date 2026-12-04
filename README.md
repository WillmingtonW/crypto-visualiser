# Crypto Visualiser

Live network visualiser shell built for **The Real Business (TRB)**, designed to host multiple crypto visualisers under top-level tabs—launching with **Bitcoin Settlement City** as the active mainnet view.

## Bitcoin Settlement City (Active Tab)

Confirmed Bitcoin blocks rise as industrial towers along an axonometric city district—with the newest blocks closest to the camera—while unconfirmed mempool transactions roll along a dual-lane highway as cargo trucks queuing at the Settlement Gate.

All live network telemetry streams directly from the public [mempool.space](https://mempool.space) REST and WebSocket APIs with zero API keys, wallets, or secrets.

## Data-to-Visual Mapping

- **Industrial Block Towers (`src/city/mapping.ts`)**:
  - **Height & Setbacks**: scale with block size (`size`) and total fee revenue (`extras.totalFees`).
  - **Window Density**: scales with transaction count (`txCount`).
  - **Accent Lighting**: Bitcoin orange (`#F7931A`) is reserved strictly for the Chain Tip crown & Settlement Gate; copper (`#E07A3A`) marks high-fee blocks; NVIDIA green (`#76B900`) highlights high-throughput blocks; TRB teal (`#00C9A7`) lights standard confirmed blocks.
  - **Construction Rise**: newly mined blocks rise smoothly over ~1.8s with an illuminated scan ring and sequential floor illumination.
- **Mempool Highway & Settlement Gate (`src/city/truckSim.ts`)**:
  - Truck fleet volume, queue density, and fee-tier stripes (`express`, `standard`, `economy`) reflect live mempool virtual size (`vsize`), queued transaction count, and recommended fee tiers.
  - Front trucks accelerate through the Settlement Gate and clear when new blocks confirm.
- **Interactive Controls**:
  - Hover any tower to lift it and open a floating block data card.
  - Click any tower to pin it in the right-hand **Block Inspector**.
  - Toggle **Day / Night** lighting or trigger a live **Refresh** from the header.

## Develop

Requires Node.js 22.

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`.

## Checks

```bash
npm test
npm run typecheck
npm run build
```
