import { createElement } from "react";
import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { networks, type Network } from "./perf";

async function render(initial?: Network) {
  const stream = await renderToReadableStream(createElement(App, { initial }));
  await stream.allReady;
  return new Response(stream).text();
}

describe("Network routing", () => {
  it("opens Bittensor with all four tabs selectable", async () => {
    const html = await render();
    expect(html).toContain('id="view-panel-bittensor-research-campus"');
    expect(html).toContain("Research Campus");
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html).not.toContain("bsc-header-actions");
  });

  it.each(networks.slice(1))("renders only $name with active controls", async (active) => {
    const html = await render(active);
    expect(html).toContain(`id="view-panel-${active.id}"`);
    expect(html.match(/role="tabpanel"/g)).toHaveLength(1);
    expect(html).toContain("bsc-canvas");
    expect(html).toContain("bsc-header-actions");
    expect(html).toContain("Refresh");
    expect(html).toContain("Switch to day lighting");
    expect(html.includes("Watch a real transaction")).toBe(active.name !== "Midnight");
  });
});
