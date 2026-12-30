import { expect, test } from "../support/lab.ts";
import type { Ask } from "../support/lab.ts";
import { SITE } from "../support/scenes.ts";

const looks: Record<string, Ask> = {
  "layer-pictures": {
    scene: "layer",
    values: { "box.count": 3, "box.gap": 4 },
  },
  "upstream-layer": {
    scene: "layer",
    values: { "box.count": 3, "box.gap": 4, "optics.bendMode": "edge" },
  },
  "layer-dark": { scene: "layer", backdrop: "dark", theme: "dark" },
  "layer-tinted": { scene: "layer", values: { material: "tinted" } },
  "layer-magnifier": { scene: "layer", preset: "Magnifier" },
  "layer-no-webgl": { scene: "layer", webgl: "off" },
  "site-button": SITE.button,
  "site-button-blank": { ...SITE.button, backdrop: "blank" },
  "card-lines": { scene: "card", backdrop: "lines" },
  "upstream-card": {
    scene: "card",
    backdrop: "lines",
    values: { "optics.bendMode": "radial" },
  },
  "card-text-shadow": {
    scene: "card",
    preset: "Shadow follows",
    backdrop: "text",
  },
  "site-submenu": { ...SITE.submenu, backdrop: "pictures" },
  "tabs-rest": { scene: "tabs" },
  "site-tabs-rest": SITE.tabs,
  "input-text": { scene: "input" },
  "site-field": SITE.field,
  "hybrid-layer": {
    scene: "layer",
    values: { surface: "hybrid", "box.count": 3, "box.gap": 4 },
  },
  "frosted-card": {
    scene: "card",
    backdrop: "pictures",
    values: { surface: "frosted" },
  },
  "frosted-card-dark": {
    scene: "card",
    backdrop: "pictures",
    theme: "dark",
    values: { surface: "frosted" },
  },
  "clear-card": {
    scene: "card",
    backdrop: "pictures",
    values: { surface: "clear" },
  },
  "corners-shapes": {
    scene: "corners",
    values: { "check.size": 120, "check.edge": false },
  },
};

for (const [name, look] of Object.entries(looks)) {
  test(`looks as it did: ${name}`, async ({ lab }) => {
    await lab.open(look);
    if (name === "input-text") {
      await lab.page.getByRole("textbox").fill("name@example.com");
      await lab.page.getByRole("textbox").blur();
      await lab.rest();
    }

    await expect(lab.page).toHaveScreenshot(`${name}.png`);
  });
}
