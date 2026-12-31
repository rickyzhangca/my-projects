import { ada } from "./support/accounts.ts";
import { create, expect, rows, signIn, test } from "./support/app.ts";

test("gives a blueprint opened by its address the page to itself", async ({
  page,
}) => {
  await signIn(page, ada);
  await create(page, "alone");
  await page.goto("/");
  await create(page, "neighbour");
  const [row] = await rows("blueprints?title=eq.alone");

  await page.goto(`/blueprint/${String(row?.id)}`);
  await expect(
    page.getByRole("heading", { name: "alone", level: 1 })
  ).toBeVisible();
  await expect(page.getByText("neighbour")).toHaveCount(0);

  await page.getByRole("button", { name: "ESC" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("neighbour").first()).toBeVisible();

  // Opened from the home page, it lies over it.
  await page.getByText("neighbour").first().click();
  await expect(page).toHaveURL(/\/blueprint\//u);
  await expect(page.getByText("alone", { exact: true })).not.toHaveCount(0);
});

test("titles a user's page by name and closes it to the home page", async ({
  page,
}) => {
  await signIn(page, ada);
  await create(page, "of ada");
  const [profile] = await rows(`user_profiles?user_id=eq.${ada.id}`);

  await page.goto(`/user/${ada.id}`);
  await expect(page).toHaveTitle(
    `${String(profile?.handle)}'s Factorio blueprints | Fprints`
  );
  await expect(page.getByText("of ada").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("/");
});
