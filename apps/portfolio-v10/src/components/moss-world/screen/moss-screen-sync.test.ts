import { describe, expect, it } from "vite-plus/test";

import { getMossStrip } from "./moss-screen-sync";

describe(getMossStrip, () => {
  it("rests on the shown project when nothing is paging", () => {
    expect(getMossStrip([3, 3], 0.4)).toEqual({
      index: 3,
      opacity: 1,
    });
    expect(getMossStrip([4, 3], 1)).toEqual({
      index: 4,
      opacity: 1,
    });
  });

  it("keeps the old line until its picture has left half the screen", () => {
    expect(getMossStrip([4, 3], 0.2).index).toBe(3);
    expect(getMossStrip([4, 3], 0.6).index).toBe(4);
    // The change-over itself is never seen.
    expect(getMossStrip([4, 3], 0.499).opacity).toBe(0);
    expect(getMossStrip([4, 3], 0.501).opacity).toBe(0);
  });
});
