import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";
import {
  canvasScale,
  canvasWindow,
  centerOffset,
  currentWindow,
  openTimeMachine,
  waitForRow,
} from "./time-machine-support";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await waitForCanvasEntrance(page);
});

test("the camera turns to look down the row, then squares up to the present", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "samples mid-flight compositor frames on desktop Chromium"
  );
  // The shot for when the 3D car cannot take the camera along.
  await page.route("**/delorean-mesh*", (route) => route.abort());
  await page.reload();
  await waitForCanvasEntrance(page);
  const sampling = page.evaluate(
    () =>
      new Promise<{ far: number; near: number }[]>((resolve) => {
        const started = performance.now();
        const samples: { far: number; near: number }[] = [];
        // How tall the desk stands at its left edge and at its right.
        const getEdges = (transform: string) => {
          const matrix = new DOMMatrixReadOnly(transform);
          const getHeight = (x: number) => {
            const [top, bottom] = [0, window.innerHeight].map((y) => {
              const point = matrix.transformPoint({ x, y });
              return point.y / point.w;
            });
            return bottom - top;
          };
          return { far: getHeight(window.innerWidth), near: getHeight(0) };
        };
        const sample = () => {
          const wrapper = document
            .querySelector(".react-transform-wrapper")
            ?.closest<HTMLElement>("div.fixed.inset-0");
          const transform = wrapper?.style.transform ?? "";
          if (transform.startsWith("matrix3d")) {
            samples.push(getEdges(transform));
          }
          const landed = samples.length > 0 && transform.includes("scale(");
          if (landed || performance.now() - started > 15_000) {
            resolve(samples);
          } else {
            requestAnimationFrame(sample);
          }
        };
        requestAnimationFrame(sample);
      })
  );
  await openTimeMachine(page, { cinematic: true });
  const samples = await sampling;

  expect(samples.length).toBeGreaterThan(3);

  const steepest = Math.max(...samples.map(({ far, near }) => near / far));

  expect(steepest).toBeGreaterThan(1.2);

  await waitForRow(page);

  await expect
    .poll(() => centerOffset(page, currentWindow(page)))
    .toBeLessThan(1.5);
});

test("a press mid-flight hurries the camera to its place", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "samples mid-flight compositor frames on desktop Chromium"
  );
  await openTimeMachine(page, { dispatch: true });

  await expect
    .poll(() =>
      canvasWindow(page).evaluate((element) => element.style.transform)
    )
    .toContain("matrix3d");

  await page.mouse.click(720, 60);
  await waitForRow(page);

  await expect
    .poll(() => centerOffset(page, currentWindow(page)))
    .toBeLessThan(1.5);
  await expect.poll(() => canvasScale(page)).toBeLessThan(0.7);
  await expect(
    page.getByRole("dialog", { name: "Time machine" })
  ).toBeAttached();
});
