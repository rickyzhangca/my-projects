import { expect, test } from "@playwright/test";

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the home page says who Ricky is and what is missing", async ({
    page,
  }) => {
    await page.goto("/");
    const intro = page.locator(".portfolio-intro");

    await expect(intro).toHaveCSS("opacity", "1");
    await expect(intro).toContainText("a design engineer at GitHub");
    await expect(intro).toContainText("WebGPU");
    await expect(intro.getByRole("link", { name: "Resume" })).toBeInViewport();
  });
});

test("the words leave with the placeholder", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("button", { exact: true, name: "Open resume" })
  ).toBeAttached();
  await expect(page.locator(".portfolio-intro")).toHaveCount(0);
});
