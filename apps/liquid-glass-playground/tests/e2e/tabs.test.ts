import type { Lab } from "../support/lab.ts";
import { expect, test } from "../support/lab.ts";
import { brightness } from "../support/pixels.ts";
import { SITE } from "../support/scenes.ts";

const middleOf = async (lab: Lab, place: number) => {
  const box = await lab.page.getByRole("radio").nth(place).boundingBox();
  if (!box) {
    throw new Error("The option is not on the page");
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
};

const group = "[role=radiogroup]";

test("dragged to another option, the lens chooses it", async ({ lab }) => {
  await lab.open({ scene: "tabs" });
  const { mouse } = lab.page;
  const from = await middleOf(lab, 0);
  const to = await middleOf(lab, 2);
  await mouse.move(from.x, from.y);
  await mouse.down();
  await lab.advance(400);

  await expect(lab.page.locator(group)).toHaveAttribute(
    "data-glass-moving",
    ""
  );

  await mouse.move(to.x, to.y, { steps: 6 });
  await lab.advance(600);
  await mouse.up();
  await lab.rest();

  await expect(lab.page.getByRole("radio").nth(2)).toBeChecked();
  await expect(lab.page.getByRole("radio").nth(2)).toBeFocused();
  await expect(lab.page.locator(group)).not.toHaveAttribute(
    "data-glass-moving"
  );
});

for (const look of [SITE.tabs, SITE.darkTabs, { scene: "tabs" }]) {
  const name = "preset" in look ? look.preset : "package defaults";

  test(`the lens lands once, without a flash: ${name}`, async ({ lab }) => {
    await lab.open(look);
    const { page } = lab;
    // (From one end to the other: the further it comes, the further its spring overshoots.)
    const to = await middleOf(lab, 3);
    await page.mouse.click(to.x, to.y);
    await page.mouse.move(5, 5);
    // The option it lands on, frame by frame, until it has been still for a while.
    const shots: Buffer[] = [];
    const traveling: boolean[] = [];
    for (let frame = 0; frame < 70; frame += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one frame after another
      await lab.advance(1000 / 60);
      const state = page.locator(`${group}[data-glass-traveling]`);
      // oxlint-disable-next-line no-await-in-loop -- one frame after another
      traveling.push((await state.count()) > 0);
      // oxlint-disable-next-line no-await-in-loop -- one frame after another
      shots.push(await page.screenshot({ clip: to.box, animations: "allow" }));
    }
    const changes = traveling.filter((now, i) => now !== traveling[i - 1]);

    expect(changes, "travels, then has landed for good").toStrictEqual([
      true,
      false,
    ]);

    const seen = await brightness(page, shots);
    const last = seen.at(-1) ?? 0;
    // Half a second on, the lens lies over the option: from there it only fades to the highlight.
    const landing = seen.slice(30);
    const off = Math.max(...landing.map((now) => Math.abs(now - last)));

    expect(off, seen.map(Math.round).join(" ")).toBeLessThan(5);
    await expect(page.locator(group)).not.toHaveAttribute("data-glass-moving");
  });
}

test("the arrow keys choose at once", async ({ lab }) => {
  await lab.open({ scene: "tabs" });
  await lab.page.getByRole("radio").first().focus();
  await lab.page.keyboard.press("ArrowRight");
  await lab.advance(50);

  await expect(lab.page.getByRole("radio").nth(1)).toBeChecked();
  await expect(lab.page.locator(group)).not.toHaveAttribute(
    "data-glass-moving"
  );
});

test("with reduced motion no lens travels", async ({ lab }) => {
  await lab.page.emulateMedia({ reducedMotion: "reduce" });
  await lab.open(SITE.tabs);
  const to = await middleOf(lab, 3);
  await lab.page.mouse.click(to.x, to.y);
  for (let frame = 0; frame < 10; frame += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one frame after another
    await lab.advance(1000 / 60);

    // oxlint-disable-next-line no-await-in-loop -- one frame after another
    await expect(lab.page.locator(group)).not.toHaveAttribute(
      "data-glass-traveling"
    );
  }

  await expect(lab.page.getByRole("radio").nth(3)).toBeChecked();
});
