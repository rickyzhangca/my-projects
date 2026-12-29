import type { Page } from "@playwright/test";

import { ada } from "./support/accounts.ts";
import { create, expect, fillForm, rows, signIn, test } from "./support/app.ts";

/** Fails the matching requests until the returned function is called. */
const breakRequests = async (page: Page, path: string, method: string) => {
  let isBroken = true;
  await page.route(
    ({ pathname }) => pathname.endsWith(path),
    async (route) => {
      if (isBroken && route.request().method() === method) {
        await route.fulfill({ status: 500, json: { message: "broken" } });
      } else {
        await route.fallback();
      }
    }
  );
  return () => {
    isBroken = false;
  };
};

const submit = async (page: Page) => {
  await page.getByRole("button", { name: "Create", exact: true }).click();
};

test("says that the image could not be uploaded, then saves", async ({
  page,
}) => {
  await signIn(page, ada);
  const repair = await breakRequests(page, "/fprints-bunny", "POST");
  await fillForm(page, "upload-retry");
  await submit(page);
  await expect(page.getByRole("alert")).toHaveText(/could not be uploaded/u);

  repair();
  await submit(page);
  await expect(page).toHaveURL(/\/my-blueprints\/blueprint\//u);
  expect(await rows("blueprints?title=eq.upload-retry")).toHaveLength(1);
});

test("leaves no second copy when saving again", async ({ page }) => {
  await signIn(page, ada);
  const repair = await breakRequests(page, "/blueprint_tags", "POST");
  await fillForm(page, "save-retry");
  await submit(page);
  await expect(page.getByRole("alert")).toHaveText(/could not be saved/u);
  expect(await rows("blueprints?title=eq.save-retry")).toHaveLength(0);

  repair();
  await submit(page);
  await expect(page).toHaveURL(/\/my-blueprints\/blueprint\//u);
  expect(await rows("blueprints?title=eq.save-retry")).toHaveLength(1);
});

test("says that a blueprint could not be deleted", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "stuck");
  await breakRequests(page, "/fprints-delete-image", "POST");
  await page.locator("svg.lucide-radiation").click();
  await page
    .getByRole("menuitem", { name: "Confirm delete this blueprint" })
    .click();
  await expect(page.getByRole("alert")).toHaveText(/could not be deleted/u);
  expect(await rows("blueprints?title=eq.stuck")).toHaveLength(1);
});
