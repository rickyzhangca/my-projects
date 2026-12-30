import { expect, type Page } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";
import {
  canvasWindow,
  centerOffset,
  currentWindow,
  openTimeMachine,
  waitForRow,
} from "./time-machine-support";

const getDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Time machine" });
const getJourney = (page: Page) => page.locator("[data-time-machine-journey]");
// By its label: the desk is inert while the time machine is open.
const getPhoto = (page: Page) =>
  page
    .locator('[aria-label="Time travel to earlier portfolios"] > div')
    .first();
const getDeskTransform = (page: Page) =>
  canvasWindow(page).evaluate((element) => element.style.transform);
const getItemTransform = (page: Page) =>
  page
    .locator('[data-canvas-item-id="writing-stack"]')
    .evaluate((element: HTMLElement) => element.style.transform);

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "follows the camera on desktop Chromium"
  );
  await page.goto("/");
  await waitForCanvasEntrance(page);
});

test("the car drives into the room, and home again", async ({ page }) => {
  await openTimeMachine(page, { cinematic: true });

  await expect(getJourney(page)).toBeAttached();
  await expect.poll(() => getDeskTransform(page)).toContain("matrix3d");
  // The 3D car has taken over from the photo.
  await expect(getPhoto(page)).toHaveCSS("opacity", "0");
  // What lies on the desk stands up as the camera tilts off it.
  await expect.poll(() => getItemTransform(page)).toContain("scale");

  await waitForRow(page);

  // Flat again, though still out of the car's way.
  expect(await getItemTransform(page)).not.toContain("scale(");
  await expect
    .poll(() => centerOffset(page, currentWindow(page)))
    .toBeLessThan(1.5);
  await expect(getPhoto(page)).toHaveCSS("opacity", "0");

  await page.keyboard.press("Escape");

  await expect.poll(() => getDeskTransform(page)).toContain("matrix3d");
  await expect(getDialog(page)).not.toBeAttached({ timeout: 10_000 });
  await expect(getPhoto(page)).toHaveCSS("opacity", "1");
  await expect(getJourney(page)).not.toBeAttached();
  await expect.poll(() => getDeskTransform(page)).toBe("");
});

test("the camera leans in as the car charges, and back out", async ({
  page,
}) => {
  const content = page.locator(".react-transform-wrapper");
  const getLean = () => content.evaluate((element) => element.style.transform);
  const toolbar = page.locator(".canvas-entrance-chrome").first();
  const before = await toolbar.boundingBox();
  await openTimeMachine(page, { cinematic: true, click: false });

  await expect.poll(getLean).toContain("matrix3d");
  // Only the desk leans: the tools stay put.
  expect(await toolbar.boundingBox()).toEqual(before);

  await page.mouse.move(4, 896);

  await expect.poll(getLean).toBe("");
});

test("Escape on the way in runs the journey back to the desk", async ({
  page,
}) => {
  const car = await openTimeMachine(page, { cinematic: true });

  await expect.poll(() => getDeskTransform(page)).toContain("matrix3d");

  // Back over the desk, no frame may show it as one of the row's windows.
  const sampling = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const desk = document
          .querySelector(".react-transform-wrapper")
          ?.closest<HTMLElement>("div.fixed.inset-0");
        const shrunk: string[] = [];
        const started = performance.now();
        const sample = () => {
          const transform = desk?.style.transform ?? "";
          const [, scale] = /scale\(([\d.]+)\)/u.exec(transform) ?? [];
          if (scale && Number(scale) < 0.95) {
            shrunk.push(transform);
          }
          if (transform && performance.now() - started < 10_000) {
            requestAnimationFrame(sample);
          } else {
            resolve(shrunk);
          }
        };
        requestAnimationFrame(sample);
      })
  );
  await page.keyboard.press("Escape");

  await expect(getDialog(page)).not.toBeAttached({ timeout: 10_000 });
  expect(await sampling).toEqual([]);
  await expect(getPhoto(page)).toHaveCSS("opacity", "1");
  await expect(car).toBeInViewport();
});

test("without the 3D car the desk's own effect opens the room", async ({
  page,
}) => {
  await page.route("**/delorean-mesh*", (route) => route.abort());
  await page.reload();
  await waitForCanvasEntrance(page);
  await openTimeMachine(page);
  await waitForRow(page);

  await expect(getJourney(page)).not.toBeAttached();

  await page.keyboard.press("Escape");

  await expect(getDialog(page)).not.toBeAttached({ timeout: 10_000 });
  await expect(getPhoto(page)).toHaveCSS("opacity", "1", { timeout: 10_000 });
});
