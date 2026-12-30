import { expect } from "@playwright/test";

import { test } from "./fixtures";
import { HEIGHT, openMoss, readDock } from "./moss-dock-support";

test.use({ hasTouch: true, viewport: { height: 900, width: 1440 } });

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "resizes a desktop window, and sends touches through Chromium"
);

test("the dock magnifies only as far as the window has room", async ({
  page,
}) => {
  await openMoss(page, 1440);
  const sizes: number[] = [];
  for (const width of [1440, 800, 720, 690, 650]) {
    /* oxlint-disable no-await-in-loop -- one window size after another */
    await page.mouse.move(4, 4);
    await page.setViewportSize({ height: HEIGHT, width });
    await page.waitForTimeout(400);
    const { items } = await readDock(page);
    for (const at of [0, 5, 10]) {
      await page.mouse.move(items[at].x, items[at].y);
      await page.waitForTimeout(350);
      const dock = await readDock(page);

      expect(dock.scrolls).toBe(false);
      expect(dock.left).toBeGreaterThanOrEqual(15);
      expect(dock.right).toBeLessThanOrEqual(width - 15);

      if (at === 5) {
        sizes.push(dock.tallest);
      }
    }
    const close = await page.locator("[data-moss-back]").boundingBox();

    expect(close?.x).toBeGreaterThanOrEqual(15);
    /* oxlint-enable no-await-in-loop */
  }

  expect(sizes[0]).toBeGreaterThan(86);
  expect(sizes[1]).toBeLessThan(sizes[0]);
  expect(sizes[2]).toBeGreaterThan(44);
});

test("a dock wider than the window scrolls, and still reorders by mouse", async ({
  page,
}) => {
  await openMoss(page, 500);
  const before = await readDock(page);

  expect(before.scrolls).toBe(true);
  expect(before.left).toBeCloseTo(16, 0);
  expect(before.right).toBeCloseTo(484, 0);

  // The wheel scrolls it to its other end, at the icons' own size.
  await page.mouse.move(250, before.items[3].y);
  await page.mouse.wheel(0, 400);

  await expect.poll(async () => (await readDock(page)).scroll).toBeCloseTo(136);

  const ended = await readDock(page);

  expect(ended.tallest).toBeCloseTo(44, 0);
  expect(ended.items.at(-1)?.x).toBeLessThan(484);

  await page.mouse.wheel(0, -400);

  await expect.poll(async () => (await readDock(page)).scroll).toBe(0);

  // Held at the end, an icon scrolls the dock along and lands last.
  const [, second] = before.items;
  await page.mouse.move(second.x, second.y);
  await page.mouse.down();
  await page.mouse.move(490, second.y, { steps: 12 });

  await expect(page.locator("[data-carried]")).toHaveAccessibleName(
    second.name
  );
  await expect
    .poll(async () => (await readDock(page)).scroll)
    .toBeGreaterThan(134);

  await page.waitForTimeout(500);
  await page.mouse.up();

  await expect(page.locator("[data-carried]")).toHaveCount(0);

  const after = await readDock(page);

  expect(after.names).toEqual([
    ...before.names.filter((name) => name !== second.name),
    second.name,
  ]);
  expect(after.scroll).toBeGreaterThan(134);

  // The project on the screen is brought into view.
  await page.mouse.move(4, 4);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");

  await expect.poll(async () => (await readDock(page)).scroll).toBe(0);
});
