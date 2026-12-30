import { expect, test } from "../support/lab.ts";

const card = "[data-stage] [data-glass-host]";

test("a card's shadow follows what is under it", async ({ lab }) => {
  const { page } = lab;
  const cast = async () =>
    await page
      .locator(card)
      .evaluate((el) =>
        Number(getComputedStyle(el).getPropertyValue("--glass-cast"))
      );
  await lab.open({ scene: "card", preset: "Shadow follows" });

  expect(await cast(), "over a blank page").toBeCloseTo(0.5, 1);

  await page.evaluate(() => {
    window.scrollTo(0, window.innerHeight);
  });
  await lab.rest();

  expect(await cast(), "over pictures").toBeGreaterThan(1.3);

  await lab.open({ scene: "card", preset: "Shadow follows", backdrop: "text" });

  expect(await cast(), "over text").toBeGreaterThan(1.9);
});

test("text in a field brings its clear button, which empties it", async ({
  lab,
}) => {
  const { page } = lab;
  await lab.open({ scene: "input" });
  const field = page.getByRole("textbox");
  await field.fill("hello");
  await lab.rest();
  const clear = page.getByRole("button", { name: "Clear" });

  await expect(clear).toBeVisible();

  await clear.click();
  await lab.rest();

  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();
});

test("a wrong address says so, for two seconds", async ({ lab }) => {
  const { page } = lab;
  await lab.open({ scene: "input" });
  await page.getByRole("textbox").fill("hello");
  await page.keyboard.press("Enter");
  await lab.advance(700);

  await expect(
    page.getByText("That is not an email address.").last()
  ).toBeVisible();
});

test("a pressed button swells and comes back", async ({ lab }) => {
  const { page } = lab;
  await lab.open({ scene: "layer" });
  const button = page.locator(card);
  const before = await button.boundingBox();
  await button.hover();
  await page.mouse.down();
  await lab.advance(300);
  const held = await button.boundingBox();

  expect(held?.width).toBeGreaterThan(before?.width ?? 0);

  await page.mouse.up();
  await page.mouse.move(2, 2);
  await lab.rest();
  const after = await button.boundingBox();

  expect(after?.width).toBeCloseTo(before?.width ?? 0, 0);
});
