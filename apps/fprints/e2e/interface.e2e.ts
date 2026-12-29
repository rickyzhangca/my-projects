import { ada } from "./support/accounts.ts";
import { create, expect, paste, signIn, test } from "./support/app.ts";
import { bookString } from "./support/fixtures.ts";

test("picks components with the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("Search...").click();
  await page.getByRole("button", { name: "Advanced filters" }).click();
  await page.getByText("All components").first().click();

  const list = page.getByPlaceholder("Search components...");
  await list.fill("speed module 3");
  await expect(page.getByRole("option")).toHaveCount(1);
  await list.press("Enter");
  // The search stays for picking another, and Escape closes only the list.
  await expect(list).toHaveValue("speed module 3");
  await list.press("Escape");
  await expect(list).toBeHidden();

  await page.getByRole("button", { name: /^Search/u }).click();
  await expect(page).toHaveURL(/ic=speed-module-3/u);
});

test("presses one quick filter at a time", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("Search...").click();
  const beacon = page.getByRole("button", { name: "no-beacon", pressed: true });
  const platform = page.getByRole("button", {
    name: "space-platform",
    pressed: true,
  });
  await page.getByAltText("no-beacon").click();
  await expect(beacon).toBeVisible();
  await page.getByAltText("space-platform").click();
  await expect(platform).toBeVisible();
  await expect(beacon).toHaveCount(0);
});

test("signs in from the menu on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.locator("button:has(svg.lucide-user):visible").click();
  await page.getByRole("menuitem").getByText("Log in", { exact: true }).click();
  const email = page.getByLabel("Email");
  await email.pressSequentially("engineer@example.com");
  await expect(email).toHaveValue("engineer@example.com");
  await page.keyboard.press("Escape");
  await expect(email).toBeHidden();
});

test("gives each page its own title and tags", async ({ page }) => {
  await signIn(page, ada);
  await create(page, "titled");
  const canonical = page.locator('link[rel="canonical"]');
  await expect(page).toHaveTitle("titled | Fprints");
  await expect(canonical).toHaveAttribute("href", /\/blueprint\//u);
  await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);

  await expect
    .poll(async () => await page.locator("#page-data").textContent())
    .toContain('"name":"titled"');

  await page.keyboard.press("Escape");
  await expect(page).toHaveTitle("My prints");
  await expect(canonical).toHaveAttribute("href", /\/my-blueprints$/u);
  await expect(page.locator("#page-data")).toHaveCount(0);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(
    1
  );
});

test.describe("with a clipboard", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("copies from a book without opening it", async ({ page }) => {
    await signIn(page, ada);
    await page.getByRole("button", { name: "Create" }).click();
    await page.getByPlaceholder("Paste blueprint string here").click();
    await paste(page, bookString("A book", ["first", "second"]));
    const book = page.getByRole("button", { name: "A book" });
    const copy = page.locator('[data-umami-event="copied-blueprint-book"]');
    const before = await book.getAttribute("aria-expanded");
    await copy.click();
    await expect(page.getByText("Copied!")).toBeVisible();
    await expect(book).toHaveAttribute("aria-expanded", String(before));
    await book.press("Enter");
    await expect(book).not.toHaveAttribute("aria-expanded", String(before));
  });
});
