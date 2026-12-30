import { describe, expect, it } from "vite-plus/test";

import {
  type DockShown,
  getDockBorders,
  getDockPlace,
  getDockRests,
  getDockSlide,
  stepSpring,
} from "./moss-dock-drag";

const SHOWN: DockShown = {
  bottom: 876,
  bounds: [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY],
  gaps: [],
  left: 445,
  middle: 720,
  peak: 2,
  top: 812,
};
const REST = getDockBorders(10, SHOWN.middle, null);
const getPlace = (x: number, current: number | null, y = 844) =>
  getDockPlace({ x, y }, SHOWN, { count: 10, current, pointerX: null });

describe("where a held icon would land", () => {
  it("is the slot under its middle as it comes over the dock", () => {
    expect(getPlace(REST[3] + 1, null)).toBe(3);
    expect(getPlace(REST[4] - 1, null)).toBe(3);
  });

  it("moves on only once it lies right over the next icon", () => {
    const over = (slot: number) => (REST[slot] + REST[slot + 1]) / 2;

    expect(getPlace(over(4) - 2, 3)).toBe(3);
    expect(getPlace(over(4) + 2, 3)).toBe(4);
    // That icon now lies a slot back, and is only passed again there.
    expect(getPlace(over(4) - 2, 4)).toBe(4);
    expect(getPlace(over(3) + 2, 4)).toBe(4);
    expect(getPlace(over(3) - 2, 4)).toBe(3);
    // A fast hand passes several at once, each by the same rule.
    expect(getPlace(over(7) + 2, 3)).toBe(7);
    expect(getPlace(over(7) - 2, 3)).toBe(6);
    expect(getPlace(over(1) - 2, 5)).toBe(1);
  });

  it("is an end just past the ends, and nowhere clear of the dock", () => {
    expect(getPlace(REST[0] - 40, 1)).toBe(0);
    expect(getPlace(REST[10] + 40, 8)).toBe(9);
    expect(getPlace(REST[10] + 80, 9)).toBeNull();
    expect(getPlace(720, 4, 740)).not.toBeNull();
    expect(getPlace(720, 4, 700)).toBeNull();
  });

  it("goes by the slots as they are magnified around the pointer", () => {
    for (let place = 0; place < 10; place += 1) {
      const xs = Array.from({ length: 1000 }, (_, x) => 300 + x).filter(
        (x) =>
          getDockPlace({ x, y: 844 }, SHOWN, {
            count: 10,
            current: null,
            pointerX: x,
          }) === place
      );

      // Every slot can be reached, in one unbroken stretch.
      expect(xs.length).toBeGreaterThan(20);
      expect((xs.at(-1) ?? 0) - xs[0]).toBe(xs.length - 1);
    }
  });
});

describe("a dock that scrolls", () => {
  it("lets go of an icon held clear of its ends, not of its icons'", () => {
    const scrolled = { ...SHOWN, bounds: [600, 840] as const, peak: 1 };
    const hold = { count: 10, current: 4, pointerX: null };

    expect(getDockPlace({ x: 580, y: 844 }, scrolled, hold)).not.toBeNull();
    expect(getDockPlace({ x: 540, y: 844 }, scrolled, hold)).toBeNull();
    expect(getDockPlace({ x: 900, y: 844 }, scrolled, hold)).toBeNull();
  });

  it("moves along under an icon held at either end, faster further out", () => {
    const at = (x: number) => getDockSlide(x, 16, 484);

    expect(at(250)).toBe(0);
    // The middles of the first and last icons at rest.
    expect(at(48)).toBeCloseTo(0);
    expect(at(452)).toBeCloseTo(0);
    expect(at(470)).toBeGreaterThan(0);
    expect(at(484)).toBeGreaterThan(at(470));
    expect(at(600)).toBe(at(484));
    expect(at(16)).toBeCloseTo(-at(484));
  });
});

describe("the dock's resting places", () => {
  it("run on without a gap", () => {
    expect(getDockRests(3, [])).toMatchObject({ icons: [0, 1, 2], total: 3 });
  });

  it("make room as a gap opens, wherever it is", () => {
    const open = getDockRests(3, [0, 1, 0, 0]);

    expect(open.icons).toEqual([0, 2, 3]);
    expect(open.gaps[1]).toBe(1);
    expect(open.total).toBe(4);
    // One gap closing as the next opens never changes the dock's length.
    expect(getDockRests(3, [0, 0.4, 0.6, 0]).total).toBeCloseTo(4);
  });
});

describe("the dock's spring", () => {
  it("arrives within a quarter of a second and never overshoots", () => {
    let spring = { value: 0, velocity: 0 };
    for (let i = 0; i < 15; i += 1) {
      spring = stepSpring(spring, 54, 24, 1 / 60);

      expect(spring.value).toBeLessThanOrEqual(54);
    }

    expect(spring.value).toBeGreaterThan(52);
  });

  it("goes the same way at any frame rate", () => {
    const run = (fps: number) => {
      let spring = { value: 0, velocity: 0 };
      for (let i = 0; i < fps / 10; i += 1) {
        spring = stepSpring(spring, 54, 24, 1 / fps);
      }
      return spring.value;
    };

    expect(run(120)).toBeCloseTo(run(60), 6);
  });
});
