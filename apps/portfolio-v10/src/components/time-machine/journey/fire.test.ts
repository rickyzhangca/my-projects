import { describe, expect, it } from "vite-plus/test";

import { FLAMES, getBurn } from "./fire";

const SIDES = [-1, 1];
const spots = Array.from({ length: FLAMES }, (_, index) =>
  SIDES.map((side) => ({ index, side }))
).flat();

/** When the last of a flame is gone, ms after it caught. */
const getOutMs = (index: number, side: number) => {
  for (let ms = 8000; ms > 0; ms -= 25) {
    if (getBurn(index, side, ms).flame > 0.1) {
      return ms;
    }
  }
  return 0;
};

describe("the fire on the road", () => {
  it("catches at once and does not burn before it is lit", () => {
    for (const { index, side } of spots) {
      expect(getBurn(index, side, -1).flame).toBe(0);
      expect(getBurn(index, side, Number.NaN).flame).toBe(0);
      expect(getBurn(index, side, 250).flame).toBeGreaterThan(0.5);
    }
  });

  it("goes out in patches, not from one end to the other", () => {
    const outs = spots.map(({ index, side }) => getOutMs(index, side));

    expect(Math.max(...outs) - Math.min(...outs)).toBeGreaterThan(1500);

    const later = outs.filter((ms, i) => i > 1 && ms > outs[i - 2]).length;

    expect(later / outs.length).toBeGreaterThan(0.3);
    expect(later / outs.length).toBeLessThan(0.7);
  });

  it("leaves embers that glow on, cooling, after the flames are out", () => {
    for (const { index, side } of spots) {
      const out = getOutMs(index, side);
      const embers = [0, 500, 1000, 2000].map(
        (after) => getBurn(index, side, out + after).ember
      );

      expect(embers[0]).toBeGreaterThan(0.2);
      expect(embers).toEqual(embers.toSorted((a, b) => b - a));
    }
  });

  it("burns low and blue for a while before it is out", () => {
    for (const { index, side } of spots) {
      const out = getOutMs(index, side);
      const last = Array.from(
        { length: 16 },
        (_, step) => getBurn(index, side, out - step * 25).flame
      );

      expect(Math.max(...last)).toBeLessThan(0.4);
    }
  });

  it("gutters as it runs dry instead of only shrinking", () => {
    const leaps = spots.filter(({ index, side }) => {
      const out = getOutMs(index, side);
      const last = Array.from(
        { length: 30 },
        (_, step) => getBurn(index, side, out - 750 + step * 25).flame
      );
      return last.some((flame, i) => i > 0 && flame > last[i - 1] + 0.02);
    });

    expect(leaps.length / spots.length).toBeGreaterThan(0.8);
  });
});
