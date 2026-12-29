import { ada } from "./support/accounts.ts";
import { create, expect, rows, signIn, test } from "./support/app.ts";

test("likes and collects a blueprint", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "liked");
  const [row] = await rows("blueprints?title=eq.liked");
  const mine = `blueprint_id=eq.${String(row?.id)}`;

  await page.locator('[data-umami-event="liked"]:visible').last().click();
  await expect
    .poll(async () => await rows(`likes?${mine}`))
    .toMatchObject([{ user_id: ada.id }]);
  await page.locator('[data-umami-event="collected"]:visible').last().click();
  await expect
    .poll(async () => await rows(`collection_blueprints?${mine}`))
    .toHaveLength(1);
});

test("leaves out blueprints by tag in search", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "tagged");
  const [tag] = await rows("tags?name=eq.belts");
  const [other] = await rows("tags?name=eq.trains");

  await page.goto(`/search?et=${String(other?.id)}`);
  await expect(page.getByText("tagged").first()).toBeVisible();
  await page.goto(`/search?et=${String(tag?.id)}`);
  await expect(page.getByText("No results found")).toBeVisible();
});
