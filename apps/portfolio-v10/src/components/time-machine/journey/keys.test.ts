import { describe, expect, it } from "vite-plus/test";

import { follow, type Keys } from "./keys";

const RISE: Keys = [
  [0, 0],
  [600, 7],
  [1000, 10],
];
const TURN: Keys = [
  [0, 0],
  [500, 4],
  [1000, 1],
];

const sample = (keys: Keys) =>
  Array.from({ length: 1001 }, (_, ms) => follow(keys, ms));

describe(follow, () => {
  it("passes through every key and holds beyond the ends", () => {
    for (const [ms, value] of RISE) {
      expect(follow(RISE, ms)).toBeCloseTo(value, 9);
    }

    expect(follow(RISE, -50)).toBe(0);
    expect(follow(RISE, 2000)).toBe(10);
  });

  it("starts and stops at rest, and keeps moving through the middle", () => {
    const values = sample(RISE);
    const speed = (ms: number) => (values[ms + 1] ?? 0) - (values[ms] ?? 0);

    expect(speed(0)).toBeLessThan(0.001);
    expect(speed(999)).toBeLessThan(0.001);
    expect(speed(600)).toBeGreaterThan(0.005);
    expect(Math.abs(speed(600) - speed(599))).toBeLessThan(0.001);
  });

  it("never overshoots, even where it turns back", () => {
    const rise = sample(RISE);

    expect(rise).toEqual(rise.toSorted((a, b) => a - b));
    expect(Math.max(...sample(TURN))).toBeLessThanOrEqual(4);
  });
});
