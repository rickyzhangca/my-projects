import { expect } from "@playwright/test";

import { test } from "./fixtures";
import {
  ARTICLE_BODY_MODULE_PATTERN,
  expandWriting,
} from "./writing-paper-support";

test("bounded previews stay on the card without loading full MDX", async ({
  page,
}) => {
  const requests: { type: string; pathname: string }[] = [];
  page.on("request", (request) => {
    requests.push({
      pathname: new URL(request.url()).pathname,
      type: request.resourceType(),
    });
  });
  await expandWriting(page);
  const card = page.locator('a[href="/writing/en/verification-asymmetry"]');

  await expect(card).toBeVisible();
  await expect(card).toContainText("My first job was designing the UI");
  expect(
    requests.filter(
      (request) =>
        request.type === "script" &&
        ARTICLE_BODY_MODULE_PATTERN.test(request.pathname)
    )
  ).toHaveLength(0);
});

test("closing and immediately opening a sibling keeps both projections and the folder usable", async ({
  browserName,
  page,
  isMobile,
}) => {
  const { first, folder } = await expandWriting(page);
  await first.press("Enter");
  const firstDialog = page.getByRole("dialog", {
    exact: true,
    name: "Ephemeral Design",
  });

  await expect(firstDialog.locator("[data-paper-content]")).toHaveCSS(
    "overflow",
    "visible"
  );

  await firstDialog.getByRole("button", { name: "Close reader" }).click();

  await expect(page).toHaveURL("/");

  const next = page.getByRole("link", {
    exact: true,
    name: "Read Verification asymmetry",
  });
  // Hosted WebKit and Firefox move the card several pixels per frame, so a
  // click aimed at it can land on the canvas and collapse the folder.
  if (isMobile || browserName !== "chromium") {
    await next.press("Enter");
  } else {
    // Wait for the returning card to enter the viewport, not for it to settle.
    await expect(next).toBeInViewport();

    const exitingDialog = page.locator('[role="dialog"]');

    await expect(exitingDialog).toHaveCount(1);
    await expect(exitingDialog).toHaveCSS("pointer-events", "none");

    // Bypass only the stability wait, exercising a pointer during the old exit.
    await next.click({ force: true });
  }
  const nextDialog = page.getByRole("dialog", {
    exact: true,
    name: "Verification asymmetry",
  });

  await expect(nextDialog).toBeVisible();
  await expect(nextDialog.locator("[data-paper-content]")).toHaveCSS(
    "overflow",
    "visible"
  );
  await expect(nextDialog.locator("[data-paper-content]")).toHaveCount(1);

  await page.keyboard.press("Escape");

  await expect(nextDialog).toHaveCount(0);
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await expect(next).toBeFocused();
});

test("reduced motion keeps the inset without trapping or clipping the reader", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { first, folder } = await expandWriting(page);
  await first.press("Enter");
  const dialog = page.getByRole("dialog", {
    exact: true,
    name: "Ephemeral Design",
  });

  await expect(dialog).toBeVisible();
  await expect(dialog.locator("[data-paper-surface]")).toHaveCSS(
    "transform",
    "none"
  );
  await expect(dialog.locator("[data-paper-content]")).toHaveCSS(
    "transform",
    "none"
  );
  await expect(dialog.locator("[data-paper-halo]")).toHaveCount(0);
  await expect(dialog.locator("[data-reader-viewport]")).toBeFocused();

  await page.keyboard.press("Escape");

  await expect(dialog).toHaveCount(0);
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await expect(first).toBeFocused();
});
