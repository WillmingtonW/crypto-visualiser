import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  isPlaceholderAddress,
  qrPayload,
  type SupportNetworkConfig,
} from "../config/support";
import type { WatchController } from "../watch/types";
import { QrCode } from "./QrCode";

interface SupportFooterProps {
  support: SupportNetworkConfig;
  watch: WatchController;
  watchPlaceholder: string;
  watchBlurb: string;
}

export function SupportFooter({ support, watch, watchPlaceholder, watchBlurb }: SupportFooterProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState(false);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const placeholder = isPlaceholderAddress(support.address);
  const watching = watch.phase !== "idle";

  function submit(event: FormEvent) {
    event.preventDefault();
    watch.start(input);
  }

  function copyAddress() {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(support.address).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  }

  const statusText =
    watch.message ??
    (watch.phase === "tracking"
      ? watch.network === "bitcoin"
        ? "Transaction found. It is waiting for confirmation."
        : "Transaction found. Waiting for it to be included in a block."
      : watch.phase === "settled"
        ? watch.network === "bitcoin"
          ? "Confirmed. The truck has settled through the gate."
          : "Included in a block. The copper marker has reached its building."
        : null);

  return (
    <footer className="bsc-footer">
      <p className="bsc-footer-note">
        <span>The Real Business</span>
        <span aria-hidden="true">·</span>
        <span>Educational visualisation using public network data. Not financial advice.</span>
      </p>

      <button
        ref={toggleRef}
        type="button"
        className={open ? "bsc-footer-toggle is-open" : "bsc-footer-toggle"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        title="Watch a real transaction, or optionally support this free educational project"
      >
        <span className={watching ? "bsc-footer-dot is-live" : "bsc-footer-dot"} aria-hidden="true" />
        Watch &amp; support
      </button>

      {open ? (
        <section id={panelId} className="bsc-support-panel" aria-label="Watch a transaction and support">
          <div className="bsc-support-section">
            <h2 className="bsc-support-title">Watch a real transaction</h2>
            <p className="bsc-support-copy">{watchBlurb}</p>
            <form className="bsc-watch-form" onSubmit={submit}>
              <input
                className="bsc-watch-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={watchPlaceholder}
                spellCheck={false}
                autoComplete="off"
                aria-label={`${support.networkLabel} transaction id or address to watch`}
              />
              <button type="submit" className="bsc-btn bsc-btn-accent" disabled={!input.trim()}>
                Watch
              </button>
              {watching ? (
                <button type="button" className="bsc-btn" onClick={watch.stop}>
                  Stop
                </button>
              ) : null}
            </form>
            {statusText ? (
              <p className={watch.isError ? "bsc-watch-msg is-error" : "bsc-watch-msg"} role="status">
                {statusText}
              </p>
            ) : null}
          </div>

          <div className="bsc-support-section bsc-support-donate">
            <div className="bsc-support-head">
              <h2 className="bsc-support-title">Voluntary support</h2>
              <span className="bsc-network-badge">{support.networkLabel}</span>
            </div>
            <p className="bsc-support-copy">
              This visualiser is free educational content. Support is entirely optional and unlocks
              nothing. Send only {support.ticker} on the {support.networkLabel.split(" ")[0]} network
              to this address.
            </p>
            <div className="bsc-support-row">
              <QrCode
                value={qrPayload(support)}
                label={`QR code for the ${support.networkLabel} support address`}
              />
              <div className="bsc-support-addr">
                <code className="bsc-address" data-testid="support-address">
                  {support.address}
                </code>
                <button type="button" className="bsc-btn" onClick={copyAddress}>
                  {copied ? "Copied" : "Copy address"}
                </button>
                {placeholder ? (
                  <p className="bsc-support-warn">
                    Placeholder address. Set the real one in <code>src/config/support.ts</code>.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </footer>
  );
}
