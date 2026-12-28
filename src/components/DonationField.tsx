import { useState } from "react";
import { DONATION_IMPACT_LABEL } from "../config/donationImpact";
import { DONATION_PENDING_COPY, useDonationPlacement, useDonationSighting } from "../config/incomingDonation";
import type { SupportNetworkConfig } from "../config/support";
import { useIncomingDonation } from "../hooks/useIncomingDonation";

export function DonationField({
  support,
  compact = false,
}: {
  support: SupportNetworkConfig;
  compact?: boolean;
}) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  useIncomingDonation(support, revealed);
  const sighting = useDonationSighting();
  const { placed } = useDonationPlacement();
  const pending = revealed && sighting?.network === support.network && !placed;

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
      {revealed ? (
        <>
          <code className="donation-address" data-testid={`donation-${support.network}`}>
            {support.address}
          </code>
          <div className="donation-actions">
            <button type="button" className="donation-copy" onClick={copyAddress}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          {pending ? (
            <p className="donation-pending" role="status" data-testid={`donation-pending-${support.network}`}>
              {DONATION_PENDING_COPY}
            </p>
          ) : null}
        </>
      ) : (
        <div className="donation-actions">
          <button
            type="button"
            className="donation-impact"
            data-testid={`donation-impact-${support.network}`}
            onClick={() => setRevealed(true)}
          >
            {DONATION_IMPACT_LABEL}
          </button>
        </div>
      )}
    </section>
  );
}
