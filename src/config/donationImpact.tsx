import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export const DONATION_IMPACT_MS = 6500;
export const DONATION_IMPACT_LABEL = "See your donation impact the network";

export const DONATION_GLOW = {
  bitcoin: "#F7931A",
  ethereum: "#87CEEB",
  cardano: "#001F6B",
  midnight: "#A855F7",
  bittensor: "#FFFFFF",
} as const;

interface DonationImpactValue {
  seq: number;
  trigger: () => void;
}

const DonationImpactContext = createContext<DonationImpactValue>({
  seq: 0,
  trigger: () => {},
});

export function DonationImpactProvider({ children }: { children: ReactNode }) {
  const [seq, setSeq] = useState(0);
  const value = useMemo<DonationImpactValue>(
    () => ({ seq, trigger: () => setSeq((current) => current + 1) }),
    [seq],
  );
  return <DonationImpactContext.Provider value={value}>{children}</DonationImpactContext.Provider>;
}

export function useDonationImpact(): DonationImpactValue {
  return useContext(DonationImpactContext);
}

/** Starts a local clock when this tab's donation action fires. Ignores leftover seq from other tabs. */
export function useDonationImpactClock(): number | null {
  const { seq } = useDonationImpact();
  const seen = useRef(seq);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  useEffect(() => {
    if (seq === seen.current) return;
    seen.current = seq;
    setStartedAt(performance.now());
    const timer = window.setTimeout(() => setStartedAt(null), DONATION_IMPACT_MS);
    return () => window.clearTimeout(timer);
  }, [seq]);

  return startedAt;
}

export function donationImpactProgress(startedAt: number | null, now: number): number {
  if (startedAt === null) return 0;
  return Math.min(1, Math.max(0, (now - startedAt) / DONATION_IMPACT_MS));
}
