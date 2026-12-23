import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface DemoModeValue {
  demo: boolean;
  setDemo: (next: boolean) => void;
  toggle: () => void;
}

const DemoModeContext = createContext<DemoModeValue>({
  demo: false,
  setDemo: () => {},
  toggle: () => {},
});

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const [demo, setDemo] = useState(false);
  const value = useMemo<DemoModeValue>(
    () => ({ demo, setDemo, toggle: () => setDemo((current) => !current) }),
    [demo],
  );
  return <DemoModeContext.Provider value={value}>{children}</DemoModeContext.Provider>;
}

export function useDemoMode(): DemoModeValue {
  return useContext(DemoModeContext);
}
