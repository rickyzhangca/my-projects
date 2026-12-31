import { expect } from "@playwright/test";

import { test } from "./fixtures";
import { openMoss } from "./moss-dock-support";

test.use({
  channel: "chromium",
  enableLamp: true,
  launchOptions: { args: ["--enable-unsafe-webgpu"] },
});

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "requires desktop WebGPU"
);

test("dragging the iPad by its body turns it, and it swings home", async ({
  page,
}, testInfo) => {
  await openMoss(page, 1440);

  await expect(page.locator("[data-moss-fallback]")).toHaveCount(0);

  const layer = page.locator("[data-moss-screen]");
  const transform = () => layer.evaluate((el) => el.style.transform);

  await expect.poll(transform).toContain("translate3d");

  // The flight writes its pose on Close until it has landed.
  const flightPose = () =>
    page
      .locator("[data-moss-back]")
      .evaluate((el: HTMLElement) => el.style.willChange);

  await expect.poll(flightPose).toBe("transform, opacity");
  await expect.poll(flightPose, { timeout: 15_000 }).toBe("");

  const rest = await transform();
  const box = await layer.boundingBox();
  if (!box) {
    throw new Error("The screen layer is laid out");
  }
  // The bezel, just right of the screen.
  const x = box.x + box.width + 10;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 120, y + 60, { steps: 12 });

  await expect.poll(transform).toContain("matrix3d");

  await page.waitForTimeout(400);
  await testInfo.attach("turned", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.mouse.up();

  await expect.poll(transform).toBe(rest);

  // Pulled right across the window it shows its back, which has no text to read or click.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 1000, y, { steps: 12 });

  await expect(layer).toHaveCSS("visibility", "hidden");

  await page.waitForTimeout(400);
  await testInfo.attach("back", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.mouse.up();

  await expect.poll(transform).toBe(rest);
  await expect(layer).toHaveCSS("visibility", "visible");

  await expect(
    page.getByRole("heading", { name: "iOS Icon History" })
  ).toBeVisible();

  // From the screen the same drag still pages the projects.
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 200, y, { steps: 4 });

  expect(await transform()).toBe(rest);

  await page.mouse.up();

  await expect(
    page.getByRole("heading", { name: "macOS Icon History" })
  ).toBeVisible();
});
