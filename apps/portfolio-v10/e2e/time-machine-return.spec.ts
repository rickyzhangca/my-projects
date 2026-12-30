import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";
import {
  canvasScale,
  centerOffset,
  currentWindow,
  openTimeMachine,
  versionWindow,
  waitForRow,
} from "./time-machine-support";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await waitForCanvasEntrance(page);
});

test("returning from the time machine never slides resume or about away from their frames", async ({
  page,
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) < 640,
    "phones have no time machine"
  );
  await openTimeMachine(page, { dispatch: true });
  await waitForRow(page);

  await expect
    .poll(() => centerOffset(page, currentWindow(page)))
    .toBeLessThan(1.5);

  const recording = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let maxOffset = 0;
        const start = performance.now();
        const sample = () => {
          for (const id of ["resume-item", "about-item"]) {
            const item = document.querySelector(`[data-card-item-id="${id}"]`);
            const frame = item?.querySelector("[data-paper-frame]");
            const surface = item?.querySelector("[data-paper-surface]");
            if (frame && surface) {
              const fb = frame.getBoundingClientRect();
              const sb = surface.getBoundingClientRect();
              maxOffset = Math.max(
                maxOffset,
                Math.hypot(sb.x - fb.x, sb.y - fb.y)
              );
            }
          }
          if (performance.now() - start < 1500) {
            requestAnimationFrame(sample);
          } else {
            resolve(maxOffset);
          }
        };
        requestAnimationFrame(sample);
      })
  );

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog", { name: "Time machine" })).toHaveCount(
    0
  );
  expect(await recording).toBeLessThan(2);
  expect(await canvasScale(page)).toBe(1);
});

for (const origin of ["now", "2018"]) {
  test(`the car is back in its spot before the desk lands from ${origin}`, async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop",
      "samples mid-flight compositor frames on desktop Chromium"
    );
    const car = await openTimeMachine(page, { cinematic: true });
    if (origin === "2018") {
      await page.locator("[data-time-machine-scroller]").evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
    }
    await waitForRow(page);
    const start =
      origin === "now" ? currentWindow(page) : versionWindow(page, origin);

    await expect.poll(() => centerOffset(page, start)).toBeLessThan(1.5);

    // The photo and the toolbar both take over while the camera still moves.
    const sampling = page.evaluate(
      () =>
        new Promise<{ isCarBack: boolean; isToolbarBack: boolean }>(
          (resolve) => {
            const wrapper = document
              .querySelector(".react-transform-wrapper")
              ?.closest<HTMLElement>("div.fixed.inset-0");
            const controls = document.querySelector(".canvas-entrance-chrome");
            const photo = document.querySelector<HTMLElement>(
              '[aria-label="Time travel to earlier portfolios"] > div'
            );
            const started = performance.now();
            let isCarBack = false;
            let isToolbarBack = false;
            const sample = () => {
              const isMoving = Boolean(wrapper?.style.transform);
              if (!isMoving || performance.now() - started > 10_000) {
                resolve({ isCarBack, isToolbarBack });
                return;
              }
              isCarBack = photo?.style.opacity !== "0";
              isToolbarBack = controls?.hasAttribute("inert") === false;
              requestAnimationFrame(sample);
            };
            requestAnimationFrame(sample);
          }
        )
    );
    await page.keyboard.press("Escape");

    expect(await sampling).toEqual({ isCarBack: true, isToolbarBack: true });
    await expect(car).toBeFocused();
    await expect(car.locator("> div").first()).not.toHaveCSS("opacity", "0");
  });
}
