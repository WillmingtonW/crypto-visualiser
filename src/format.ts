const compactUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 2,
});

const count = new Intl.NumberFormat("en-US");

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const maximumFractionDigits = abs >= 1 ? 2 : abs >= 0.01 ? 4 : 8;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Math.min(2, maximumFractionDigits),
    maximumFractionDigits,
  }).format(value);
}

export function formatCompactUsd(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return compactUsd.format(value);
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return count.format(Math.round(value));
}

export function formatPercent(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatSatVb(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const digits = value >= 10 ? 0 : 2;
  return `${value.toFixed(digits)} sat/vB`;
}

export function formatBtcFromSats(sats: number): string {
  if (!Number.isFinite(sats)) return "—";
  const btc = sats / 1e8;
  return `${btc.toLocaleString("en-US", { maximumFractionDigits: 4 })} BTC`;
}

export function formatVsize(vbytes: number): string {
  if (!Number.isFinite(vbytes)) return "—";
  if (vbytes >= 1_000_000) return `${(vbytes / 1_000_000).toFixed(2)} MvB`;
  if (vbytes >= 1_000) return `${(vbytes / 1_000).toFixed(1)} kvB`;
  return `${Math.round(vbytes)} vB`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} kB`;
  return `${Math.round(bytes)} B`;
}

export function formatTimeAgo(unixSeconds: number, now = Date.now()): string {
  if (!Number.isFinite(unixSeconds)) return "—";
  const delta = Math.max(0, now - unixSeconds * 1000);
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function formatClock(unixMs: number): string {
  if (!Number.isFinite(unixMs)) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(unixMs));
}

export function downsample<T>(points: T[], max: number): T[] {
  if (max < 2 || points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  const sampled: T[] = [];
  for (let index = 0; index < max; index += 1) {
    sampled.push(points[Math.round(index * step)]);
  }
  return sampled;
}

export function priceChange(points: [number, number][]): number | null {
  if (points.length < 2) return null;
  const first = points[0][1];
  const last = points[points.length - 1][1];
  if (!Number.isFinite(first) || !Number.isFinite(last) || first === 0) return null;
  return ((last - first) / first) * 100;
}
