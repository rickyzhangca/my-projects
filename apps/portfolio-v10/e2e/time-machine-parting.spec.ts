import { expect, type Page } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";
import { openTimeMachine, waitForRow } from "./time-machine-support";

// The folder of writings lies in the car's lane, ahead of its nose.
const inLane = (page: Page) =>
  page.locator('.canvas-entrance-item[data-canvas-item-id="writing-stack"]');

const getShift = (page: Page) =>
  inLane(page).evaluate((element) =>
    Math.abs(new DOMMatrix(getComputedStyle(element).transform).f)
  );

test.beforeEach(async ({ page }) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) < 640,
    "phones have no time machine"
  );
  await page.goto("/");
  await waitForCanvasEntrance(page);
});

test("the charging car clears its way and gives the desk back", async ({
  page,
}) => {
  await openTimeMachine(page, { cinematic: true, click: false });

  await expect.poll(() => getShift(page)).toBeGreaterThan(60);

  await page.mouse.move(4, 4);

  await expect.poll(() => getShift(page), { timeout: 2500 }).toBe(0);
});

test("what the car has passed lies where it was, and stays", async ({
  page,
}) => {
  await openTimeMachine(page, { cinematic: true });
  await waitForRow(page);

  expect(await getShift(page)).toBe(0);

  // The car comes home from the other side: the folder is not in its way.
  await inLane(page).evaluate((element) => {
    const watch = () => {
      const { transform } = getComputedStyle(element);
      const shift = Math.abs(new DOMMatrix(transform).f);
      const most = Number(document.body.dataset.shift ?? 0);
      document.body.dataset.shift = String(Math.max(most, shift));
      requestAnimationFrame(watch);
    };
    const dialog = document.querySelector('[role="dialog"]');
    new MutationObserver((_, observer) => {
      if (!dialog?.isConnected) {
        observer.disconnect();
        watch();
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.keyboard.press("Escape");
  await page.mouse.move(4, 4);

  await expect(
    page.getByRole("dialog", { name: "Time machine" })
  ).not.toBeAttached({ timeout: 15_000 });

  await page.waitForTimeout(400);
  const most = await page.evaluate(() => document.body.dataset.shift);

  expect(Number(most)).toBe(0);

  // Still thawing, the car charges again, and dims the desk as it did before.
  const car = page.getByRole("button", {
    name: "Time travel to earlier portfolios",
  });
  await car.hover();
  await car.hover({ position: { x: 90, y: 60 } });

  await expect.poll(() => getShift(page)).toBeGreaterThan(60);
  await expect(
    page.locator(".canvas-entrance-item[data-time-travel]")
  ).toBeAttached();
  await expect(
    page.locator('.react-transform-component > canvas[aria-hidden="true"]')
  ).toHaveCSS("opacity", "1");
});

test("put down elsewhere, the car clears its way there", async ({ page }) => {
  const car = await openTimeMachine(page, { cinematic: true, click: false });

  await expect.poll(() => getShift(page)).toBeGreaterThan(60);

  const box = await car.boundingBox();
  if (!box) {
    throw new Error("the toy time machine is missing");
  }
  // Far down the desk, clear of the folder.
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  await page.mouse.move(centre.x + 60, centre.y + 260, { steps: 12 });
  await page.mouse.up();

  await expect.poll(() => getShift(page), { timeout: 10_000 }).toBe(0);
});
