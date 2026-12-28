import { useEffect } from "react";
import { useSetDonationSighting } from "../config/incomingDonation";
import type { SupportNetworkConfig } from "../config/support";
import { donationPollMs, pollIncomingDonation, type DonationScratch } from "../watch/donationDetect";

/** Watch the revealed donation address for a new incoming payment. Never synthesises one. */
export function useIncomingDonation(support: SupportNetworkConfig, enabled: boolean): void {
  const setSighting = useSetDonationSighting();

  useEffect(() => {
    if (!enabled) {
      setSighting(null);
      return;
    }
    const controller = new AbortController();
    const scratch: DonationScratch = {};
    let timer = 0;
    let disposed = false;

    const run = async () => {
      try {
        const next = await pollIncomingDonation(support, controller.signal, scratch);
        if (disposed || controller.signal.aborted) return;
        setSighting(next);
      } catch {
        // Keep watching. A failed lookup is not a donation.
      }
    };

    void run();
    timer = window.setInterval(() => { void run(); }, donationPollMs(support.network));
    return () => {
      disposed = true;
      controller.abort();
      window.clearInterval(timer);
      setSighting(null);
    };
  }, [enabled, support, setSighting]);
}
