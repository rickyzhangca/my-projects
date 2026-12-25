import { expect, type Page } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

test.use({ hasTouch: true, viewport: { height: 900, width: 1440 } });

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "resizes a desktop window, and sends touches through Chromium"
);

const HEIGHT = 900;

/** Phones have no paper plane: a narrow dock is a window made narrow. */
const openMoss = async (page: Page, width: number) => {
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await page.locator("[data-paper-plane]").click();
  await expect(page.locator("[data-moss-dock]")).toBeVisible({
    timeout: 15_000,
  });
  await page.mouse.move(4, 4);
  await page.setViewportSize({ height: HEIGHT, width });
  await page.waitForTimeout(400);
};

/** The dock as it is seen: its ends, scroll, and icons from left to right. */
const readDock = (page: Page) =>
  page.locator("[data-moss-dock]").evaluate((dock) => {
    const { left, right } = dock.getBoundingClientRect();
    const items = [
      ...dock.querySelectorAll<HTMLElement>("[data-moss-dock-item]"),
    ]
      .map((item) => {
        const box = item.getBoundingClientRect();
        return {
          name: item.ariaLabel ?? "",
          size: box.height,
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
        };
      })
      .toSorted((a, b) => a.x - b.x);
    return {
      items,
      left,
      names: items.map(({ name }) => name),
      right,
      scroll: dock.querySelector("[data-moss-dock-scroller]")?.scrollLeft ?? 0,
      scrolls: dock.hasAttribute("data-scrolls"),
      tallest: Math.max(...items.map(({ size }) => size)),
    };
  });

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
