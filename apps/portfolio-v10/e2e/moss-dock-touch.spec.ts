import { expect, type Page } from "@playwright/test";

import { test } from "./fixtures";
import { openMoss, readDock } from "./moss-dock-support";

test.use({ hasTouch: true, viewport: { height: 900, width: 1440 } });

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "resizes a desktop window, and sends touches through Chromium"
);

const touch = async (page: Page) => {
  const client = await page.context().newCDPSession(page);
  const send = (
    type: "touchEnd" | "touchMove" | "touchStart",
    points: { x: number; y: number }[]
  ) => client.send("Input.dispatchTouchEvent", { touchPoints: points, type });
  return {
    down: (x: number, y: number) => send("touchStart", [{ x, y }]),
    glide: async (from: number[], to: number[], steps = 12) => {
      for (let step = 1; step <= steps; step += 1) {
        const [x, y] = from.map((v, i) => v + ((to[i] - v) * step) / steps);
        // oxlint-disable-next-line no-await-in-loop -- one move after another
        await send("touchMove", [{ x, y }]);
        // oxlint-disable-next-line no-await-in-loop -- one move after another
        await page.waitForTimeout(16);
      }
    },
    up: () => send("touchEnd", []),
  };
};

test("a finger scrolls the dock sideways, and lifts an icon by resting or pulling up", async ({
  page,
}) => {
  await openMoss(page, 500);
  const before = await readDock(page);
  const { y } = before.items[0];
  const finger = await touch(page);
  const carried = page.locator("[data-carried]");

  await finger.down(400, y);
  await finger.glide([400, y], [280, y]);

  await expect(carried).toHaveCount(0);

  await finger.up();

  await expect
    .poll(async () => (await readDock(page)).scroll)
    .toBeGreaterThan(60);
  expect((await readDock(page)).names).toEqual(before.names);

  await page.waitForTimeout(600);

  // Resting on it lifts it, and then sideways moves it, not the dock.
  const rested = await readDock(page);
  const held = rested.items[4];
  await finger.down(held.x, y);

  await expect(carried).toHaveAccessibleName(held.name);

  await finger.glide([held.x, y], [held.x + 120, y]);
  await page.waitForTimeout(500);

  expect((await readDock(page)).scroll).toBeCloseTo(rested.scroll, 0);

  await finger.up();

  await expect(carried).toHaveCount(0);

  const moved = await readDock(page);

  expect(moved.names.indexOf(held.name)).toBe(6);

  // Pulled up and clear, it is in the hand at once, and goes back.
  const pulled = moved.items[4];
  await finger.down(pulled.x, y);
  await finger.glide([pulled.x, y], [pulled.x + 10, y - 200], 8);

  await expect(carried).toHaveAccessibleName(pulled.name);

  await finger.up();

  await expect(carried).toHaveCount(0);
  expect((await readDock(page)).names).toEqual(moved.names);
});
