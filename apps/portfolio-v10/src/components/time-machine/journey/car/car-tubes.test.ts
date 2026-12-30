import { describe, expect, it } from "vite-plus/test";

import type { Lens } from "@/lib/time-machine/time-machine-projection";
import { PICTURE } from "@/lib/time-machine/timecar-picture";
import { TUBE_POINTS } from "@/lib/time-machine/timecar-tubes";

import { PHOTO } from "../track";
import { projectTubes, TUBE_COUNT } from "./car-tubes";

const METRE = PHOTO.pxPerMetre;
const MIDDLE = -0.23188;
const HEIGHT = 1100;
/** Straight down on the desk, the way the car drives to the left. */
const LENS: Lens = {
  down: [0, 1, 0],
  eye: [0, 0, HEIGHT],
  focal: HEIGHT,
  forward: [0, 0, -1],
  reach: HEIGHT,
  right: [-1, 0, 0],
};
const project = (carDepth: number) =>
  projectTubes({
    getRide: () => 0,
    lens: LENS,
    metre: METRE,
    middle: MIDDLE,
    moment: { carAt: 0, carDepth },
    shake: [0, 0, 0],
    viewport: { height: 900, width: 1440 },
  });

describe("the car's tubes in space", () => {
  it("lie where the photo has them while the car is still flat", () => {
    const { screens } = project(0);
    // The mesh stands in the photo a little off its middle.
    const offset = screens[1] - 450 - (TUBE_POINTS[0].y - PICTURE.height / 2);
    for (const [index, { x, y }] of TUBE_POINTS.entries()) {
      const [atX, atY, size] = screens.subarray(index * 4);

      expect(atX - 720).toBeCloseTo(x - PICTURE.width / 2, -0.5);
      expect(
        Math.abs(atY - 450 - (y - PICTURE.height / 2) - offset)
      ).toBeLessThan(2.5);
      expect(size).toBeCloseTo(1, 1);
    }
  });

  it("stand up with the car, the roof's highest", () => {
    const { points } = project(1);
    const getHeight = (group: number) =>
      Math.max(
        ...TUBE_POINTS.map((point, index) =>
          point.group === group ? points[index * 3 + 2] : 0
        )
      );

    expect(getHeight(2)).toBeGreaterThan(getHeight(1));
    expect(getHeight(2) / METRE).toBeGreaterThan(1);
    expect(getHeight(2) / METRE).toBeLessThan(1.6);
  });

  it("have a card each that holds all of their points", () => {
    const { boxes, screens } = project(1);

    expect(boxes).toHaveLength(TUBE_COUNT * 4);

    for (const [index, { tube }] of TUBE_POINTS.entries()) {
      const [left, top, right, bottom] = boxes.subarray(tube * 4);
      const [x, y] = screens.subarray(index * 4);

      expect(x > left && x < right && y > top && y < bottom).toBe(true);
    }
  });
});
