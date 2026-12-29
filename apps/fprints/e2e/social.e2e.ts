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

test("clears the text of a deleted comment and keeps its reply", async ({
  page,
}) => {
  await signIn(page, ada);
  await create(page, "regretted");
  const [row] = await rows("blueprints?title=eq.regretted");
  const comments = `comments?blueprint_id=eq.${String(row?.id)}`;
  const write = async (text: string) => {
    await page.getByPlaceholder("Add a comment").first().fill(text);
    await page.getByRole("button", { name: "Comment", exact: true }).click();
    await expect(page.getByText(text)).toBeVisible();
  };
  await page.getByText("Add a comment").click();
  await write("My secret");
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await write("A reply");

  await page
    .getByText("My secret")
    .locator("..")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(page.getByText("A deleted comment")).toBeVisible();
  await expect(page.getByText("A reply")).toBeVisible();
  expect(await rows(`${comments}&is_deleted=eq.true`)).toMatchObject([
    { content: "" },
  ]);
  expect(await rows(`${comments}&is_deleted=eq.false`)).toMatchObject([
    { content: "A reply" },
  ]);
});
