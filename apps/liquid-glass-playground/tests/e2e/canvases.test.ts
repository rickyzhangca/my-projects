import { expect, test } from "@playwright/test";

import { Lab } from "../support/lab.ts";
import { difference } from "../support/pixels.ts";

const FAR = "http://elsewhere.test/picture.svg";
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>`;

test("a canvas on the page shows in the glass, unless it may not be read", async ({
  page,
}) => {
  // (Not the `lab` of the other tests: WebKit writes to its console that a canvas may not be read.)
  const lab = new Lab(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.route(FAR, async (route) => {
    await route.fulfill({ body: PICTURE, contentType: "image/svg+xml" });
  });
  await lab.open({ scene: "card", backdrop: "blank" });
  /** Lays a red canvas over the whole page, its red from here or from elsewhere. */
  const lay = async (from?: string) => {
    await page.evaluate(async (src) => {
      document.querySelector("[data-laid]")?.remove();
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 560;
      canvas.dataset.laid = "";
      canvas.style.cssText = "position:absolute;inset:0";
      const context = canvas.getContext("2d");
      if (context && src !== undefined) {
        const image = new Image();
        image.src = src;
        await image.decode();
        context.drawImage(image, 0, 0, 640, 560);
      } else if (context) {
        context.fillStyle = "red";
        context.fillRect(0, 0, 640, 560);
      }
      document.querySelector("main")?.append(canvas);
      window.dispatchEvent(new Event("resize"));
    }, from);
    await lab.rest();
    return await lab.shot("[data-stage] [data-glass-host]");
  };
  const own = await lay();
  const foreign = await lay(FAR);
  // The foreign one is left out of the picture, and the glass goes on: were it drawn, WebGL
  // would refuse the whole picture.
  const { worst } = await difference(page, own, foreign);

  expect(worst).toBeGreaterThan(20);

  await lay();
  const again = await lay(FAR);
  const { worst: change } = await difference(page, foreign, again);

  expect(change, "the same glass each time").toBeLessThan(4);
  expect(errors).toEqual([]);
});

const SIZE = 'width="640" height="560"';
const ICONS = {
  "an image": `<img ${SIZE} src="data:image/svg+xml,${encodeURIComponent(PICTURE)}">`,
  inline: `<svg ${SIZE}><rect ${SIZE} fill="red"/></svg>`,
};

for (const [kind, icon] of Object.entries(ICONS)) {
  test(`an SVG on the page shows in the glass: ${kind}`, async ({ page }) => {
    const lab = new Lab(page);
    await lab.open({ scene: "card", backdrop: "blank" });
    /** Lays the same red over the whole page in one way or another. */
    const lay = async (html: string) => {
      await page.evaluate((markup) => {
        document.querySelector("[data-laid]")?.remove();
        const layer = document.createElement("div");
        layer.dataset.laid = "";
        layer.style.cssText = "position:absolute;inset:0";
        layer.innerHTML = markup;
        document.querySelector("main")?.append(layer);
        window.dispatchEvent(new Event("resize"));
      }, html);
      await lab.rest();
      return await lab.shot("[data-stage] [data-glass-host]");
    };
    const plain = await lay(
      '<div style="width:640px;height:560px;background:red"></div>'
    );

    // (The icon's own picture may arrive after the glass has come to rest once.)
    await expect
      .poll(async () => {
        const { worst } = await difference(page, plain, await lay(icon));
        return worst;
      })
      .toBeLessThan(20);
  });
}
