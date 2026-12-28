import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { SupportNetworkId } from "./support";

export const DONATION_PENDING_COPY =
  "Your transaction will appear as soon as the network begins to process it.";

export interface IncomingDonation {
  network: SupportNetworkId;
  txid: string;
  status: "pending" | "confirmed";
  blockHeight: number | null;
  /** Bittensor subnet id when the chain record names one; null highlights the hub. */
  netuid: number | null;
}

interface IncomingDonationValue {
  sighting: IncomingDonation | null;
  placed: boolean;
  setSighting: (next: IncomingDonation | null) => void;
  setPlaced: (next: boolean) => void;
}

const IncomingDonationContext = createContext<IncomingDonationValue>({
  sighting: null,
  placed: false,
  setSighting: () => {},
  setPlaced: () => {},
});

export function IncomingDonationProvider({ children }: { children: ReactNode }) {
  const [sighting, setSightingState] = useState<IncomingDonation | null>(null);
  const [placed, setPlaced] = useState(false);
  const value = useMemo<IncomingDonationValue>(
    () => ({
      sighting,
      placed,
      setSighting: (next) => {
        setSightingState((current) => {
          if (current?.txid === next?.txid && current?.status === next?.status && current?.blockHeight === next?.blockHeight) {
            return current;
          }
          setPlaced(false);
          return next;
        });
      },
      setPlaced,
    }),
    [sighting, placed],
  );
  return <IncomingDonationContext.Provider value={value}>{children}</IncomingDonationContext.Provider>;
}

export function useDonationSighting(): IncomingDonation | null {
  return useContext(IncomingDonationContext).sighting;
}

export function useDonationPlacement(): { placed: boolean; setPlaced: (next: boolean) => void } {
  const { placed, setPlaced } = useContext(IncomingDonationContext);
  return { placed, setPlaced };
}

export function useSetDonationSighting(): (next: IncomingDonation | null) => void {
  return useContext(IncomingDonationContext).setSighting;
}
