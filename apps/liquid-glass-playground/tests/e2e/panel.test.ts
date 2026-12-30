// The panel itself: what a person does with it.
import type { Page } from "@playwright/test";

import { expect, test } from "../support/lab.ts";

test.use({ viewport: { width: 1100, height: 700 } });

const popup = "[data-glass-popup]";
const now = (page: Page) => page.getByLabel("The glass now");

for (const [scene, control] of [
  ["popup", "Open"],
  ["menu", "Menu"],
] as const) {
  test(`steps through an opening: ${scene}`, async ({ page }) => {
    await page.goto(`/?scene=${scene}&v.popup.tempo=quick`);
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("button", { name: control, exact: true }).click();
    await page.getByRole("button", { name: "Ten frames on" }).click();
    await page.getByRole("button", { name: "One frame on" }).click();

    await expect(now(page)).toHaveValue(/a frame is due/u);
    await expect(page.locator(popup)).toBeVisible();
    await expect(async () => {
      await page.getByRole("button", { name: "Ten frames on" }).click();

      await expect(now(page)).toHaveValue(/At rest/u, { timeout: 700 });
    }).toPass({ timeout: 30_000 });
    await expect(page.locator(popup)).toBeVisible();
  });
}

test("the address holds all that is set", async ({ page }) => {
  await page.goto("/?scene=card");
  await page.getByLabel("Preset").selectOption("Icons site, submenu");
  await page.getByRole("spinbutton", { name: "Tint, exact" }).fill("0.3");
  await page.getByRole("button", { name: "Dark", exact: true }).click();

  // (It is written a moment later.)
  await expect(page).toHaveURL(/theme=dark.*v\.tint=0\.3/u);

  await page.reload();

  await expect(
    page.getByRole("spinbutton", { name: "Tint, exact" })
  ).toHaveValue("0.3");
  await expect(page.getByLabel("Preset")).toHaveValue("-1");
  await expect(page.locator("html")).toHaveClass(/dark/u);

  await page.getByRole("button", { name: "Reset", exact: true }).click();

  await expect(page.getByLabel("Preset")).toHaveValue("none");
});
