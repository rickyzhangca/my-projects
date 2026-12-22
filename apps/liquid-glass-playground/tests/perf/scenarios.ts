import type { Page } from "@playwright/test";

export interface Scenario {
  name: string;
  query: string;
  run: (page: Page) => Promise<void>;
}

const scroll = async (page: Page) => {
  await page.mouse.move(60, 400);
  for (let i = 0; i < 40; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one wheel after another
    await page.mouse.wheel(0, i < 20 ? 60 : -60);
    // oxlint-disable-next-line no-await-in-loop -- one wheel after another
    await page.waitForTimeout(30);
  }
};

const openAndClose = async (page: Page) => {
  for (let i = 0; i < 2; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- in order
    await page.locator("[data-stage] [aria-haspopup]").click();
    // oxlint-disable-next-line no-await-in-loop -- in order
    await page.waitForTimeout(700);
    // oxlint-disable-next-line no-await-in-loop -- in order
    await page.keyboard.press("Escape");
    // oxlint-disable-next-line no-await-in-loop -- in order
    await page.waitForTimeout(600);
  }
};

const drag = async (page: Page) => {
  const box = await page.getByRole("radio").first().boundingBox();
  if (!box) {
    throw new Error("The tabs are not on the page");
  }
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(300);
  for (let i = 0; i < 90; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one move after another
    await page.mouse.move(x + 60 - 60 * Math.cos(i / 9), y);
    // oxlint-disable-next-line no-await-in-loop -- one move after another
    await page.waitForTimeout(12);
  }
  await page.mouse.up();
};

/** What the apps do with the glass, with the looks they have (by preset, as in the panel). */
export const SCENARIOS: (Scenario & { preset?: string })[] = [
  {
    name: "Scroll under a button",
    query: "scene=layer&backdrop=pictures",
    preset: "Icons site, floating button",
    run: scroll,
  },
  {
    name: "Scroll under a card",
    query: "scene=card&backdrop=text",
    preset: "Icons site, submenu",
    run: scroll,
  },
  {
    name: "Card out of a picture",
    query: "scene=popup&backdrop=pictures",
    preset: "Icons site, release card",
    run: openAndClose,
  },
  {
    name: "Menu on a neck",
    query: "scene=menu&backdrop=pictures",
    preset: "Icons site, release filter",
    run: openAndClose,
  },
  {
    name: "Lens dragged",
    query: "scene=tabs",
    preset: "Icons site, style tabs",
    run: drag,
  },
];
