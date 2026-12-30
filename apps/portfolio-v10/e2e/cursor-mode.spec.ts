import { expect } from "@playwright/test";

import { expectCheckboxLabelGaps } from "./cursor-support";
import { test, waitForCanvasEntrance } from "./fixtures";

test.use({
  channel: "chromium",
  enableLamp: true,
  launchOptions: { args: ["--enable-unsafe-webgpu"] },
});
test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "requires desktop WebGPU to open Playground"
);

test.describe("Retina desk", () => {
  test.use({ deviceScaleFactor: 2 });
  test("background loads only on selection and respects reset during loading", async ({
    page,
  }) => {
    const requests: string[] = [];
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      "**/{white-oak,oak-fibres,oak-room}*.webp",
      async (route) => {
        requests.push(route.request().url());
        await pending;
        await route.continue();
      }
    );
    await page.goto("/");
    await waitForCanvasEntrance(page);
    await page.getByRole("button", { name: "Open playground" }).click();
    await page.getByRole("radio", { name: "Variants" }).click();
    const group = page.getByRole("group", { name: "Background" });
    await expectCheckboxLabelGaps(group, 2);
    const oak = group.getByRole("checkbox", { name: "Apple Store" });
    const laminate = group.getByRole("checkbox", { name: "IKEA" });
    const desk = page.locator("canvas[data-desk-background]");

    await expect(laminate).toBeChecked();
    expect(requests).toHaveLength(0);

    await oak.press("Space");

    await expect(oak).toBeChecked();
    await expect(oak).toBeFocused();
    await expect.poll(() => requests.length).toBe(3);

    await page.getByRole("button", { name: "Reset variants" }).click();

    await expect(laminate).toBeChecked();

    const loaded = page.waitForEvent("requestfinished", (request) =>
      request.url().includes("white-oak")
    );
    release();
    await loaded;

    await expect(desk).toHaveAttribute("data-desk-background", "laminate");

    await oak.click();

    await expect(desk).toHaveAttribute("data-material-wave", "white-oak");
    await expect(desk).toHaveAttribute("data-desk-background", "white-oak");

    const { width, height } = await page.evaluate(() => ({
      height: window.innerHeight,
      width: window.innerWidth,
    }));

    await expect(desk).toHaveJSProperty("width", width * 2);
    await expect(desk).toHaveJSProperty("height", height * 2);
    await expect(laminate).not.toBeChecked();

    await laminate.click();

    await expect(desk).toHaveAttribute("data-material-wave", "laminate");
    await expect(desk).toHaveAttribute("data-desk-background", "laminate");
    await expect(desk).toHaveJSProperty("width", width / 2);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await oak.click();

    await expect(desk).toHaveAttribute("data-desk-background", "white-oak");
    await expect(desk).not.toHaveAttribute("data-material-wave");
    expect(requests).toHaveLength(3);
  });
  test("a missing fibre map keeps the neutral desk and allows retry", async ({
    page,
  }) => {
    await page.route("**/oak-fibres*.webp", (route) => route.abort(), {
      times: 1,
    });
    await page.goto("/");
    await waitForCanvasEntrance(page);
    await page.getByRole("button", { name: "Open playground" }).click();
    await page.getByRole("radio", { name: "Variants" }).click();
    const oak = page.getByRole("checkbox", { name: "Apple Store" });
    await oak.click();

    await expect(page.getByRole("checkbox", { name: "IKEA" })).toBeChecked();
    await expect(oak).not.toBeChecked();

    await oak.click();

    await expect(page.locator("canvas[data-desk-background]")).toHaveAttribute(
      "data-desk-background",
      "white-oak"
    );
  });
});
