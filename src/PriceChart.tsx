import { downsample, formatClock, formatPercent, formatUsd, priceChange } from "./format";

interface PriceChartProps {
  points: [number, number][];
}

export function PriceChart({ points }: PriceChartProps) {
  const series = downsample(points, 160);
  if (series.length < 2) {
    return <p className="message-copy">Not enough prices to draw this range.</p>;
  }

  const width = 760;
  const height = 280;
  const padX = 8;
  const padY = 18;
  const prices = series.map((point) => point[1]);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const change = priceChange(series);
  const rising = (change ?? 0) >= 0;

  const coords = series.map((point, index) => {
    const x = padX + (index / (series.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (point[1] - min) / span) * (height - padY * 2);
    return [x, y] as const;
  });

  const line = coords
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");
  const last = coords[coords.length - 1];
  const area = `${line} L${last[0].toFixed(2)},${height - padY} L${coords[0][0].toFixed(2)},${height - padY} Z`;

  return (
    <figure className="chart">
      <figcaption>
        <span className={rising ? "up" : "down"}>{formatPercent(change)}</span>
        <span>
          {formatUsd(min)} – {formatUsd(max)}
        </span>
        <span>
          {formatClock(series[0][0])} – {formatClock(series[series.length - 1][0])} UTC
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Price chart">
        <path className="chart-area" d={area} />
        <path className={rising ? "chart-line up" : "chart-line down"} d={line} />
      </svg>
    </figure>
  );
}
