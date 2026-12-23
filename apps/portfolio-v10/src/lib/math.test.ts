import { describe, expect, it } from "vite-plus/test";

import {
  clamp,
  clamp01,
  easeOutCubic,
  mix,
  smoothstep,
  smoothstep01,
} from "./math";

describe("math helpers", () => {
  it("clamps to a range, 0 to 1 unless told otherwise", () => {
    expect([clamp(-1), clamp(0.4), clamp(3)]).toEqual([0, 0.4, 1]);
    expect([clamp(-9, -2, 5), clamp(9, -2, 5)]).toEqual([-2, 5]);
    expect([clamp01(-1), clamp01(2)]).toEqual([0, 1]);
  });

  it("mixes past either end", () => {
    expect(mix(10, 20, 0.25)).toBe(12.5);
    expect(mix(10, 20, 1.5)).toBe(25);
  });

  it("eases between two edges and holds outside them", () => {
    expect([-1, 0, 0.5, 1, 2].map(smoothstep01)).toEqual([0, 0, 0.5, 1, 1]);
    expect(smoothstep(10, 20, 15)).toBe(0.5);
    expect(smoothstep(20, 10, 12)).toBe(smoothstep(10, 20, 18));
    expect(easeOutCubic(0.5)).toBe(0.875);
  });
});
