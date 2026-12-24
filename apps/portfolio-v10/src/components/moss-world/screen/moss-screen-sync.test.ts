import { describe, expect, it } from "vite-plus/test";

import { getMossStrip } from "./moss-screen-sync";

describe(getMossStrip, () => {
  it("rests on the shown project when nothing is paging", () => {
    expect(getMossStrip([3, 3], 0.4)).toBe(3);
    expect(getMossStrip([4, 3], 1)).toBe(4);
  });

  it("keeps the old project until its picture has left half the screen", () => {
    expect(getMossStrip([4, 3], 0.2)).toBe(3);
    expect(getMossStrip([4, 3], 0.6)).toBe(4);
  });
});
