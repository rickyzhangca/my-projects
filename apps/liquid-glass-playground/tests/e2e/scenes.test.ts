import { expect, test } from "../support/lab.ts";
import { difference } from "../support/pixels.ts";
import { SCENES, SITE } from "../support/scenes.ts";

test("every scene of the playground is tested", async ({ lab }) => {
  await lab.open({ scene: "layer" });
  const ids = await lab.page.evaluate(() =>
    window.glassLab.scenes.map(({ id }) => id)
  );

  expect(ids).toEqual([...SCENES]);
});

const looks = [
  ...SCENES.map((scene) => ({
    scene,
    // (Without the CSS boxes behind the glass: the browser draws their edges anew as it sees fit.)
    values: scene === "corners" ? { "check.edge": false } : undefined,
  })),
  ...Object.values(SITE),
  { scene: "layer", backdrop: "dark", theme: "dark" } as const,
  {
    scene: "layer",
    backdrop: "blank",
    values: { "optics.shadowAdapt": 1 },
  } as const,
];

const wordsOf = (part: string | object | undefined) =>
  typeof part === "string" ? part : Object.keys(part ?? {}).join(" ");

for (const look of looks) {
  const name = Object.values<string | object | undefined>(look)
    .map(wordsOf)
    .join(", ");

  // `open` fails if it never comes to rest. What rests must be what the glass would draw now: a
  // change that came while a frame was being drawn, and was never drawn, shows as a difference.
  test(`rests, up to date: ${name}`, async ({ lab }) => {
    await lab.open(look);
    // (The tabs show no glass at rest: their lens is there only while it moves.)
    const ready = lab.page.locator("[data-glass-ready]");

    await expect
      .poll(async () => (await ready.count()) > 0)
      .toBe(look.scene !== "tabs");

    const rested = await lab.shot();
    await lab.page.evaluate(() => {
      window.dispatchEvent(new Event("resize"));
    });
    await lab.rest();
    const drawnAgain = await lab.shot();

    expect(await difference(lab.page, rested, drawnAgain)).toMatchObject({
      pixels: 0,
    });
  });
}

for (const scene of SCENES) {
  test(`without WebGL2 it keeps its CSS look: ${scene}`, async ({ lab }) => {
    await lab.open({ scene, webgl: "off" });

    await expect(lab.page.locator("[data-glass-ready]")).toHaveCount(0);
    await expect(
      lab.page.locator("[data-stage] [data-glass-host]").first()
    ).toBeVisible();
  });
}

test("on a dark page the glass turns dark", async ({ lab }) => {
  await lab.open({ scene: "card", theme: "dark", backdrop: "dark" });

  await expect(
    lab.page.locator("[data-stage] [data-glass-host]")
  ).toHaveAttribute("data-glass-tone", "dark");
});
