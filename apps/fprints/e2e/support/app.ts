import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

import {
  BACKEND_URL,
  PASSWORD,
  PUBLISHABLE_KEY,
  SECRET_KEY,
} from "./accounts.ts";
import { blueprintString, image } from "./fixtures.ts";

const LOCAL = new Set(["localhost", "127.0.0.1"]);
const IMAGES = "test-zone.b-cdn.net";
const PRINTS = "facorio-blueprints.firebaseio.com";

/** The app with every other site cut off, and uploaded images served locally. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(
      ({ hostname }) => !LOCAL.has(hostname),
      async (route) => {
        const { hostname, pathname } = new URL(route.request().url());
        if (hostname === IMAGES) {
          const stored = await storedImage(`https://${IMAGES}${pathname}`);
          await route.fulfill({ status: stored.status, body: image });
        } else if (hostname === PRINTS) {
          await route.fulfill({
            json: {
              title: "From the prints",
              descriptionMarkdown: "A belt",
              blueprintString: blueprintString("Prints belt"),
              imageUrl: "https://i.imgur.com/abc.png",
            },
          });
        } else if (route.request().resourceType() === "image") {
          await route.fulfill({ body: image, contentType: "image/png" });
        } else {
          await route.abort();
        }
      }
    );
    await use(page);
  },
});

export { expect } from "@playwright/test";

/** Whether Bunny's stand-in still has an uploaded image. */
export const storedImage = async (url: string) =>
  await fetch(
    `${BACKEND_URL}/outside/test.storage.bunnycdn.com${url.replace(`https://${IMAGES}`, "/test-zone")}`
  );

/** The rows of a table, private ones too unless read without the secret key. */
export const rows = async (query: string, key = SECRET_KEY) => {
  const response = await fetch(`${BACKEND_URL}/rest/v1/${query}`, {
    headers: { apikey: key },
  });
  return (await response.json()) as Record<string, unknown>[];
};
export const publicRows = async (query: string) =>
  await rows(query, PUBLISHABLE_KEY);

export const signIn = async (page: Page, { email }: { email: string }) => {
  await page.goto("/");
  await page.getByText("Login", { exact: true }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByRole("button", { name: "Create" })).toBeEnabled();
};

export const pickTag = async (page: Page, tag: string) => {
  await page.getByText("Select one or more tags").click();
  await page.getByRole("option", { name: tag }).click();
  await page.keyboard.press("Escape");
};

/** Opens the form and fills it in, without sending it. */
export const fillForm = async (page: Page, title: string) => {
  await page.getByRole("button", { name: "Create" }).click();
  await page
    .getByPlaceholder("Paste blueprint string here")
    .fill(blueprintString(title));
  await page.getByLabel("Title").fill(title);
  await page.getByRole("tab", { name: "Image file" }).click();
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "a.png", mimeType: "image/png", buffer: image });
  await pickTag(page, "belts");
};

/** Creates a blueprint through the form and waits for its page. */
export const create = async (
  page: Page,
  title: string,
  { isPrivate = false } = {}
) => {
  await fillForm(page, title);
  if (isPrivate) {
    await page.getByRole("checkbox").click();
  }
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/my-blueprints\/blueprint\//u);
  await expect(page.getByRole("heading", { name: title })).not.toHaveCount(0);
};

/** Pastes over what the focused field holds; needs clipboard permissions. */
export const paste = async (page: Page, text: string) => {
  await page.evaluate(async (value) => {
    await navigator.clipboard.writeText(value);
  }, text);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("ControlOrMeta+V");
};
