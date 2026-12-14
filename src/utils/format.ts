const intFormatter = new Intl.NumberFormat("en-US");

export function formatHeight(height: number): string {
  if (!Number.isFinite(height)) return "—";
  return `#${intFormatter.format(Math.round(height))}`;
}

export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return intFormatter.format(Math.round(value));
}

export function formatSatVb(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (value >= 10) return `${Math.round(value)} sat/vB`;
  if (value >= 1) return `${value.toFixed(1)} sat/vB`;
  return `${value.toFixed(2)} sat/vB`;
}

export function formatSatVbShort(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (value >= 10) return `${Math.round(value)}`;
  return value.toFixed(1);
}

export function formatBtcFromSats(sats: number | null | undefined): string {
  if (sats == null || !Number.isFinite(sats)) return "—";
  const btc = sats / 1e8;
  const digits = btc >= 1 ? 3 : 4;
  return `${btc.toLocaleString("en-US", {
    minimumFractionDigits: Math.min(2, digits),
    maximumFractionDigits: digits,
  })} BTC`;
}

export function formatBytesMb(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return "—";
  return `${(bytes / 1_000_000).toFixed(2)} MB`;
}

export function formatWeightMwu(weight: number | null | undefined): string {
  if (weight == null || !Number.isFinite(weight)) return "—";
  return `${(weight / 1_000_000).toFixed(2)} MWU`;
}

export function formatVsize(vbytes: number | null | undefined): string {
  if (vbytes == null || !Number.isFinite(vbytes)) return "—";
  if (vbytes >= 1_000_000) return `${(vbytes / 1_000_000).toFixed(2)} MvB`;
  if (vbytes >= 1_000) return `${(vbytes / 1_000).toFixed(1)} kvB`;
  return `${Math.round(vbytes)} vB`;
}

export function formatTimeAgo(unixSeconds: number, nowMs = Date.now()): string {
  if (!Number.isFinite(unixSeconds)) return "—";
  const diffSec = Math.max(0, Math.floor((nowMs - unixSeconds * 1000) / 1000));
  if (diffSec < 45) return "just now";
  const minutes = Math.floor(diffSec / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function formatUtcTime(unixSeconds: number): string {
  if (!Number.isFinite(unixSeconds)) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC",
  }).format(new Date(unixSeconds * 1000)) + " UTC";
}

export function truncateHash(hash: string, head = 8, tail = 8): string {
  if (!hash) return "—";
  if (hash.length <= head + tail + 3) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function formatBtcExact(sats: number | null | undefined, signed = false): string {
  if (sats == null || !Number.isFinite(sats)) return "—";
  const sign = sats < 0 ? "-" : signed && sats > 0 ? "+" : "";
  const abs = Math.abs(sats) / 1e8;
  const trimmed = abs.toFixed(8).replace(/(\.\d{4}\d*?)0+$/, "$1");
  return `${sign}${trimmed} BTC`;
}

export function formatAdaFromLovelace(lovelace: number | null | undefined, signed = false): string {
  if (lovelace == null || !Number.isFinite(lovelace)) return "—";
  const sign = lovelace < 0 ? "-" : signed && lovelace > 0 ? "+" : "";
  const abs = Math.abs(lovelace) / 1e6;
  const digits = abs >= 1000 ? 0 : abs >= 1 ? 2 : 6;
  return `${sign}${abs.toLocaleString("en-US", {
    minimumFractionDigits: Math.min(2, digits),
    maximumFractionDigits: digits,
  })} ₳`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return "—";
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} kB`;
  return `${Math.round(bytes)} B`;
}
