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

test("a quick click whose mouse slides still closes the folder", async ({
  page,
}) => {
  const { cover, label } = await openFolder(page);
  const x = label.x + label.width + 60;
  const y = label.y + label.height / 2 + 4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 14, y, { steps: 3 });
  await page.mouse.up();

  await expect(cover).toHaveAttribute("aria-expanded", "false");
});

test("in the open bag, only the stickers themselves keep it open", async ({
  page,
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) < 640,
    "phones have no swag collection"
  );
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const cover = page.getByRole("button", { name: "Toggle swag collection" });
  await cover.click();

  await expect(cover).toHaveAttribute("aria-expanded", "true");

  await page.waitForTimeout(2500);
  // Two spots on a round sticker's box: on the sticker, and in its corner.
  const box = await page.locator('[data-swag-index="5"] img').boundingBox();
  if (!box) {
    throw new Error("The sticker is missing");
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);

  await expect(cover).toHaveAttribute("aria-expanded", "true");

  await page.mouse.click(box.x + 12, box.y + 12);

  await expect(cover).toHaveAttribute("aria-expanded", "false");
});
