import { fitCorner, roundness } from "@my-projects/liquid-glass/glass-corner";
import { describe, expect, it } from "vite-plus/test";

describe(roundness, () => {
  it("is the radius itself for a circle", () => {
    expect(roundness(26, 1)).toBe(26);
  });

  it("makes 1.54 r at a curve of 1.72 as round as r", () => {
    expect(roundness(1.54 * 26, 1.72)).toBeCloseTo(26, 0);
  });
});

describe(fitCorner, () => {
  it("leaves a corner that has room as it is", () => {
    expect(fitCorner(40, 1.72, 100)).toStrictEqual({ radius: 40, curve: 1.72 });
  });

  it("keeps its roundness where it has less room", () => {
    const { radius, curve } = fitCorner(40, 1.72, 32);

    expect(radius).toBe(32);
    expect(roundness(radius, curve)).toBeCloseTo(roundness(40, 1.72), 6);
  });

  it("ends as a circle in a box as small as its corners", () => {
    expect(fitCorner(40, 1.72, 20)).toStrictEqual({ radius: 20, curve: 1 });
  });

  it("changes without a jump as the room shrinks", () => {
    let last = fitCorner(40, 1.72, 50);
    for (let room = 49.9; room > 1; room -= 0.1) {
      const next = fitCorner(40, 1.72, room);

      expect(Math.abs(next.curve - last.curve)).toBeLessThan(0.05);
      expect(Math.abs(next.radius - last.radius)).toBeLessThan(0.11);

      last = next;
    }
  });
});
