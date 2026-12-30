import { expect, test } from "vite-plus/test";

import {
  getLayerQuality,
  settleLayerQuality,
  watchLayerFrame,
} from "./layer-quality";

const travel = (frames: number, lateEvery: number) => {
  for (let i = 1; i <= frames; i += 1) {
    watchLayerFrame(i % lateEvery === 0 ? 34 : 17);
  }
  settleLayerQuality();
};

test("the layer gets coarser only after a journey that could not keep up", () => {
  travel(200, 10);

  expect(getLayerQuality()).toBe(1);

  travel(20, 1);

  expect(getLayerQuality()).toBe(1);

  travel(200, 3);

  expect(getLayerQuality()).toBeCloseTo(0.8);

  travel(200, 10);

  expect(getLayerQuality()).toBeCloseTo(0.8);

  travel(200, 2);
  travel(200, 2);
  travel(200, 2);

  expect(getLayerQuality()).toBe(0.64);
});
