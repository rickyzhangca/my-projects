import { expect } from "@playwright/test";

import { test } from "../fixtures";
import { waitForRow } from "../time-machine-support";
import { expectVisualSnapshot, freezeVisibleVideosAtStart } from "./helpers";
import {
  button,
  expandByKeyboard,
  openDesk,
  scrollReaderToEnd,
  stubArchiveHosts,
} from "./interactions-helpers";

test.describe("inside opened items", () => {
  test.beforeEach(async ({ page }) => {
    await openDesk(page);
  });

  test("captures the end of an article in the reader", async ({ page }) => {
    await expandByKeyboard(page, "Toggle Thoughts folder");
    await page
      .getByRole("link", { exact: true, name: "Read Ephemeral Design" })
      .press("Enter");
    const dialog = page.getByRole("dialog");

    await expect(dialog.locator("h1")).toHaveText("Ephemeral Design");
    await expect(page.locator("article[aria-busy]")).toHaveCount(0);

    await scrollReaderToEnd(dialog.locator("[data-reader-viewport]"));
    await expectVisualSnapshot(page, "reader-article-end.png");
  });

  test("captures Moss World on its next project and from the dock", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await button(page, "Toggle fun projects").press("Enter");
    const mossWorld = page.getByRole("dialog", { name: "Moss World" });

    await expect(mossWorld).toBeVisible();

    await page.keyboard.press("ArrowRight");
    await freezeVisibleVideosAtStart(mossWorld.locator("video"));
    await expectVisualSnapshot(page, "moss-next-project.png", {
      // A picture of Apple's icons, which stay out of git.
      mask: [mossWorld.getByRole("img", { name: /^macOS Icon History/u })],
    });

    const dock = mossWorld.getByRole("navigation", {
      name: "Fun projects dock",
    });
    await dock.getByRole("button", { exact: true, name: "Slides" }).click();
    await page.mouse.move(0, 0);

    // The freeze passes at once while no video is on screen yet.
    await expect(mossWorld.locator("video")).toBeVisible();

    await freezeVisibleVideosAtStart(mossWorld.locator("video"));
    await expectVisualSnapshot(page, "moss-last-project.png");
  });

  test("captures the time machine stepping back and opening a version", async ({
    page,
  }) => {
    await stubArchiveHosts(page);
    const car = button(page, "Time travel to earlier portfolios");
    await car.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Time machine" });
    const older = dialog.getByRole("button", { name: "Older version" });

    await waitForRow(page);

    await expect(older).toBeVisible();

    // A step into the past focuses the most recent version; Enter opens it.
    await page.keyboard.press("ArrowRight");

    await expect(
      page.locator('[data-time-machine-window="v9"] button')
    ).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(dialog.locator("iframe")).toBeAttached();
    await expect
      .poll(() =>
        dialog
          .locator("iframe")
          .contentFrame()
          .locator("body")
          .textContent()
          .catch(() => "")
      )
      .toBe("Archived portfolio");

    await expectVisualSnapshot(page, "time-machine-version-open.png");

    // Back to the row, one version further back.
    await page.keyboard.press("Escape");

    await expect(
      page.locator('[data-time-machine-window="v9"] button')
    ).toBeFocused();

    await older.click();
    await page.mouse.move(0, 0);
    await expectVisualSnapshot(page, "time-machine-older.png");
  });

  test("captures a card dragged across the desk", async ({ page }) => {
    const cover = button(page, "Toggle Mintlify");
    const box = await cover.boundingBox();
    if (!box) {
      throw new Error("Mintlify cover has no rendered bounds");
    }
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 3 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 160, start.y + 120, { steps: 12 });
    await page.mouse.up();
    await page.mouse.move(0, 0);

    await expect(cover).toHaveAttribute("aria-expanded", "false");

    await expectVisualSnapshot(page, "drag-stack.png");
  });
});
