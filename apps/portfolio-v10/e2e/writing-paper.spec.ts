import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";
import { expandWriting } from "./writing-paper-support";

test("About clears Resume before opening and Resume lands on top", async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile || browserName !== "chromium", "Samples desktop motion");
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const resume = page.locator('[data-card-item-id="resume-item"]');
  const about = page.locator('[aria-label="Open about"]');
  const left = () => about.evaluate((el) => el.getBoundingClientRect().left);
  const start = await left();
  const paper = resume.locator("[data-paper-frame]");
  const box = await paper.evaluate((el) => el.getBoundingClientRect().toJSON());

  expect(start).toBeLessThan(box.right);

  const layer = await resume.evaluate((el) => el.style.zIndex);
  await page.mouse.move(box.left + 50, box.top + 50);
  await page.mouse.down();

  await expect(resume).toHaveCSS("z-index", layer);

  await about.evaluate((el) => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('[role="dialog"]')) {
        observer.disconnect();
        el.setAttribute("data-x", String(el.getBoundingClientRect().left));
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await page.mouse.up();

  await expect(page.getByRole("dialog")).toBeVisible();

  const x = await about.getAttribute("data-x");

  expect(Number(x)).toBeGreaterThanOrEqual(box.right);
  await expect(page.locator("[data-desk-covered]")).toBeAttached();

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(left).toBeCloseTo(start, 1);

  await paper.click({ position: { x: box.width - 12, y: 90 }, trial: true });
});

for (const kind of ["about", "resume", "writing"] as const) {
  test(`${kind} stays open when text selection ends outside the paper`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Requires a mouse text-selection gesture");
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (kind === "writing") {
      const { first } = await expandWriting(page);
      await first.press("Enter");
    } else {
      await page.goto("/");
      await waitForCanvasEntrance(page);
      await page
        .getByRole("button", { exact: true, name: `Open ${kind}` })
        .press("Enter");
    }
    const dialog = page.getByRole("dialog");

    await expect(dialog).toBeVisible();

    const paragraph = dialog.locator("article p").first();

    await expect(paragraph).toHaveCSS("cursor", "auto");

    const readerLink = dialog.locator("article a[href]").first();

    await expect(readerLink).toHaveCSS("cursor", "default");

    const start = await paragraph.evaluate((element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const text = walker.nextNode();
      if (!text || (text.textContent?.length ?? 0) < 3) {
        throw new Error("Reader paragraph has no selectable text");
      }
      const range = document.createRange();
      range.setStart(text, 2);
      range.setEnd(text, 3);
      const bounds = range.getBoundingClientRect();
      return { x: bounds.x, y: bounds.y + bounds.height / 2 };
    });
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(5, start.y, { steps: 10 });
    await page.mouse.up();

    await expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(
      await page.evaluate(() => window.getSelection()?.toString().length ?? 0)
    ).toBeGreaterThan(0);

    await page.mouse.click(5, start.y);

    await expect(dialog).toHaveCount(0);

    if (kind === "writing") {
      await expect(page).toHaveURL("/");
    }
  });
}
