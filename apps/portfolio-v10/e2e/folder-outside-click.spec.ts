import { expect, type Page } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

const openFolder = async (page: Page) => {
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const cover = page.getByRole("button", { name: "Toggle GitHub" });
  await cover.click();
  await expect(cover).toHaveAttribute("aria-expanded", "true");
  // The prints and the camera come to rest.
  await page.waitForTimeout(1500);
  const label = await page
    .locator('[data-card-stack-id="github-stack"] span.font-medium')
    .first()
    .boundingBox();
  if (!label) {
    throw new Error("The first print has no label");
  }
  return { cover, label };
};

// Each print's box also spans the desk to the right of its label.
test("a click on the bare desk beside a print's label closes the folder", async ({
  page,
}) => {
  const { cover, label } = await openFolder(page);
  await page.mouse.click(
    label.x + label.width + 60,
    label.y + label.height / 2 + 4
  );
  await expect(cover).toHaveAttribute("aria-expanded", "false");
});

test("a click on a print or its label leaves the folder open", async ({
  page,
}) => {
  const { cover, label } = await openFolder(page);
  await page.mouse.click(label.x + 10, label.y + label.height / 2);
  await page.mouse.click(label.x + 40, label.y - 80);
  await page.waitForTimeout(300);
  await expect(cover).toHaveAttribute("aria-expanded", "true");
});
