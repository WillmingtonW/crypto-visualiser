import { useState } from "react";
import { isPlaceholderAddress, type SupportNetworkConfig } from "../config/support";

export function DonationField({
  support,
  compact = false,
}: {
  support: SupportNetworkConfig;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const placeholder = isPlaceholderAddress(support.address);

  function copyAddress() {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(support.address).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <section className={compact ? "donation-field is-compact" : "donation-field"} aria-label={`${support.ticker} donation address`}>
      <div className="donation-head">
        <h2>Donation address</h2>
        <span>{support.networkLabel}</span>
      </div>
      <code className="donation-address" data-testid={`donation-${support.network}`}>
        {support.address}
      </code>
      <button type="button" className="donation-copy" onClick={copyAddress}>
        {copied ? "Copied" : "Copy"}
      </button>
      {placeholder ? (
        <p className="donation-warn">Placeholder until a real address is set in src/config/support.ts.</p>
      ) : null}
    </section>
  );
}
