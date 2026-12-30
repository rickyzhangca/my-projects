import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

declare global {
  interface Window {
    __presentedSurfaces: WeakSet<HTMLCanvasElement>;
  }
}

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

test("folders warm in reach of the first pan, not across the whole desk", async ({
  page,
}) => {
  await page.setViewportSize({ height: 480, width: 700 });
  await page.addInitScript(() => {
    window.__presentedSurfaces = new WeakSet();
    if (typeof GPUCanvasContext === "undefined") {
      return;
    }
    const present = GPUCanvasContext.prototype.getCurrentTexture;
    GPUCanvasContext.prototype.getCurrentTexture = function () {
      const texture = present.call(this);
      if (this.canvas instanceof HTMLCanvasElement) {
        window.__presentedSurfaces.add(this.canvas);
      }
      return texture;
    };
  });
  await page.goto("/");
  await waitForCanvasEntrance(page);
  test.skip(
    !(await page.getByRole("radiogroup", { name: "Color scheme" }).count()),
    "WebGPU adapter unavailable"
  );
  const company = page.getByRole("button", {
    name: "Toggle Mosaic",
    exact: true,
  });

  await expect(company).not.toBeInViewport();
  await expect(company).toHaveCSS("filter", "none");

  const mosaicSurface = company.locator("[data-folder-lighting]");
  const mosaicPresented = () =>
    mosaicSurface.evaluate((canvas) =>
      window.__presentedSurfaces.has(canvas as HTMLCanvasElement)
    );

  const folder = page.locator('[data-card-stack-id="writing-stack"]');
  const cover = folder.locator('[data-lamp-shape="folder"]');
  const paper = folder.locator("[data-paper-frame] > canvas.z-10");

  await expect(cover).not.toBeInViewport();
  await expect
    .poll(() =>
      paper.evaluateAll(
        (layers) =>
          layers.length > 0 &&
          layers.every(
            (layer) =>
              layer instanceof HTMLCanvasElement &&
              window.__presentedSurfaces.has(layer) &&
              getComputedStyle(layer).opacity === "1"
          )
      )
    )
    .toBe(true);

  await page.mouse.move(5, 5);

  expect(await mosaicPresented()).toBe(false);

  await page.mouse.wheel(125, 0);

  await expect.poll(mosaicPresented).toBe(true);
  await expect(company).not.toBeInViewport();
  await expect(mosaicSurface).toHaveCSS("opacity", "1");

  const y = await cover.evaluate((el) => el.getBoundingClientRect().top);
  // Chromium halves the wheel delta at 2x DPR.
  await page.mouse.wheel(0, 2 * (y - 100));

  await expect(cover).toBeInViewport();
  await expect(paper.first()).toHaveCSS("opacity", "1");
});
