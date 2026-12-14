import { useState, type Ref } from "react";
import { truncateHash } from "../utils/format";
import type { WatchedTx } from "../watch/types";

interface WatchedTxCardProps {
  tx: WatchedTx;
  onDismiss: () => void;
  cardRef?: Ref<HTMLDivElement>;
  /** When false the card is laid out by the parent (e.g. inside a panel) instead of floating. */
  floating?: boolean;
}

const NETWORK_LABEL = { bitcoin: "Bitcoin", cardano: "Cardano" } as const;

export function WatchedTxCard({ tx, onDismiss, cardRef, floating = true }: WatchedTxCardProps) {
  const [copied, setCopied] = useState(false);

  function copyTxid() {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(tx.txid).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  }

  const confirmed = tx.status === "confirmed";
  const confirmationsText = confirmed
    ? `${tx.confirmations.toLocaleString("en-US")} confirmation${tx.confirmations === 1 ? "" : "s"}${
        tx.blockHeight !== null ? ` · block ${tx.blockHeight.toLocaleString("en-US")}` : ""
      }`
    : tx.network === "bitcoin"
      ? "In mempool, awaiting a block"
      : "Submitted, awaiting a block";

  return (
    <div
      ref={cardRef}
      className={floating ? "bsc-watch-card is-floating" : "bsc-watch-card"}
      role="status"
      aria-label={`Watched ${NETWORK_LABEL[tx.network]} transaction`}
    >
      <div className="bsc-watch-head">
        <span className="bsc-watch-kicker">
          <span className="bsc-watch-dot" aria-hidden="true" />
          Watched · {NETWORK_LABEL[tx.network]}
        </span>
        <span className={confirmed ? "bsc-watch-pill is-confirmed" : "bsc-watch-pill is-pending"}>
          {confirmed ? "Confirmed" : "Pending"}
        </span>
        <button type="button" className="bsc-watch-close" onClick={onDismiss} aria-label="Stop watching">
          ×
        </button>
      </div>

      <div className="bsc-watch-txid">
        <code title={tx.txid}>{truncateHash(tx.txid, 8, 8)}</code>
        <button type="button" className="bsc-watch-copy" onClick={copyTxid}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <dl className="bsc-watch-grid">
        <div>
          <dt>{tx.amountLabel}</dt>
          <dd>{tx.amount}</dd>
        </div>
        <div>
          <dt>Fee</dt>
          <dd>
            {tx.fee}
            {tx.feeNote ? <span className="bsc-watch-sub">{tx.feeNote}</span> : null}
          </dd>
        </div>
      </dl>

      <div className="bsc-watch-status">{confirmationsText}</div>
    </div>
  );
}
