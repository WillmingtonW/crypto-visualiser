import type { FeedMode } from "../hooks/usePolledFeed";

export function FeedStatus({
  mode,
  source,
  error,
  detail,
}: {
  mode: FeedMode | "rest" | "live";
  source: string;
  error?: string | null;
  detail?: string | null;
}) {
  const live = mode === "live" || mode === "rest";
  const label = mode === "connecting" ? "Connecting" : mode === "error" ? "Demo fallback" : live ? "Live" : "Demo";
  return (
    <section className={`feed-status is-${live ? "live" : mode === "connecting" ? "connecting" : "demo"}`} role="status" data-testid="feed-status">
      <div className="feed-status-row">
        <i aria-hidden="true" />
        <strong>{label}</strong>
        <span>{source}</span>
      </div>
      {detail ? <p>{detail}</p> : null}
      {error && !live ? <p>{error}</p> : null}
    </section>
  );
}
