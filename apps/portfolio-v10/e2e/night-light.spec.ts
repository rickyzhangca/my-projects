import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

test.use({
  channel: "chromium",
  colorScheme: "dark",
  enableLamp: true,
  launchOptions: { args: ["--enable-unsafe-webgpu"] },
});

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "desktop WebGPU lighting"
);

const veilAnimation = () => {
  const desk = document.querySelector("[data-desk-frame]");
  return desk ? getComputedStyle(desk, "::after").animationName : null;
};

test("by night light crosses a desk whose cards lie there already", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector('[data-entrance="playing"]');
  expect(await page.evaluate(veilAnimation)).toBe("night-light");
  const card = page.locator(".canvas-entrance-item").first();
  await expect(card).toHaveCSS("animation-name", "none");

  // To day halfway through: the cards must not rise after all.
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-lighting", "lamp");
  await expect(card).toHaveCSS("animation-name", "none");
  await waitForCanvasEntrance(page);
  expect(await page.evaluate(veilAnimation)).toBe("none");
});

test("night falls as a light going off and another coming on", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const root = page.locator("html");
  await page.emulateMedia({ colorScheme: "dark" });
  // The day's light stays until the dark hides the change.
  await expect(root).toHaveAttribute("data-night-falls", "dark");
  await expect(root).toHaveAttribute("data-night-falls", "light");
  await expect(root).toHaveCSS("--night", "1");
  expect(await page.evaluate(veilAnimation)).toBe("night-light");
  await expect(root).not.toHaveAttribute("data-night-falls");
  expect(await page.evaluate(veilAnimation)).toBe("none");
});
