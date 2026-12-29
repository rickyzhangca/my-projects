import type { Page } from "@playwright/test";

import { ada } from "./support/accounts.ts";
import { expect, signIn, test } from "./support/app.ts";
import { blueprintString, bookString } from "./support/fixtures.ts";

const openForm = async (page: Page) => {
  await signIn(page, ada);
  await page.getByRole("button", { name: "Create" }).click();
  return page.getByPlaceholder("Paste blueprint string here");
};

const paste = async (page: Page, text: string) => {
  await page.evaluate(async (value) => {
    await navigator.clipboard.writeText(value);
  }, text);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("ControlOrMeta+V");
};

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test("swaps a pasted book for a blueprint, then clears it", async ({
  page,
}) => {
  const input = await openForm(page);
  await input.click();
  await paste(page, bookString("A book", ["first", "second"]));
  await expect(page.getByRole("button", { name: "A book" })).toBeVisible();

  await input.click();
  await paste(page, blueprintString("On its own"));
  await expect(page.getByText("On its own")).toBeVisible();

  await paste(page, bookString("Another", ["third"]));
  await expect(page.getByRole("button", { name: "Another" })).toBeVisible();
  await input.fill("");
  await expect(input).toBeVisible();
});

test("takes a book of very large blueprints", async ({ page }) => {
  const input = await openForm(page);
  await input.click();
  await paste(page, bookString("Mega city", ["one", "two"], 150_000));
  await expect(page.getByRole("button", { name: "Mega city" })).toBeVisible({
    timeout: 20_000,
  });
});
