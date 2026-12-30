import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

test.use({
  channel: "chromium",
  deviceScaleFactor: 2,
  enableLamp: true,
  launchOptions: { args: ["--enable-unsafe-webgpu"] },
  viewport: { height: 900, width: 1440 },
});

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "requires desktop WebGPU"
);

test("oak continues past the paused viewport on both legs of a flight", async ({
  page,
}) => {
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await page.getByRole("button", { name: "Open playground" }).click();
  await page.getByRole("radio", { name: "Variants" }).click();
  await page.getByRole("checkbox", { name: "Apple Store" }).click();
  const desk = page.locator('[data-desk-background="white-oak"]');

  await expect(desk).toBeAttached();

  await page.getByRole("button", { name: "Close playground" }).click();
  const flight = page.locator("[data-desk-flight]");
  const checkExtension = async () => {
    await expect(flight).toHaveCount(1);
    expect(
      await flight.evaluate((el) => {
        const host = el.parentElement;
        // Its reach is its own scale about its middle, not its box.
        const scale = Number(getComputedStyle(el).scale);
        return (
          el instanceof HTMLCanvasElement &&
          host &&
          el.clientWidth * scale >= host.clientWidth * 4 &&
          el.clientHeight * scale >= host.clientHeight * 4 &&
          Math.abs(el.offsetLeft * 2 + el.clientWidth - host.clientWidth) <=
            1 &&
          Math.abs(el.offsetTop * 2 + el.clientHeight - host.clientHeight) <=
            1 &&
          el.previousElementSibling === null
        );
      })
    ).toBe(true);
    await expect(flight).toHaveCount(0, { timeout: 10_000 });
  };

  await expect(flight).toHaveCount(0);

  await page
    .getByRole("button", { name: "Toggle fun projects" })
    .press("Enter");
  await checkExtension();
  await page.keyboard.press("Escape");
  await checkExtension();

  await expect(desk).toBeVisible();
});
