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

test("day turns to night on a lit desk, never through the dark", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await page.evaluate(() => {
    const seen = { mixes: [] as number[], veils: 0 };
    Object.assign(window, { nightSeen: seen });
    const desk = document.querySelector("[data-desk-frame]");
    const look = () => {
      const root = getComputedStyle(document.documentElement);
      seen.mixes.push(Number(root.getPropertyValue("--night")));
      if (desk && getComputedStyle(desk, "::after").content !== "none") {
        seen.veils += 1;
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveCSS("--night", "1");
  const { mixes, veils } = await page.evaluate(
    () =>
      (window as unknown as { nightSeen: { mixes: number[]; veils: number } })
        .nightSeen
  );
  expect(veils).toBe(0);
  // It passes through the hours between, as the way back does.
  const between = mixes.filter((mix) => mix > 0 && mix < 1);
  expect(between.length).toBeGreaterThan(3);
  expect(mixes).toEqual(mixes.toSorted((a, b) => a - b));
});
