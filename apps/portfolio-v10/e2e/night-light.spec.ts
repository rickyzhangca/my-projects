import { expect } from "@playwright/test";

import { test, waitForCanvasEntrance } from "./fixtures";

test.use({
  channel: "chromium",
  colorScheme: "dark",
  enableLamp: true,
  launchOptions: { args: ["--enable-unsafe-webgpu"] },
});

test.skip(
  ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
  "desktop WebGPU lighting"
);

const veilAnimation = () => {
  const desk = document.querySelector("[data-desk-frame]");
  return desk ? getComputedStyle(desk, "::after").animationName : null;
};

test("by night light crosses a desk whose cards lie there already", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector('[data-entrance="playing"]');

  expect(await page.evaluate(veilAnimation)).toBe("night-light");

  const card = page.locator(".canvas-entrance-item").first();

  await expect(card).toHaveCSS("animation-name", "none");

  // To day halfway through: the cards must not rise after all.
  await page.emulateMedia({ colorScheme: "light" });

  await expect(page.locator("html")).toHaveAttribute("data-lighting", "lamp");
  await expect(card).toHaveCSS("animation-name", "none");

  await waitForCanvasEntrance(page);

  expect(await page.evaluate(veilAnimation)).toBe("none");
});

/** Every frame's night mix, veils over the desk and progress of the turn. */
const watchTurn = () => {
  const seen = { mixes: [] as number[], turns: [] as number[], veils: 0 };
  Object.assign(window, { nightSeen: seen });
  const desk = document.querySelector("[data-desk-frame]");
  const look = () => {
    const root = getComputedStyle(document.documentElement);
    seen.mixes.push(Number(root.getPropertyValue("--night")));
    if (desk && getComputedStyle(desk, "::after").content !== "none") {
      seen.veils += 1;
    }
    for (const animation of document.getAnimations()) {
      if ((animation as CSSAnimation).animationName === "light-turn") {
        const { progress } = animation.effect?.getComputedTiming() ?? {};
        seen.turns.push(progress ?? 0);
      }
    }
    requestAnimationFrame(look);
  };
  look();
};
const seenTurn = () =>
  (
    window as unknown as {
      nightSeen: { mixes: number[]; turns: number[]; veils: number };
    }
  ).nightSeen;

test("day fades to night on a lit desk, and its white holds until then", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await page.evaluate(watchTurn);
  await page.emulateMedia({ colorScheme: "dark" });
  const scene = page.locator("[data-desk-scene]");

  // The page is dark a frame before the day's picture is let go.
  await expect(scene).toHaveAttribute("data-light-turn", "dusk");
  await expect(scene).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(scene).not.toHaveAttribute("data-light-turn");
  await expect(page.locator("html")).toHaveCSS("--night", "1");

  const { mixes, turns, veils } = await page.evaluate(seenTurn);

  expect(veils).toBe(0);
  expect(turns.length).toBeGreaterThan(3);
  expect(turns).toEqual(turns.toSorted((a, b) => a - b));
  // The new light is drawn once, not at every hour between.
  expect(mixes.filter((mix) => mix > 0 && mix < 1)).toEqual([]);
});

test("the toolbar and the desk take presses while the light turns", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await waitForCanvasEntrance(page);
  const scene = page.locator("[data-desk-scene]");
  const folder = page.getByRole("button", { name: "Toggle Mintlify" });
  const box = await folder.boundingBox();
  if (!box) {
    throw new Error("No folder");
  }
  const option = (name: string) => page.getByRole("radio", { name });
  await option("Dark").click();

  await expect(scene).toHaveAttribute("data-light-turn", "dusk");

  await option("Light").click();

  await expect(scene).toHaveAttribute("data-light-turn", "dawn");

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("html")).toHaveAttribute("data-lighting", "lamp");
});

test("where the desk cannot turn alone the lamp glides, never through the dark", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(Element.prototype, "startViewTransition");
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await waitForCanvasEntrance(page);
  await page.evaluate(watchTurn);
  await page.emulateMedia({ colorScheme: "dark" });

  await expect(page.locator("html")).toHaveCSS("--night", "1");

  const { mixes, turns, veils } = await page.evaluate(seenTurn);

  expect(veils).toBe(0);
  expect(turns).toEqual([]);

  // It passes through the hours between, as the way back does.
  const between = mixes.filter((mix) => mix > 0 && mix < 1);

  expect(between.length).toBeGreaterThan(3);
  expect(mixes).toEqual(mixes.toSorted((a, b) => a - b));
});
