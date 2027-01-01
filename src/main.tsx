import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { DemoModeProvider } from "./config/demoMode";
import { IncomingDonationProvider } from "./config/incomingDonation";
import "./styles/tokens.css";
import "./styles/campus.css";
import "./styles/live.css";
import "./styles/musicCredit.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root mount element #root was not found");
}

createRoot(container).render(
  <StrictMode>
    <DemoModeProvider>
      <IncomingDonationProvider>
        <App />
      </IncomingDonationProvider>
    </DemoModeProvider>
  </StrictMode>,
);
