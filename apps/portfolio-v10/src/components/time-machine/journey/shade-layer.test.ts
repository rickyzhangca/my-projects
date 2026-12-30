import { expect, it } from "vite-plus/test";

import type { DeskItem } from "../desk/desk-items";
import { SHADE_FLOATS, writeShades } from "./shade-layer";

const makeItem = (item: Partial<DeskItem>) =>
  ({
    base: 0,
    hasSides: true,
    outline: {
      cosA: 1,
      cx: 10,
      cy: 20,
      halfH: 40,
      halfW: 30,
      radius: 4,
      sinA: 0,
    },
    top: 10,
    ...item,
  }) as DeskItem;

it("has a sheet on another shade that one, by its own thickness", () => {
  const data = new Float32Array(2 * SHADE_FLOATS);
  const count = writeShades(data, [
    makeItem({}),
    makeItem({ base: 10, top: 12 }),
  ]);

  expect(count).toBe(2);

  const [low, high] = [0, 1].map((index) => [
    ...data.subarray(index * SHADE_FLOATS, (index + 1) * SHADE_FLOATS),
  ]);

  expect(low).toEqual([10, 20, 30, 40, 1, 0, 4, 10, 0]);
  expect(high.slice(-2)).toEqual([2, 10]);
});

it("leaves out what has no sides, and stops where its room ends", () => {
  const data = new Float32Array(64 * SHADE_FLOATS);

  expect(writeShades(data, [makeItem({ hasSides: false })])).toBe(0);

  const many = Array.from({ length: 80 }, () => makeItem({}));

  expect(writeShades(data, many)).toBe(64);
});
