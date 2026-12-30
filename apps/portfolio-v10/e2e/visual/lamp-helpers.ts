import { expect, type Page } from "@playwright/test";

import { waitForCanvasEntrance } from "../fixtures";
import { waitForVisualFonts } from "./helpers";

export const openLitDesk = async (page: Page, scheme: "light" | "dark") => {
  await page.addInitScript((saved) => {
    localStorage.setItem("color-scheme", JSON.stringify(saved));
  }, scheme);
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await waitForVisualFonts(page);
  const hasAdapter = await page.evaluate(
    async () => !!(await navigator.gpu?.requestAdapter())
  );
  if (!hasAdapter) {
    throw new Error(
      "WebGPU adapter unavailable: the lamp states need a GPU-backed Chromium"
    );
  }

  await expect(page.locator("html")).toHaveAttribute(
    "data-lighting",
    scheme === "dark" ? "nocturne" : "lamp"
  );
};

export const openPlayground = (page: Page) =>
  page.getByRole("button", { name: "Open playground", exact: true }).click();
