import { useMemo, useState } from "react";
import { getBlocks, getMarkets, getPriceChart, loadMarketBoard, loadMempoolBoard } from "./api";
import {
  formatBtcFromSats,
  formatBytes,
  formatCompactUsd,
  formatCount,
  formatPercent,
  formatSatVb,
  formatTimeAgo,
  formatUsd,
  formatVsize,
} from "./format";
import { PriceChart } from "./PriceChart";
import type { MarketCoin } from "./types";
import { useAsync } from "./useAsync";

interface RefreshProps {
  refreshKey: number;
  onRetry: () => void;
}

function Loading({ label }: { label: string }) {
  return (
    <p className="message" role="status">
      {label}
    </p>
  );
}

function Failure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="message" role="alert">
      <p>{message}</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function MarketsPanel({
  refreshKey,
  onRetry,
  onOpenCoin,
}: RefreshProps & { onOpenCoin: (coinId: string) => void }) {
  const board = useAsync(() => loadMarketBoard(), [refreshKey]);
  const [query, setQuery] = useState("");

  const coins = useMemo(() => {
    if (board.status !== "ready") return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return board.data.coins;
    return board.data.coins.filter((coin) =>
      `${coin.name} ${coin.symbol}`.toLowerCase().includes(needle),
    );
  }, [board, query]);

  if (board.status === "loading") return <Loading label="Loading market data from CoinGecko." />;
  if (board.status === "error") return <Failure message={board.message} onRetry={onRetry} />;

  const stats = board.data.global;

  return (
    <div className="stack">
      {stats ? (
        <section className="stats" aria-label="Market summary">
          <Stat label="Market cap" value={formatCompactUsd(stats.total_market_cap.usd)} />
          <Stat
            label="24h change"
            value={formatPercent(stats.market_cap_change_percentage_24h_usd)}
            tone={stats.market_cap_change_percentage_24h_usd >= 0 ? "up" : "down"}
          />
          <Stat label="BTC dominance" value={formatPercent(stats.market_cap_percentage.btc).replace("+", "")} />
          <Stat label="24h volume" value={formatCompactUsd(stats.total_volume.usd)} />
        </section>
      ) : (
        <p className="note">Global totals are unavailable right now. Coin prices are still live.</p>
      )}

      <label className="filter">
        <span>Filter</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name or symbol"
          aria-label="Filter coins"
        />
      </label>

      <div className="table-wrap">
        <table className="markets">
          <caption>Top coins by market cap</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Coin</th>
              <th scope="col">Price</th>
              <th scope="col">24h</th>
              <th className="wide" scope="col">Market cap</th>
              <th className="wide" scope="col">Volume</th>
            </tr>
          </thead>
          <tbody>
            {coins.length === 0 ? (
              <tr>
                <td colSpan={6}>No coins match that filter.</td>
              </tr>
            ) : (
              coins.map((coin) => <CoinRow key={coin.id} coin={coin} onOpen={onOpenCoin} />)
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CoinRow({ coin, onOpen }: { coin: MarketCoin; onOpen: (coinId: string) => void }) {
  const change = coin.price_change_percentage_24h;
  return (
    <tr>
      <td>{coin.market_cap_rank}</td>
      <td>
        <button type="button" className="coin" onClick={() => onOpen(coin.id)}>
          <img src={coin.image} alt="" width={28} height={28} />
          <span>
            <strong>{coin.name}</strong>
            <small>{coin.symbol.toUpperCase()}</small>
          </span>
        </button>
      </td>
      <td>{formatUsd(coin.current_price)}</td>
      <td className={change == null ? undefined : change >= 0 ? "up" : "down"}>{formatPercent(change)}</td>
      <td className="wide">{formatCompactUsd(coin.market_cap)}</td>
      <td className="wide">{formatCompactUsd(coin.total_volume)}</td>
    </tr>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <article className="stat">
      <p>{label}</p>
      <strong className={tone}>{value}</strong>
    </article>
  );
}

const RANGES = [
  { days: 1, label: "1D" },
  { days: 7, label: "7D" },
  { days: 30, label: "30D" },
] as const;

export function ChartPanel({
  refreshKey,
  onRetry,
  coinId,
  onCoinId,
}: RefreshProps & { coinId: string; onCoinId: (coinId: string) => void }) {
  const [days, setDays] = useState<(typeof RANGES)[number]["days"]>(7);
  const markets = useAsync(() => getMarkets(), [refreshKey]);
  const chart = useAsync(() => getPriceChart(coinId, days), [coinId, days, refreshKey]);
  const coins = markets.status === "ready" ? markets.data : [];
  const selected = coins.find((coin) => coin.id === coinId);

  return (
    <div className="stack">
      <div className="chart-controls">
        <label>
          Coin
          <select
            aria-label="Coin"
            value={coinId}
            onChange={(event) => onCoinId(event.target.value)}
          >
            {coins.length === 0 ? <option value={coinId}>{coinId}</option> : null}
            {coins.map((coin) => (
              <option key={coin.id} value={coin.id}>
                {coin.name}
              </option>
            ))}
          </select>
        </label>
        <div className="segment" role="group" aria-label="Chart range">
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              aria-pressed={days === range.days}
              onClick={() => setDays(range.days)}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <header className="chart-heading">
        <h2>{selected?.name ?? coinId}</h2>
        {selected ? <p>{formatUsd(selected.current_price)}</p> : null}
      </header>

      {chart.status === "loading" ? <Loading label="Loading price history from CoinGecko." /> : null}
      {chart.status === "error" ? <Failure message={chart.message} onRetry={onRetry} /> : null}
      {chart.status === "ready" ? <PriceChart points={chart.data.prices} /> : null}
    </div>
  );
}

export function MempoolPanel({ refreshKey, onRetry }: RefreshProps) {
  const board = useAsync(() => loadMempoolBoard(), [refreshKey]);
  if (board.status === "loading") return <Loading label="Loading mempool data from mempool.space." />;
  if (board.status === "error") return <Failure message={board.message} onRetry={onRetry} />;

  const { fees, mempool, projected, tipHeight } = board.data;
  const histogram = mempool.fee_histogram.slice(0, 12);
  const peak = Math.max(...histogram.map((bucket) => bucket[1]), 1);
  const feeCards = [
    ["Next block", fees.fastestFee],
    ["Half hour", fees.halfHourFee],
    ["Hour", fees.hourFee],
    ["Economy", fees.economyFee],
    ["Minimum", fees.minimumFee],
  ] as const;

  return (
    <div className="stack">
      <section className="stats" aria-label="Mempool summary">
        <Stat label="Tip height" value={formatCount(tipHeight)} />
        <Stat label="Transactions" value={formatCount(mempool.count)} />
        <Stat label="Virtual size" value={formatVsize(mempool.vsize)} />
        <Stat label="Total fees" value={formatBtcFromSats(mempool.total_fee)} />
      </section>

      <section>
        <h2>Recommended fees</h2>
        <div className="fee-row">
          {feeCards.map(([label, value]) => (
            <article key={label} className="fee">
              <p>{label}</p>
              <strong>{formatSatVb(value)}</strong>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2>Highest fee buckets</h2>
        <ul className="histogram">
          {histogram.map(([rate, vsize]) => (
            <li key={`${rate}-${vsize}`}>
              <span>{formatSatVb(rate)}</span>
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${Math.max(4, (vsize / peak) * 100)}%` }} />
              </span>
              <span>{formatVsize(vsize)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Projected blocks</h2>
        <div className="projected">
          {projected.map((block, index) => (
            <article key={`${block.nTx}-${block.medianFee}-${index}`}>
              <p>+{index + 1}</p>
              <strong>{formatSatVb(block.medianFee)}</strong>
              <span>{formatCount(block.nTx)} tx</span>
              <span>{formatBtcFromSats(block.totalFees)}</span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function BlocksPanel({ refreshKey, onRetry }: RefreshProps) {
  const blocks = useAsync(() => getBlocks(), [refreshKey]);
  if (blocks.status === "loading") return <Loading label="Loading recent blocks from mempool.space." />;
  if (blocks.status === "error") return <Failure message={blocks.message} onRetry={onRetry} />;

  return (
    <div className="table-wrap">
      <table className="blocks">
        <caption>Recently mined blocks</caption>
        <thead>
          <tr>
            <th scope="col">Height</th>
            <th scope="col">Age</th>
            <th scope="col">Pool</th>
            <th scope="col">Txs</th>
            <th className="wide" scope="col">Size</th>
            <th className="wide" scope="col">Median fee</th>
            <th className="wide" scope="col">Fees</th>
          </tr>
        </thead>
        <tbody>
          {blocks.data.map((block) => (
            <tr key={block.id}>
              <td>{formatCount(block.height)}</td>
              <td>{formatTimeAgo(block.timestamp)}</td>
              <td>{block.extras?.pool?.name ?? "Unknown"}</td>
              <td>{formatCount(block.tx_count)}</td>
              <td className="wide">{formatBytes(block.size)}</td>
              <td className="wide">{block.extras?.medianFee == null ? "—" : formatSatVb(block.extras.medianFee)}</td>
              <td className="wide">{block.extras?.totalFees == null ? "—" : formatBtcFromSats(block.extras.totalFees)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
