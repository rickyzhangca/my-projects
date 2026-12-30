import type { Lab } from "../support/lab.ts";
import { expect, test } from "../support/lab.ts";
import { SITE } from "../support/scenes.ts";

const popup = "[data-glass-popup]";
const control = "[data-stage] [data-glass-host][aria-haspopup]";

const looks = [
  { name: "stretch", scene: "popup" },
  { name: "morph", scene: "popup", values: { "popup.opening": "morph" } },
  { name: "grow", scene: "popup", values: { "popup.opening": "grow" } },
  { name: "release card", ...SITE.card },
  { name: "menu", scene: "menu" },
  { name: "release filter", ...SITE.filter },
];

const expectOpen = async (lab: Lab) => {
  const list = lab.page.locator(`${popup} [data-glass-list]`);

  await expect(list).toBeVisible();

  // In place and in focus: nothing of its motion is left on it.
  const left = await list.evaluate((el) => {
    const { opacity, filter } = getComputedStyle(el);
    const { scale } = getComputedStyle(el);
    return { opacity, filter, scale: scale === "none" ? 1 : Number(scale) };
  });

  expect(Number(left.opacity)).toBeGreaterThan(0.98);
  expect(left.filter).not.toContain("blur");
  expect(left.scale).toBeCloseTo(1, 2);
};

for (const { name, ...look } of looks) {
  test(`${name}: opens, closes and gives the focus back`, async ({ lab }) => {
    await lab.open(look);
    await lab.page.locator(control).click();
    await lab.rest();
    await expectOpen(lab);
    await lab.page.keyboard.press("Escape");
    await lab.rest();

    await expect(lab.page.locator(popup)).toHaveCount(0);
    await expect(lab.page.locator(control)).toBeFocused();
  });

  test(`${name}: closed half way and opened again, it opens`, async ({
    lab,
  }) => {
    await lab.open(look);
    await lab.page.locator(control).click();
    await lab.advance(120);
    await lab.page.keyboard.press("Escape");
    await lab.advance(80);
    await lab.page.locator(control).focus();
    await lab.page.keyboard.press("Enter");
    await lab.rest();
    await expectOpen(lab);
  });

  test(`${name}: with reduced motion it is there at once`, async ({ lab }) => {
    await lab.page.emulateMedia({ reducedMotion: "reduce" });
    await lab.open(look);
    await lab.page.locator(control).click();
    await lab.advance(250);
    await expectOpen(lab);
  });

  test(`${name}: without WebGL2 it opens and closes`, async ({ lab }) => {
    await lab.open({ ...look, webgl: "off" });
    await lab.page.locator(control).click();
    await lab.advance(400);

    await expect(lab.page.locator(popup)).toBeVisible();

    await lab.page.keyboard.press("Escape");
    await lab.advance(600);

    await expect(lab.page.locator(popup)).toHaveCount(0);
  });
}

test("a picture that grows into its card never shows at full size first", async ({
  lab,
}) => {
  await lab.open(SITE.card);
  await lab.page.locator(control).click();
  // (Looked at before any time passes too: that is the frame it once showed in.)
  const widths: number[] = [];
  for (let frame = 0; frame < 25; frame += 1) {
    // oxlint-disable-next-line no-await-in-loop -- time passes in order
    const width = await lab.page.evaluate(() => {
      const hero = document.querySelector("[data-glass-hero]");
      const list = hero?.closest("[data-glass-list]");
      return hero && list && getComputedStyle(list).opacity !== "0"
        ? hero.getBoundingClientRect().width
        : 0;
    });
    widths.push(width);
    // oxlint-disable-next-line no-await-in-loop -- time passes in order
    await lab.advance(17);
  }
  const shown = widths.filter((width) => width > 0);

  // From the control's 96 px to 160.
  expect(shown[0]).toBeLessThan(140);
  expect(shown.at(-1)).toBeGreaterThan(150);
});

test("a submenu opens beside its menu, in glass", async ({ lab }) => {
  await lab.open(SITE.filter);
  await lab.page.locator(control).click();
  await lab.rest();
  await lab.page.getByRole("menuitem", { name: "Share" }).hover();
  await lab.rest();
  const submenu = lab.page.getByRole("menu").last();

  await expect(
    submenu.getByRole("menuitem", { name: "Messages" })
  ).toBeVisible();
  await expect(submenu).toHaveAttribute("data-glass-ready", "");
});
