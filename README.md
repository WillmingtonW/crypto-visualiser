# Crypto Visualiser

Crypto Visualiser for **The Real Business (TRB)** starts on Bittensor. Select a tab or use the arrow keys in the tab bar to change networks. Only the selected scene loads and runs. Switching away stops its animation, data and watch sessions. Live controls reflect the current network only.

## Bittensor — Research Campus (demo)

Eight simulated subnet labs surround the TAO hub. Larger, taller labs with brighter edge lighting indicate higher relative performance: green is high (90–100), teal is steady (65–89), and copper is low (below 65). Hover or focus a lab to inspect its score, rank and emission share. Select it to pin the card, or select the hub for network status. Escape, a second selection or clicking the ground closes the card. Scores, emission shares and network status are illustrative, not live measurements. No wallet or API is used.

Use the zoom controls and drag the enlarged map to look around. The pause button stops walking, network pulses and hub motion; reduced-motion users start paused. The campus uses a cached architectural canvas and a separate motion canvas capped near 30 fps. Switching tabs unmounts both and cancels animation.

## Ethereum - Beacon Hub (demo)

Eight execution labs surround the consensus tower. Scores change locally every six seconds. Larger labs and brighter edges represent higher relative activity: green is high (82–100), teal is steady (50–81), and copper is low (0–49). Hover or focus to inspect a lab or the tower. Click or tap to pin, then select it again, click the ground, close the card or press Escape to dismiss it. No Ethereum API, wallet or live measurements are involved.

Triangular paving lights in sequence, nodes drift outward from the plaza mesh, and a folded ridge undulates beyond the ring road. These ambient effects share the scene clock with the traffic and logo. Pause freezes the whole demo; reduced-motion users start paused.

Logo: [Ethereum logo 2014](https://commons.wikimedia.org/wiki/File:Ethereum_logo_2014.svg), Ethereum Foundation, [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). The [original SVG from Wikimedia Commons](https://upload.wikimedia.org/wikipedia/commons/0/05/Ethereum_logo_2014.svg) is preserved in `public/ethereum.svg`. The Beacon adapts its vertices and split facets into a shaded 3D sculpture that spins about its vertical axis once every 32 seconds on a fixed pedestal inside the tower.

## Midnight — Night District (demo)

Select a building or the central plaza to clear precipitation and inspect its data. The demo generates local snapshots and supports manual refresh. The Night mark appears only when its plaza is uncovered.

## Bitcoin Settlement City

Confirmed Bitcoin blocks rise as industrial towers along an axonometric city district—with the newest blocks closest to the camera—while unconfirmed mempool transactions roll along a dual-lane highway as cargo trucks queuing at the Settlement Gate.

All live network telemetry streams directly from the public [mempool.space](https://mempool.space) REST and WebSocket APIs with zero API keys, wallets, or secrets.

## Ouroboros City (Cardano Tab)

A ring of geometric, circuit-faced buildings around an open plaza. The ten most recent Cardano blocks fill the ring (`height mod 10`); each new block replaces the oldest, a self-sustaining loop. The ring turns slowly, and an epoch-progress arc and marker show how far the current 5-day epoch has run. Cardano blue (`#0033AD`) is used only for verification seals and selected-building edges.

Data sources (public, no API keys):

- **Koios** (`https://api.koios.rest/api/v1`): `tip`, `epoch_info`, `blocks`, `totals`, pool list. Koios sends no CORS headers on GET responses, so the Vite dev and preview servers proxy it at `/koios` (`vite.config.ts`).
- **Blockchair** (`https://api.blockchair.com/cardano`): keyless and CORS-enabled. Used automatically when the `/koios` proxy is unavailable (static hosting) and for transaction and address lookups. Keyless quota is roughly 30 requests per minute, so responses are cached.

Cardano has no public mempool feed, so a watched transaction appears once a block includes it, then a copper marker orbits the ring and lands on that block's building.

## Watch a real transaction and support (Bitcoin and Cardano)

The footer holds a discreet **Watch & support** control. Paste a txid or address to watch it (Bitcoin: mempool.space REST and WebSocket; Cardano: see above). The watched transaction is a Bright Copper (`#E07A3A`) truck or ring marker with a floating data card, and settles back into the city after confirmation. Voluntary support addresses (placeholders) live in `src/config/support.ts`.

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
