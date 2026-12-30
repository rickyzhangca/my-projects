import { expect, type Page } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

test.use({ viewport: { height: 900, width: 1440 } });

test.skip(({ isMobile }) => isMobile, "drags with a mouse");

const getNames = (page: Page) =>
  page
    .locator("[data-moss-dock-item]")
    .evaluateAll((items) => items.map((item) => item.ariaLabel));

const getCenter = async (page: Page, name: string) => {
  const box = await page
    .locator("[data-moss-dock]")
    .getByRole("button", { exact: true, name })
    .locator("span")
    .boundingBox();
  if (!box) {
    throw new Error(`${name} is not in the dock`);
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const openMoss = async (page: Page) => {
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await page.locator("[data-paper-plane]").click();

  await expect(page.locator("[data-moss-dock]")).toBeVisible({
    timeout: 15_000,
  });
};

/** The icons from left to right as they are seen, one in the hand included. */
const getShownNames = (page: Page) =>
  page.locator("[data-moss-dock-item]").evaluateAll((items) =>
    items
      .map((item) => {
        const { left, width } = item.getBoundingClientRect();
        return { middle: left + width / 2, name: item.ariaLabel };
      })
      .toSorted((a, b) => a.middle - b.middle)
      .map(({ name }) => name)
  );

test("an icon dragged along the dock stays where it is put", async ({
  page,
}) => {
  await openMoss(page);
  const before = await getNames(page);
  const [first, second] = before;
  if (!(first && second)) {
    throw new Error("the dock is short of icons");
  }
  const pressed = page.locator('[data-moss-dock] [aria-current="true"]');

  await expect(pressed).toHaveAccessibleName(first);

  const from = await getCenter(page, second);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 260, from.y, { steps: 12 });

  await expect(page.locator("[data-carried]")).toHaveAccessibleName(second);
  // The icons it passes make way for it.
  await expect
    .poll(async () => (await getShownNames(page)).indexOf(second))
    .toBeGreaterThan(2);
  await expect
    .poll(async () => {
      const shown = await getShownNames(page);
      await page.waitForTimeout(150);
      return shown.join(",") === (await getShownNames(page)).join(",");
    })
    .toBe(true);

  const shown = await getShownNames(page);
  await page.mouse.up();

  await expect.poll(() => getNames(page)).toEqual(shown);
  await expect(page.locator("[data-carried]")).toHaveCount(0);
  expect(await getShownNames(page)).toEqual(shown);
  expect(shown.filter((name) => name !== second)).toEqual(
    before.filter((name) => name !== second)
  );
  // Letting go is not a click, and the keys follow the new order.
  await expect(pressed).toHaveAccessibleName(first);

  await page.keyboard.press("ArrowRight");

  await expect(pressed).toHaveAccessibleName(shown[1] ?? "");

  await openMoss(page);

  expect(await getNames(page)).toEqual(shown);
});

test("an icon pulled clear or let go with Escape goes back", async ({
  page,
}) => {
  await openMoss(page);
  const before = await getNames(page);
  const name = before[2] ?? "";
  const dock = page.locator("[data-moss-dock]");
  const carried = page.locator("[data-carried]");

  const clear = await getCenter(page, name);
  await page.mouse.move(clear.x, clear.y);
  await page.mouse.down();
  await page.mouse.move(clear.x + 90, clear.y - 300, { steps: 6 });

  await expect(carried).toHaveCount(1);

  await page.mouse.up();

  await expect(carried).toHaveCount(0);
  expect(await getNames(page)).toEqual(before);

  const held = await getCenter(page, name);
  await page.mouse.move(held.x, held.y);
  await page.mouse.down();
  await page.mouse.move(held.x + 180, held.y, { steps: 6 });

  await expect(carried).toHaveCount(1);

  await page.keyboard.press("Escape");

  await expect(carried).toHaveCount(0);

  await page.mouse.up();

  expect(await getNames(page)).toEqual(before);
  await expect(dock).toBeVisible();
});
