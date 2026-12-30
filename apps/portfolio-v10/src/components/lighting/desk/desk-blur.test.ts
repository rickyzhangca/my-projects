import { afterEach, expect, test } from "vite-plus/test";

import { readBlurShare, setDeskBlur } from "./desk-blur";

const layer = (desk: HTMLElement, zIndex: number) => {
  const element = document.createElement("div");
  element.style.zIndex = String(zIndex);
  desk.append(element);
  return element;
};

afterEach(() => setDeskBlur(null));

test("only surfaces under the blur wait for a longer step of the lamp", () => {
  const desk = document.createElement("div");
  const below = layer(desk, 3);
  const backdrop = layer(desk, 8);
  const open = layer(desk, 9);
  const card = document.createElement("div");
  const sheet = document.createElement("div");
  below.append(card);
  open.append(sheet);
  // A card's own place in its stack says nothing about the desk's order.
  sheet.style.zIndex = "1";

  expect(readBlurShare(card)).toBe(1);

  setDeskBlur(backdrop);

  expect(readBlurShare(card)).toBeLessThan(0.5);
  expect(readBlurShare(sheet)).toBe(1);
  expect(readBlurShare(document.createElement("div"))).toBe(1);

  setDeskBlur(null);

  expect(readBlurShare(card)).toBe(1);
});
