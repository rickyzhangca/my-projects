import { ada } from "./support/accounts.ts";
import { expect, pickTag, rows, signIn, test } from "./support/app.ts";

const sites = [
  {
    site: "Factorio Bin",
    url: "https://factoriobin.com/post/abc123",
    title: "From the bin",
  },
  {
    site: "Factorio School",
    url: "https://www.factorio.school/view/-school1",
    title: "From the school",
  },
  {
    site: "Factorio Prints",
    url: "https://factorioprints.com/view/-prints1",
    title: "From the prints",
  },
];

for (const { site, url, title } of sites) {
  test(`imports from ${site} and posts it`, async ({ page }) => {
    await signIn(page, ada);
    await page.locator("svg.lucide-chevron-down").first().click();
    await page.getByRole("menuitem", { name: `Import from ${site}` }).click();
    await page.getByLabel("Paste URL").fill(url);
    await page.getByRole("button", { name: "Import", exact: true }).click();

    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(title);
    await pickTag(page, "belts");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page).toHaveURL(/\/my-blueprints\/blueprint\//u);
    expect(await rows(`blueprints?title=eq.${title}`)).toMatchObject([
      { remixed_from_url: url, user_id: ada.id },
    ]);
  });
}

test("says so when a blueprint can't be imported", async ({ page }) => {
  await signIn(page, ada);
  await page.locator("svg.lucide-chevron-down").first().click();
  await page
    .getByRole("menuitem", { name: "Import from Factorio Bin" })
    .click();
  await page
    .getByLabel("Paste URL")
    .fill("https://factoriobin.com/post/missing");
  await page.getByRole("button", { name: "Import", exact: true }).click();

  await expect(page.getByText("Couldn't import this blueprint")).toBeVisible();
});
