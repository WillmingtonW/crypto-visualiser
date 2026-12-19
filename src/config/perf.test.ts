import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App, NetworkPanel } from "../App";
import { networks } from "./perf";

describe("Research Campus performance build", () => {
  it("opens Bittensor with all four tabs selectable", () => {
    const html = renderToStaticMarkup(createElement(App));
    expect(html).toContain('id="view-panel-bittensor-research-campus"');
    expect(html).toContain("Research Campus");
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html).not.toContain("Disabled for performance testing");
  });

  it.each(networks.slice(1))("renders only the static notice for $name", (active) => {
    const html = renderToStaticMarkup(createElement(NetworkPanel, { active }));
    expect(html).toMatch(/><p role="status">Disabled for performance testing<\/p><\/main>$/);
    expect(html).not.toContain("canvas");
  });
});
