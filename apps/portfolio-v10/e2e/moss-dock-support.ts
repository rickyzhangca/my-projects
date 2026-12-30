import { expect, type Page } from "@playwright/test";

import { waitForCanvasEntrance } from "./fixtures";

export const HEIGHT = 900;

/** Phones have no paper plane: a narrow dock is a window made narrow. */
export const openMoss = async (page: Page, width: number) => {
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await page.locator("[data-paper-plane]").click();

  await expect(page.locator("[data-moss-dock]")).toBeVisible({
    timeout: 15_000,
  });

  await page.mouse.move(4, 4);
  await page.setViewportSize({ height: HEIGHT, width });
  await page.waitForTimeout(400);
};

/** The dock as it is seen: its ends, scroll, and icons from left to right. */
export const readDock = (page: Page) =>
  page.locator("[data-moss-dock]").evaluate((dock) => {
    const { left, right } = dock.getBoundingClientRect();
    const items = [
      ...dock.querySelectorAll<HTMLElement>("[data-moss-dock-item]"),
    ]
      .map((item) => {
        const box = item.getBoundingClientRect();
        return {
          name: item.ariaLabel ?? "",
          size: box.height,
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
        };
      })
      .toSorted((a, b) => a.x - b.x);
    return {
      items,
      left,
      names: items.map(({ name }) => name),
      right,
      scroll: dock.querySelector("[data-moss-dock-scroller]")?.scrollLeft ?? 0,
      scrolls: dock.hasAttribute("data-scrolls"),
      tallest: Math.max(...items.map(({ size }) => size)),
    };
  });
