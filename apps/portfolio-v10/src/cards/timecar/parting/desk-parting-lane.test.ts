import { describe, expect, it } from "vite-plus/test";

import { getPartingMove } from "./desk-parting-lane";

const WIDTH = 248;
const HEIGHT = 117;
const box = (left: number, top: number, width = 200, height = 300) => ({
  bottom: top + height,
  left,
  right: left + width,
  top,
});

describe("desk parting", () => {
  it("leaves alone what the car will not touch", () => {
    expect(getPartingMove(box(0, 160), WIDTH, HEIGHT, "out")).toBeNull();
    expect(getPartingMove(box(0, -340), WIDTH, HEIGHT, "out")).toBeNull();
    // Past the slices it leaves and comes home through.
    expect(getPartingMove(box(900, 0), WIDTH, HEIGHT, "home")).toBeNull();
    expect(getPartingMove(box(-4000, 0), WIDTH, HEIGHT, "out")).toBeNull();
  });

  it("clears the lane by the shorter way", () => {
    const up = getPartingMove(box(-150, -240), WIDTH, HEIGHT, "out");

    expect(up?.y).toBeLessThan(-60);

    const down = getPartingMove(box(-150, 60), WIDTH, HEIGHT, "out");

    expect(60 + (down?.y ?? 0)).toBeGreaterThan(HEIGHT);
  });

  it("clears each way only for the car that takes it", () => {
    expect(getPartingMove(box(300, 0), WIDTH, HEIGHT, "out")).toBeNull();
    expect(getPartingMove(box(-300, 0), WIDTH, HEIGHT, "home")).toBeNull();
    // Reaching just to its nose is not in its way.
    expect(getPartingMove(box(-195, 0), WIDTH, HEIGHT, "home")).toBeNull();

    const behind = getPartingMove(box(300, 0), WIDTH, HEIGHT, "home");

    expect(behind?.isOnCar).toBe(false);
    expect(Math.abs(behind?.y ?? 0)).toBeGreaterThan(100);
  });

  it("turns what it pushes a little, and knows what lies on the car", () => {
    const ahead = getPartingMove(box(-300, 0), WIDTH, HEIGHT, "out");
    const over = getPartingMove(box(20, 0), WIDTH, HEIGHT, "out");

    expect(ahead?.isOnCar).toBe(false);
    expect(over?.isOnCar).toBe(true);

    for (const move of [ahead, over]) {
      expect(Math.abs(move?.turn ?? 0)).toBeGreaterThan(1);
      expect(Math.abs(move?.turn ?? 0)).toBeLessThanOrEqual(5);
    }
  });
});
