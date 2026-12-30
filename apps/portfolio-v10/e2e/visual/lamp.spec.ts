import { expect, type Page } from "@playwright/test";

import { test } from "../fixtures";
import { expectVisualSnapshot, waitForVisualStability } from "./helpers";
import { openLitDesk, openPlayground } from "./lamp-helpers";

// Day and night WebGPU references are specific to this machine's GPU.
// Retake rather than compare them on a different GPU.
test.use({ enableLamp: true });

const expandByKeyboard = async (page: Page, name: string) => {
  const toggle = page.getByRole("button", { name, exact: true });
  await toggle.press("Enter");
  await toggle.evaluate((element) => element.blur());

  await expect(toggle).toHaveAttribute("aria-expanded", "true");
};

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} desk`, () => {
    test("captures white oak", async ({ page }) => {
      await openLitDesk(page, scheme);
      await openPlayground(page);
      await page.getByRole("radio", { name: "Variants" }).click();
      await page.getByRole("checkbox", { name: "Apple Store" }).click();

      await expect(
        page.locator('[data-desk-background="white-oak"]')
      ).toBeAttached();

      await page.getByRole("button", { name: "Close playground" }).click();
      await page.mouse.move(0, 0);
      // The usual lamp tolerance misses even a threefold change in grain scale.
      await expectVisualSnapshot(page, `lamp-${scheme}-oak.png`, {
        threshold: scheme === "light" ? 0.055 : 0.035,
      });
      if (scheme === "light") {
        // Isolate the bare oak between Mintlify and RBC from the covers'
        // stochastic frost. The blue return at the right is only 3/255.
        await page.mouse.move(913, 495);
        await waitForVisualStability(page);

        await expect.soft(page).toHaveScreenshot("oak-contact.png", {
          clip: { height: 284, width: 38, x: 897, y: 320 },
          threshold: 0.004,
        });
      }
    });

    test("captures the lit desk", async ({ page }) => {
      await openLitDesk(page, scheme);
      await expectVisualSnapshot(page, `lamp-${scheme}-desk.png`);
    });

    test("captures the silver time machine", async ({ page }) => {
      await openLitDesk(page, scheme);
      await page.mouse.move(720, 500);
      await page.mouse.wheel(150, 520);
      await page.mouse.move(0, 0);
      const car = page.getByRole("button", {
        name: "Time travel to earlier portfolios",
      });

      await expect(car).toBeInViewport();

      await waitForVisualStability(page);

      await expect.soft(car).toHaveScreenshot(`lamp-${scheme}-timecar.png`, {
        threshold: 0.03,
      });
      await expect.soft(car).toMatchAriaSnapshot({
        name: `lamp-${scheme}-timecar.aria.yml`,
      });

      if (scheme === "light") {
        const box = await car.boundingBox();
        if (!box) {
          throw new Error("The time machine has no visible bounds");
        }
        await page.mouse.move(box.x + box.width * 0.22, box.y - 8);
        await waitForVisualStability(page);

        await expect.soft(car).toHaveScreenshot("lamp-light-timecar-near.png", {
          threshold: 0.03,
        });
        await expect.soft(car).toMatchAriaSnapshot({
          name: "lamp-light-timecar.aria.yml",
        });
      }
    });

    test("captures the lit GitHub stack", async ({ page }) => {
      await openLitDesk(page, scheme);
      await expandByKeyboard(page, "Toggle GitHub");
      await expectVisualSnapshot(page, `lamp-${scheme}-github-expanded.png`);
    });

    test("captures the lit writing folder", async ({ page }) => {
      await openLitDesk(page, scheme);
      await expandByKeyboard(page, "Toggle Thoughts folder");
      await expectVisualSnapshot(page, `lamp-${scheme}-writing-expanded.png`);
    });

    test("captures the lit swag collection", async ({ page }) => {
      await openLitDesk(page, scheme);
      await expandByKeyboard(page, "Toggle swag collection");
      await expectVisualSnapshot(page, `lamp-${scheme}-swag-expanded.png`);
    });

    test("captures an article reader over the lit desk", async ({ page }) => {
      await openLitDesk(page, scheme);
      await expandByKeyboard(page, "Toggle Thoughts folder");
      await page
        .getByRole("link", { exact: true, name: "Read Ephemeral Design" })
        .press("Enter");

      await expect(page.getByRole("dialog").locator("h1")).toHaveText(
        "Ephemeral Design"
      );
      await expect(page.locator("article[aria-busy]")).toHaveCount(0);

      await expectVisualSnapshot(page, `lamp-${scheme}-article-reader.png`);
    });

    test("captures the playground", async ({ page }) => {
      await openLitDesk(page, scheme);
      await openPlayground(page);

      await expect(
        page.getByRole("button", { name: "Close playground" })
      ).toBeVisible();

      await expectVisualSnapshot(page, `lamp-${scheme}-playground.png`);
    });
  });
}
