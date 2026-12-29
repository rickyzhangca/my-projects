import type { Page } from "@playwright/test";

import { ada, bob } from "./support/accounts.ts";
import {
  create,
  expect,
  publicRows,
  rows,
  signIn,
  storedImage,
  test,
} from "./support/app.ts";

const find = async (title: string) => {
  const [row] = await rows(`blueprints?title=eq.${title}`);
  return row;
};

const remove = async (page: Page) => {
  await page.locator("svg.lucide-radiation").click();
  await page
    .getByRole("menuitem", { name: "Confirm delete this blueprint" })
    .click();
};

test("creates a blueprint with an uploaded image and a tag", async ({
  page,
}) => {
  await signIn(page, ada);
  await create(page, "created");

  const row = await find("created");
  expect(row).toMatchObject({ user_id: ada.id, is_public: true });
  const stored = await storedImage(String(row?.image_url));
  expect(stored.status).toBe(200);
  expect(
    await rows(`blueprint_tags?blueprint_id=eq.${String(row?.id)}`)
  ).toHaveLength(1);
});

test("keeps a private blueprint from everyone else", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "hidden", { isPrivate: true });

  expect(await find("hidden")).toMatchObject({ is_public: false });
  expect(await publicRows("blueprints?title=eq.hidden")).toEqual([]);
  expect(await publicRows("blueprint_details?title=eq.hidden")).toEqual([]);
});

test("edits a blueprint", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "before");
  await page.getByRole("button", { name: "Edit" }).last().click();
  await page.getByLabel("Title").fill("after");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("heading", { name: "after" })).not.toHaveCount(0);
  const row = await find("after");
  expect(
    await rows(`blueprint_tags?blueprint_id=eq.${String(row?.id)}`)
  ).toHaveLength(1);
});

test("deletes a blueprint and its image", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "doomed");
  const row = await find("doomed");
  await remove(page);

  await expect(page).toHaveURL(/\/my-blueprints$/u);
  expect(await find("doomed")).toBeUndefined();
  const stored = await storedImage(String(row?.image_url));
  expect(stored.status).toBe(404);
});

test("deletes a blueprint that has comments", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "discussed");
  await page.getByText("Add a comment").click();
  await page.getByPlaceholder("Add a comment").fill("Nice belt");
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(page.getByText("Nice belt")).toBeVisible();
  await remove(page);

  await expect(page).toHaveURL(/\/my-blueprints$/u);
  expect(await find("discussed")).toBeUndefined();
});

test("offers no edit or delete on someone else's blueprint", async ({
  page,
}) => {
  await signIn(page, ada);
  await create(page, "hers");
  const row = await find("hers");
  await page.evaluate(() => {
    localStorage.clear();
  });
  await signIn(page, bob);
  await page.goto(`/blueprint/${String(row?.id)}`);

  await expect(page.getByText("Add a comment")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
});
