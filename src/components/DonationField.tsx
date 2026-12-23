import { useState } from "react";
import { DONATION_IMPACT_LABEL, useDonationImpact } from "../config/donationImpact";
import type { SupportNetworkConfig } from "../config/support";

export function DonationField({
  support,
  compact = false,
}: {
  support: SupportNetworkConfig;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const { trigger } = useDonationImpact();

  function copyAddress() {
    trigger();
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
      <div className="donation-actions">
        <button type="button" className="donation-copy" onClick={copyAddress}>
          {copied ? "Copied" : "Copy"}
        </button>
        <button
          type="button"
          className="donation-impact"
          data-testid={`donation-impact-${support.network}`}
          onClick={trigger}
        >
          {DONATION_IMPACT_LABEL}
        </button>
      </div>
    </section>
  );
}
