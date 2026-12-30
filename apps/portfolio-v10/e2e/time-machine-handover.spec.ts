import { expect, type Page } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";
import { canvasWindow, openTimeMachine } from "./time-machine-support";

const FRAME_MS = 16;

/**
 * How far half of two pictures' channels are apart at least, 0 to 255: the
 * charge's bolts flicker over a few of them, a change of material is in most.
 */
const getDifference = async (page: Page, pictures: readonly Buffer[]) => {
  const blank = await page.context().newPage();
  const difference = await blank.evaluate(
    async (sources) => {
      const [before, after] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const { height, width } = image;
          const context = new OffscreenCanvas(width, height).getContext("2d");
          context?.drawImage(image, 0, 0);
          return context?.getImageData(0, 0, width, height).data ?? [];
        })
      );
      const apart = Array.from(before, (value, index) =>
        Math.abs(value - (after[index] ?? 0))
      ).filter((_, index) => index % 4 < 3);
      apart.sort((a, b) => a - b);
      return apart[Math.floor(apart.length / 2)];
    },
    pictures.map((picture) => picture.toString("base64"))
  );
  await blank.close();
  return difference;
};

test("the 3D car takes over from the desk's without a visible change", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "follows the camera on desktop Chromium"
  );
  await page.clock.install();
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const car = await openTimeMachine(page, { cinematic: true, click: false });
  const layer = page.locator("[data-time-machine-journey]");
  // Charged, and its 3D self there to take over at once.
  await page.waitForTimeout(3000);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 50));
  const box = await car.boundingBox();
  if (!box) {
    throw new Error("the toy time machine is missing");
  }
  // Its body alone, clear of the light round it.
  const clip = {
    height: box.height * 0.64,
    width: box.width * 0.84,
    x: box.x + box.width * 0.08,
    y: box.y + box.height * 0.18,
  };
  const before = await page.screenshot({ clip });
  // As much as the charge alone changes from one moment to the next.
  await page.clock.runFor(FRAME_MS * 4);
  const later = await page.screenshot({ clip });
  const usual = await getDifference(page, [before, later]);

  await page.mouse.down();
  await page.mouse.up();
  const hasSetOff = async () => {
    await page.clock.runFor(FRAME_MS);
    return (
      (await layer.count()) > 0 &&
      (await canvasWindow(page).evaluate((desk) =>
        desk.style.transform.startsWith("matrix3d")
      ))
    );
  };

  await expect.poll(hasSetOff, { intervals: [20] }).toBe(true);

  const after = await page.screenshot({ clip });
  const change = await getDifference(page, [later, after]);
  testInfo.annotations.push({
    description: `${change}, usually ${usual}`,
    type: "difference",
  });

  expect(change).toBeLessThan(usual + 8);
});
