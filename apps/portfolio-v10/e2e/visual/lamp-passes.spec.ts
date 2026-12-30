import { expect, type Page } from "@playwright/test";

import { test } from "../fixtures";
import { expectVisualSnapshot } from "./helpers";
import { openLitDesk, openPlayground } from "./lamp-helpers";

// Day and night WebGPU references are specific to this machine's GPU.
// Retake rather than compare them on a different GPU.
test.use({ enableLamp: true });

test("captures the cursor variants", async ({ page }) => {
  await openLitDesk(page, "light");
  await openPlayground(page);
  await page.getByRole("radio", { name: "Variants", exact: true }).click();

  await expect(
    page.getByRole("checkbox", { name: "More native" })
  ).toBeChecked();

  await page.mouse.move(0, 0);
  await expectVisualSnapshot(page, "lamp-cursor-variants.png");
});

// The playground's Render panel relights the whole desk; each pass is its own
// look of every lit surface, so each gets a state (by day: the passes do not
// depend on the scheme beyond the light they are keyed by).
test.describe("render passes", () => {
  const openRenderPanel = async (page: Page) => {
    await openLitDesk(page, "light");
    await openPlayground(page);
    await page.getByRole("radio", { name: "Render", exact: true }).click();

    await expect(
      page.getByRole("checkbox", { name: "Final", exact: true })
    ).toBeChecked();
  };

  for (const pass of ["Clay", "Normals", "Albedo", "Occlusion", "Height"]) {
    test(`captures the ${pass.toLowerCase()} pass`, async ({ page }) => {
      await openRenderPanel(page);
      const option = page.getByRole("checkbox", { name: pass, exact: true });
      await option.click();

      await expect(option).toBeChecked();

      await page.mouse.move(0, 0);
      await expectVisualSnapshot(page, `lamp-pass-${pass.toLowerCase()}.png`);
    });
  }

  // Redraws flashes each surface as it presents a frame, so it is left out.
  test("captures the shadow proxy and light rig overlays", async ({ page }) => {
    await openRenderPanel(page);
    for (const overlay of ["Shadow proxies", "Light rig"]) {
      const toggle = page.getByRole("switch", { name: overlay, exact: true });
      await toggle.click();

      await expect(toggle).toBeChecked();
    }
    await page.mouse.move(0, 0);
    await expectVisualSnapshot(page, "lamp-overlays.png");
  });
});
