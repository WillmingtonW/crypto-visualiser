# crypto-visualiser

Public crypto visualiser. It is a front-end only app: market data comes from the [CoinGecko](https://www.coingecko.com) keyless API, and Bitcoin mempool and block data come from the [mempool.space](https://mempool.space) public API. There are no wallets, private keys, or API secrets.

## Tabs

- **Markets** — top coins by market cap, with a filter. Choosing a coin opens its chart.
- **Chart** — USD price history for 1, 7, or 30 days.
- **Mempool** — recommended fees, queued transactions, and projected blocks.
- **Blocks** — recently mined Bitcoin blocks.

CoinGecko's keyless API only allows a handful of calls per minute. Responses are cached for a minute, and each tab loads when you open it.

## Develop

Requires Node.js 22.

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:5173

```bash
npm test
npm run typecheck
npm run build
```
