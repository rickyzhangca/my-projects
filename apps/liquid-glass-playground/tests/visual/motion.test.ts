// The motion, at the same moments every time: the clock is stopped at each to look.
import type { Ask, Lab } from "../support/lab.ts";
import { expect, test } from "../support/lab.ts";
import { SITE } from "../support/scenes.ts";

const frames = async (lab: Lab, name: string, moments: number[]) => {
  let at = 0;
  for (const moment of moments) {
    // oxlint-disable-next-line no-await-in-loop -- time passes in order
    await lab.advance(moment - at);
    at = moment;

    // oxlint-disable-next-line no-await-in-loop -- time passes in order
    await expect(lab.page).toHaveScreenshot(
      `${name}-${String(moment).padStart(4, "0")}ms.png`
    );
  }
};

// Upstream's bend, which our own (the bezel) is in place of.
const UNBENT = {
  "morph.card.bezel.on": false,
  "morph.controlOptics.bezel.on": false,
};

const popups: Record<string, Ask> = {
  stretch: { scene: "popup", backdrop: "blank" },
  morph: {
    scene: "popup",
    backdrop: "blank",
    values: { "popup.opening": "morph" },
  },
  grow: {
    scene: "popup",
    backdrop: "blank",
    values: { "popup.opening": "grow" },
  },
  "upstream-stretch": { scene: "popup", backdrop: "blank", values: UNBENT },
  "upstream-morph": {
    scene: "popup",
    backdrop: "blank",
    values: { ...UNBENT, "popup.opening": "morph" },
  },
  "site-card": SITE.card,
  frosted: { ...SITE.card, values: { "morph.frost": true } },
  "site-filter": SITE.filter,
  "hybrid-popup": {
    scene: "popup",
    backdrop: "pictures",
    values: { "popup.surface": "hybrid" },
  },
};

for (const [name, look] of Object.entries(popups)) {
  test(`moves as it did: ${name}`, async ({ lab }) => {
    await lab.open(look);
    await lab.page.locator("[data-stage] [aria-haspopup]").click();
    await lab.page.mouse.move(4, 4);
    await frames(lab, `${name}-open`, [100, 200, 1800]);
    await lab.page.keyboard.press("Escape");
    await frames(lab, `${name}-close`, [100]);
  });
}

const rows: Record<string, Ask> = {
  tabs: { scene: "tabs" },
  "upstream-tabs": { scene: "tabs", values: { "lens.bezel.on": false } },
  "site-tabs": SITE.tabs,
  "hybrid-tabs": { scene: "tabs", values: { surface: "hybrid" } },
  "frosted-tabs": { scene: "tabs", values: { surface: "frosted" } },
  "site-tabs-dark": SITE.darkTabs,
};

for (const [name, look] of Object.entries(rows)) {
  test(`moves as it did: ${name}`, async ({ lab }) => {
    await lab.open(look);
    const { page } = lab;
    const option = async (place: number) => {
      const box = await page.getByRole("radio").nth(place).boundingBox();
      return {
        x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
        y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
      };
    };
    const [from, to] = [await option(0), await option(2)];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await frames(lab, `${name}-held`, [500]);
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await frames(lab, `${name}-dragged`, [50, 100]);
    await page.mouse.up();
  });
}
