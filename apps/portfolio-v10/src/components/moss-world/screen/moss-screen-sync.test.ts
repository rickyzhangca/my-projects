import { describe, expect, it } from "vite-plus/test";

import { getMossStrip } from "./moss-screen-sync";

describe("getMossStrip", () => {
  it("rests on the shown project when nothing is paging", () => {
    expect(getMossStrip([3, 3], 0.4, -1)).toEqual({
      index: 3,
      opacity: 1,
      shift: 0,
    });
    expect(getMossStrip([4, 3], 1, 0)).toEqual({
      index: 4,
      opacity: 1,
      shift: 0,
    });
  });

  it("keeps the old line until its picture has left half the screen", () => {
    expect(getMossStrip([4, 3], 0.2, 1).index).toBe(3);
    expect(getMossStrip([4, 3], 0.6, 1).index).toBe(4);
    // The change-over itself is never seen.
    expect(getMossStrip([4, 3], 0.499, 1).opacity).toBe(0);
    expect(getMossStrip([4, 3], 0.501, 1).opacity).toBe(0);
  });

  it("drifts the way the pictures move", () => {
    expect(getMossStrip([4, 3], 0.2, 1).shift).toBeLessThan(0);
    expect(getMossStrip([4, 3], 0.8, 1).shift).toBeGreaterThan(0);
    expect(getMossStrip([2, 3], 0.2, -1).shift).toBeGreaterThan(0);
  });
});
