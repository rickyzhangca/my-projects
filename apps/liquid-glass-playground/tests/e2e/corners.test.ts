import { expect, test } from "../support/lab.ts";
import { difference } from "../support/pixels.ts";

const boxes = [
  { size: 160, radius: 40 },
  { size: 60, radius: 28 },
  { size: 96, radius: 22 },
  { size: 280, radius: 110 },
];

for (const { size, radius } of boxes) {
  test(`the glass has its host's corners: ${size} px, ${radius} px round`, async ({
    lab,
  }) => {
    const { page } = lab;
    await page.setViewportSize({ width: 1000, height: 560 });
    await lab.open({
      scene: "corners",
      values: {
        "check.size": size,
        "corner.radius": radius,
      },
    });
    const show = async (css: boolean) => {
      await page.addStyleTag({
        content: css
          ? "[data-css-box]{background:#1d4ed8!important}[data-corner]{visibility:hidden}"
          : "[data-css-box]{visibility:hidden}",
      });
      return await lab.shot();
    };
    const glass = await show(false);
    await page
      .locator("style")
      .last()
      .evaluate((style) => {
        style.remove();
      });
    const css = await show(true);
    // Both edges are antialiased, each its own way: a part of a pixel, and never a whole one.
    const { worst } = await difference(page, glass, css);

    expect(worst).toBeLessThan(110);
  });
}
