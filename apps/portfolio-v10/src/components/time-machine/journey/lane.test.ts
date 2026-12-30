import { describe, expect, it } from "vite-plus/test";

import { createJourneyLane, getLaneTimes, getOut } from "./lane";
import { CAR, type Script } from "./script";
import { PHOTO, type Track } from "./track";

const SPEED = 0.6;
const carScale = PHOTO.pxPerMetre;
const half = CAR.half * carScale;
/** Its spot is this far short of the slice, or past it. */
const SPOT = 700;

const scriptFrom = (from: number, to: number) =>
  ({
    arrivesMs: 6000,
    getCarAt: (ms: number) => Math.min(to, from + ms * SPEED),
  }) as Script;
const leaving = scriptFrom(-SPOT, 4000);
const coming = scriptFrom(-SPOT, SPOT);
const out = { carScale, parkedAt: -SPOT } as Track;
const home = { carScale, parkedAt: SPOT } as Track;

const item = (left: number, right: number, aside = 1) => ({
  left,
  origin: { x: 0, y: 0 },
  out: aside,
  right,
  root: document.createElement("div"),
  turn: 3,
  y: -120,
});

describe("what stands aside for the driving car", () => {
  it("comes back in the order the car passes it", () => {
    const near = getLaneTimes(item(-150, 60), "out", leaving, out);
    const far = getLaneTimes(item(-420, -200), "out", leaving, out);

    expect(near.passedMs).toBeLessThan(far.passedMs);

    // Its tail is past the far end of it by then, and no sooner.
    const tail = -SPOT + near.passedMs * SPEED - half;

    expect(tail).toBeGreaterThanOrEqual(-SPOT + PHOTO.width / 2 + 150);
    expect(getOut(near, near.passedMs - 60, 1)).toBe(1);
    expect(getOut(near, near.passedMs + 200, 1)).toBeLessThan(0.25);
    expect(getOut(near, near.passedMs + 400, 1)).toBe(0);
  });

  it("does not wait for a car that has gone through the slice", () => {
    const { passedMs } = getLaneTimes(item(-900, -300), "out", leaving, out);

    expect(passedMs).toBeLessThan((SPOT + half) / SPEED + 5);
  });

  it("makes way on the way home only as the car comes", () => {
    const times = getLaneTimes(item(300, 480), "home", coming, home);

    expect(getOut(times, 0, 0)).toBe(0);
    expect(getOut(times, times.comesMs, 0)).toBe(1);
    expect(getOut(times, times.passedMs + 400, 0)).toBe(0);
  });

  it("stays off the car's own spot until the desk has the car", () => {
    const times = getLaneTimes(item(20, 200), "home", coming, home);

    expect(times.passedMs).toBe(Number.POSITIVE_INFINITY);
    expect(getOut(times, 6000, 0)).toBe(1);
  });

  it("comes back beside the car before the car stands still", () => {
    const at = PHOTO.width - 8;
    const { passedMs } = getLaneTimes(item(at, 500), "home", coming, home);

    expect(passedMs).toBeLessThan((2 * SPOT) / SPEED);
  });

  it("runs back the way it came", () => {
    const thrown = item(-150, 60, 0.95);
    const lane = createJourneyLane([thrown], "out", leaving, out);
    lane.setTime(3000);

    expect(thrown.out).toBe(0);

    lane.setTime(3000);

    expect(lane.hasMoved).toBe(false);

    lane.setTime(200);

    expect(lane.hasMoved).toBe(true);
    expect(thrown.out).toBe(1);

    lane.setTime(0);

    expect(thrown.out).toBeCloseTo(0.95, 6);
  });
});
