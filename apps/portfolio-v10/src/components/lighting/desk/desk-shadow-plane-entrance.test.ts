import { describe, expect, it } from "vite-plus/test";

import { ENTRANCE_FALL_MS as SCENE_FALL_MS } from "@/lib/canvas/canvas-entrance";

import {
  ENTRANCE_FALL_MS,
  ENTRANCE_LIFT_PX,
  easeFall,
  readEntranceState,
} from "./desk-shadow-plane-entrance";

const at = (now: number, reducedMotion = false) =>
  readEntranceState({
    cameraScale: 1,
    entranceStartedAt: 0,
    held: true,
    now,
    reducedMotion,
  });

describe("the shadows of the falling scene", () => {
  it("follow the CSS curve", () => {
    expect(ENTRANCE_FALL_MS).toBe(SCENE_FALL_MS);
    // x and y of cubic-bezier(0.22, 0.5, 0.2, 1) at u = 0.5.
    expect(easeFall(0.2825)).toBeCloseTo(0.6875, 3);
    expect(easeFall(0)).toBe(0);
    expect(easeFall(1)).toBe(1);
  });

  it("are not there before the items, and close in under them", () => {
    expect(at(0)).toEqual({
      active: true,
      fadeAlpha: 0,
      riseLift: ENTRANCE_LIFT_PX,
    });

    const lifts = [100, 300, 600, 1000].map((now) => at(now).riseLift);

    expect(lifts).toEqual(lifts.toSorted((a, b) => b - a));
    expect(at(ENTRANCE_FALL_MS)).toEqual({
      active: false,
      fadeAlpha: 1,
      riseLift: 0,
    });
  });

  it("only fade with reduced motion", () => {
    expect(at(200, true).riseLift).toBe(0);
    expect(at(400, true).fadeAlpha).toBe(1);
  });
});
