import { createElement } from "react";
import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { beacon, campus, networks, type Network } from "./perf";

async function render(initial?: Network) {
  const stream = await renderToReadableStream(createElement(App, { initial }));
  await stream.allReady;
  return new Response(stream).text();
}

it("keeps a Demo mode toggle on the default campus tab", async () => {
  const html = await render();
  expect(html).toContain("Live mode");
  expect(html).toContain("demo-mode-toggle");
});

describe("Network routing", () => {
  it("opens Bittensor with all five tabs in order", async () => {
    const html = await render();
    expect(html).toContain('id="view-panel-bittensor-research-campus"');
    expect([...html.matchAll(/role="tab"[^>]*>([^<]*)/g)].map(match => match[1])).toEqual([
      "Bittensor - Research Campus", "Midnight - Night District", "Cardano - Ouroboros City",
      "Ethereum - Beacon Hub", "Bitcoin - Settlement City",
    ]);
    expect(html).not.toContain("bsc-header-actions");
  });

  it("loads Ethereum alone with demo controls", async () => {
    const html = await render(beacon);
    expect(html).toContain('id="view-panel-ethereum-beacon-hub"');
    expect(html.match(/role="tabpanel"/g)).toHaveLength(1);
    expect(html).toContain("Live mode");
    expect(html).not.toContain("bsc-header-actions");
    expect(html).not.toContain("Subnet performance");
  });

  it.each(networks.filter(n => n !== campus && n !== beacon))("renders only $name with active controls", async (active) => {
    const html = await render(active);
    expect(html).toContain(`id="view-panel-${active.id}"`);
    expect(html.match(/role="tabpanel"/g)).toHaveLength(1);
    expect(html).toContain("bsc-canvas");
    expect(html).toContain("bsc-header-actions");
    expect(html).toContain("Refresh");
    expect(html).toContain("Switch to day lighting");
    if (active.name === "Cardano") expect(html).toContain("Refresh live Cardano data");
    expect(html.includes("Watch a real transaction")).toBe(active.name !== "Midnight");
  });
});
