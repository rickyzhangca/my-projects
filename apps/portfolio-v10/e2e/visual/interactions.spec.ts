import { expect } from "@playwright/test";

import { test } from "../fixtures";
import { expectVisualSnapshot } from "./helpers";
import {
  button,
  expandByKeyboard,
  hoverCentre,
  openDesk,
} from "./interactions-helpers";

/**
 * What the desk looks like during and after interactions: hover and press
 * states, the second step inside opened items and a dragged card. The
 * resting states, and the invariants that must land on them, live in
 * canvas.spec.ts.
 */
test.describe("hover and press", () => {
  test.beforeEach(async ({ page }) => {
    await openDesk(page);
  });

  test("captures a folder peeking under the pointer", async ({ page }) => {
    await hoverCentre(page, button(page, "Toggle Thoughts folder"));
    await expectVisualSnapshot(page, "hover-folder-peek.png");
  });

  test("captures a company stack under the pointer", async ({ page }) => {
    await hoverCentre(page, button(page, "Toggle GitHub"));
    await expectVisualSnapshot(page, "hover-stack.png");
  });

  test("captures the swag bag unzipping under the pointer", async ({
    page,
  }) => {
    await hoverCentre(page, button(page, "Toggle swag collection"));
    // The film and the pile are a live simulation stepped by frame timing:
    // repeated runs of one build differ by a few edge pixels (8 seen). A real
    // change to the bag moves thousands (unzipping itself moves ~9,600).
    await expectVisualSnapshot(page, "hover-swag-bag.png", {
      maxDiffPixels: 100,
    });
  });

  test("captures the paper plane under the pointer", async ({ page }) => {
    await hoverCentre(
      page,
      button(page, "Toggle fun projects").locator("[data-paper-plane]")
    );
    await expectVisualSnapshot(page, "hover-paper-plane.png");
  });

  test("captures an ID-9 paddle under the pointer", async ({ page }) => {
    await hoverCentre(page, page.getByRole("link", { name: "LinkedIn" }));
    await expectVisualSnapshot(page, "hover-id9-paddle.png");
  });

  test("captures an ID-9 paddle held down", async ({ page }) => {
    await hoverCentre(
      page,
      page.getByRole("link", { exact: true, name: "GitHub" })
    );
    await page.mouse.down();
    await expectVisualSnapshot(page, "press-id9-paddle.png");
    await page.mouse.up();
  });

  test("captures a sticker naming itself in the swag collection", async ({
    page,
  }) => {
    await expandByKeyboard(page, "Toggle swag collection");
    const sticker = page
      .locator('[data-swag-stack-id] [data-slot="tooltip-trigger"]')
      .first();

    await expect(sticker).toBeVisible();

    await hoverCentre(page, sticker);

    await expect(page.locator('[data-slot="tooltip-popup"]')).toHaveCount(1);

    await expectVisualSnapshot(page, "hover-swag-sticker.png");
  });

  test("captures an article card lifting in the open folder", async ({
    page,
  }) => {
    await expandByKeyboard(page, "Toggle Thoughts folder");
    const card = page.getByRole("link", {
      exact: true,
      name: "Read Ephemeral Design",
    });

    await expect(card).toBeVisible();

    await hoverCentre(page, card);
    await expectVisualSnapshot(page, "hover-article-card.png");
  });
});
