import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

test.use({
  channel: "chromium",
  colorScheme: "light",
  enableLamp: true,
  launchOptions: { args: ["--enable-unsafe-webgpu"] },
});

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "the desktop lamp's opening"
);

test("the desk is lit before any script, and the lamp takes it over", async ({
  page,
}) => {
  const root = page.locator("html");
  const assets = "**/assets/*.js";
  await page.route(assets, () => {
    // Held back: only the prerendered page is there.
  });
  await page.goto("/", { waitUntil: "commit" });

  await expect(page.locator(".first-desk-pool")).toBeVisible();
  await expect(root).toHaveAttribute("data-lamp-start", "");

  await page.unroute(assets);
  await page.goto("/");
  await waitForCanvasEntrance(page);

  await expect(page.locator(".first-desk")).toHaveCount(0);
  await expect(root).not.toHaveAttribute("data-lamp-start");
  await expect(page.locator("[data-lamp-light]")).toBeVisible();
});

test("the whole scene falls together, towards the middle of the window", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector('[data-entrance="playing"]');
  const fall = await page.evaluate(() => {
    const items = [...document.querySelectorAll(".canvas-entrance-item")];
    const styles = items.map((item) => getComputedStyle(item));
    const camera = document.querySelector(".react-transform-component");
    const [x, y] = styles[0].transformOrigin.split(" ").map(Number.parseFloat);
    const { a, e, f } = new DOMMatrix(
      camera ? getComputedStyle(camera).transform : undefined
    );
    return {
      center: [x * a + e, y * a + f],
      delays: new Set(styles.map((style) => style.animationDelay)).size,
      names: new Set(styles.map((style) => style.animationName)).size,
    };
  });
  const size = page.viewportSize();

  expect(fall.center[0]).toBeCloseTo((size?.width ?? 0) / 2, 0);
  expect(fall.center[1]).toBeCloseTo((size?.height ?? 0) / 2, 0);
  expect(fall.delays).toBe(1);
  // Two heights: one alone would look like a flat sheet being zoomed.
  expect(fall.names).toBe(2);
});
