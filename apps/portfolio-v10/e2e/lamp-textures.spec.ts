import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

const LAMP_MODULE = /\/assets\/lamp-desk-.*\.js$/u;
const CAR_PRT = /\/assets\/delorean-prt-.*\.avif$/u;
const ID_PRT = /\/assets\/id1-prt-.*\.webp$/u;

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

test("visible textures start before the lamp module arrives and share DOM image requests", async ({
  page,
}) => {
  test.skip(Boolean(process.env.PW_DEV), "Checks production assets");
  await page.setViewportSize({ width: 1440, height: 1450 });
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  let release: (() => void) | undefined;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(LAMP_MODULE, async (route) => {
    await blocked;
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect
      .poll(() =>
        [LAMP_MODULE, CAR_PRT, ID_PRT].every((pattern) =>
          urls.some((url) => pattern.test(url))
        )
      )
      .toBe(true);
    await expect(page.locator('[data-entrance="waiting"]')).toBeAttached();
  } finally {
    release?.();
  }
  await waitForCanvasEntrance(page);

  await expect(page.locator("html")).toHaveAttribute(
    "data-lighting",
    "nocturne"
  );

  for (const pattern of [CAR_PRT, ID_PRT]) {
    expect(urls.filter((url) => pattern.test(url))).toHaveLength(1);
  }
});

test("a car below the fold warms after the first wave starts", async ({
  page,
}) => {
  test.skip(Boolean(process.env.PW_DEV), "Checks production assets");
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.querySelector('[data-entrance="playing"]')) {
        performance.mark("wave-start");
        observer.disconnect();
      }
    }).observe(document, {
      attributeFilter: ["data-entrance"],
      subtree: true,
    });
  });
  const car = page.waitForRequest(CAR_PRT);
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const url = (await car).url();

  await expect
    .poll(() =>
      page.evaluate((src) => {
        const [wave] = performance.getEntriesByName("wave-start");
        const [request] = performance.getEntriesByName(src, "resource");
        return wave && request && request.startTime >= wave.startTime;
      }, url)
    )
    .toBe(true);
});
