import { afterEach, expect, it, vi } from "vite-plus/test";

import { HURRY_MS, hurryEntranceOnInput } from "./hurry-entrance";

class FakeAnimation {
  animationName: string;
  currentTime = 250;
  effect = { getComputedTiming: () => ({ endTime: 1150 }) };
  updatePlaybackRate = vi.fn<(rate: number) => void>();
  constructor(animationName: string) {
    this.animationName = animationName;
  }
}

const setup = (names: string[]) => {
  vi.stubGlobal("CSSAnimation", FakeAnimation);
  const animations = names.map((name) => new FakeAnimation(name));
  const root = document.createElement("div");
  root.getAnimations = () => animations as unknown as Animation[];
  const onHurry = vi.fn<() => void>();
  const stop = hurryEntranceOnInput(root, onHurry);
  return { animations, onHurry, stop };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

it("lands what still falls at the first press, once", () => {
  const { animations, onHurry } = setup([
    "canvas-item-fade",
    "canvas-item-fall",
    "canvas-item-fall-low",
  ]);
  window.dispatchEvent(new Event("pointerdown"));
  window.dispatchEvent(new Event("wheel"));

  expect(animations[0]?.updatePlaybackRate).not.toHaveBeenCalled();

  for (const fall of animations.slice(1)) {
    expect(fall.updatePlaybackRate).toHaveBeenCalledExactlyOnceWith(
      900 / HURRY_MS
    );
  }

  expect(onHurry).toHaveBeenCalledOnce();
});

it("leaves an entrance where nothing falls to its own time", () => {
  const { onHurry, stop } = setup(["canvas-item-land"]);
  window.dispatchEvent(new Event("pointerdown"));

  expect(onHurry).not.toHaveBeenCalled();

  stop();
});
