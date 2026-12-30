import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

const DESK_RENDERER = /\/assets\/(?:badge|car|id1)-renderer-.*\.js$/u;
test.use({
  channel: "chromium",
  colorScheme: "dark",
  enableLamp: true,
  launchOptions: { args: ["--enable-unsafe-webgpu"] },
});

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "desktop WebGPU startup"
);

test("a cold GPU lights the desk before the wave", async ({ page }) => {
  const rendererRequests: string[] = [];
  page.on("request", (request) => {
    if (DESK_RENDERER.test(request.url())) {
      rendererRequests.push(request.url());
    }
  });
  await page.addInitScript(() => {
    const { gpu } = navigator;
    const request = gpu.requestAdapter.bind(gpu);
    gpu.requestAdapter = async (options) => {
      await new Promise((resolve) => setTimeout(resolve, 1800));
      return await request(options);
    };
    new MutationObserver((records, observer) => {
      if (records.some(({ oldValue }) => oldValue === "waiting")) {
        const glass = document.querySelector(
          '[data-card-stack-id="github-stack"] canvas[data-folder-lighting]'
        );
        performance.mark("first-wave", {
          detail: {
            mode: document.documentElement.dataset.lighting ?? "off",
            opacity: glass && getComputedStyle(glass).opacity,
          },
        });
        observer.disconnect();
      }
    }).observe(document, {
      attributeFilter: ["data-entrance"],
      attributeOldValue: true,
      subtree: true,
    });
  });
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const firstWave = await page.evaluate(() => {
    const [mark] = performance.getEntriesByName("first-wave");
    return mark instanceof PerformanceMark ? mark.detail : null;
  });

  expect(firstWave).toEqual({ mode: "nocturne", opacity: "1" });
  expect(rendererRequests).toEqual([]);
});

test("same-size sleeves share one frost gap while their cards move", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const entries = new WeakMap<GPURenderPipeline, string>();
    const { createRenderPipelineAsync } = GPUDevice.prototype;
    GPUDevice.prototype.createRenderPipelineAsync = async function (
      descriptor
    ) {
      const pipeline = await createRenderPipelineAsync.call(this, descriptor);
      const name = descriptor.fragment?.entryPoint;
      const sleeve = descriptor.fragment?.constants?.TRANSMISSIVE;
      if (sleeve !== undefined) {
        performance.mark(sleeve ? "sleeve-pipeline" : "folio-pipeline");
      }
      if (name === "fsFrostGap" || name === "fsCompositeInner") {
        entries.set(pipeline, name);
      }
      return pipeline;
    };
    const { setPipeline } = GPURenderPassEncoder.prototype;
    GPURenderPassEncoder.prototype.setPipeline = function (pipeline) {
      const name = entries.get(pipeline);
      if (name) {
        performance.mark(name);
      }
      setPipeline.call(this, pipeline);
    };
  });
  const count = (name: string) =>
    page.evaluate((key) => performance.getEntriesByName(key).length, name);
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const initial = await count("fsCompositeInner");

  expect(initial).toBeGreaterThan(1);
  expect(await count("fsFrostGap")).toBe(1);
  expect(await count("sleeve-pipeline")).toBe(1);
  expect(await count("folio-pipeline")).toBe(0);

  await page.getByRole("button", { name: "Toggle GitHub" }).press("Enter");

  await expect
    .poll(() => count("fsCompositeInner"))
    .toBeGreaterThan(initial + 2);
  expect(await count("fsFrostGap")).toBe(1);
});

test("a stalled device falls back before showing the desk", async ({
  page,
}) => {
  await page.addInitScript(() => {
    GPUAdapter.prototype.requestDevice = () => new Promise(() => undefined);
  });
  await page.goto("/");
  const room = page.locator("[data-lamp-room]");

  await expect(room).toBeAttached();
  await expect(page.locator('[data-entrance="waiting"]')).toBeAttached();

  await waitForCanvasEntrance(page);

  await expect(room).not.toBeAttached();
  await expect(page.locator("html")).toHaveAttribute("data-lighting", "off");
  await expect(page.getByRole("note")).toHaveText(
    "You are viewing a simplified version"
  );
});
