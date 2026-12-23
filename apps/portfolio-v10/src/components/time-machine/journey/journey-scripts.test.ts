import { describe, expect, it } from "vite-plus/test";

import { getLeanLens } from "@/lib/desk/desk-lean";
import { dot, subtract, type Vec3 } from "@/lib/space";
import { getTimelineGeometry } from "@/lib/time-machine/time-machine";
import { getLens } from "@/lib/time-machine/time-machine-projection";

import { getPose } from "../time-machine-helpers";
import type { Script } from "./script";
import { getClosingScript } from "./script-closing";
import { getOpeningScript } from "./script-opening";
import {
  getClosingTrack,
  getOpeningTrack,
  lensToRoad,
  lensToWorld,
  type Track,
} from "./track";

const VIEWPORT = { height: 900, width: 1440 };
const SPOT = { height: 117, width: 248, x: 600, y: 390 };
const MIDDLE = -0.2;
const geometry = getTimelineGeometry(VIEWPORT, 6);
const desk = getLens(VIEWPORT, getPose(geometry, "closing", 0, 0));
const rest = getPose(geometry, "timeline", 0, geometry.step);
const row = getLens(VIEWPORT, rest);
const { width } = VIEWPORT;
const car = { x: SPOT.x + SPOT.width / 2, y: SPOT.y + SPOT.height / 2 };
const lean = getLeanLens(VIEWPORT, car, 1);

const opening = getOpeningTrack(SPOT, MIDDLE, geometry, rest);
const closing = getClosingTrack(SPOT, MIDDLE, geometry, rest);
const journeys: [string, Track, Script][] = [
  [
    "opening",
    opening,
    getOpeningScript({
      charge: 1,
      desk: lean,
      getRest: () => row,
      track: opening,
      width,
    }),
  ],
  [
    "closing",
    closing,
    getClosingScript({ desk, from: row, track: closing, width }),
  ],
];

const getGap = ([a, b]: readonly [Vec3, Vec3]) => Math.hypot(...subtract(a, b));

const getTimes = ({ arrivesMs }: Script) =>
  Array.from({ length: Math.floor(arrivesMs / 4) + 1 }, (_, i) => i * 4);

describe("the car's journey", () => {
  it("starts and ends exactly where the desk and the row are seen from", () => {
    const [[, , leave], [, , comeHome]] = journeys;
    const ends = [
      [opening, leave.getMoment(0), lean],
      [opening, leave.getMoment(leave.arrivesMs), row],
      [closing, comeHome.getMoment(0), row],
      [closing, comeHome.getMoment(comeHome.arrivesMs), desk],
    ] as const;
    for (const [track, moment, lens] of ends) {
      const seen = lensToWorld(track[moment.side], moment.lens);
      expect(getGap([seen.eye, lens.eye])).toBeLessThan(0.01);
      expect(getGap([seen.forward, lens.forward])).toBeLessThan(1e-4);
      expect(getGap([seen.right, lens.right])).toBeLessThan(1e-4);
      expect(seen.focal).toBeCloseTo(lens.focal, 3);
    }
  });

  it.each(journeys)(
    "%s: neither camera nor car ever jumps",
    (_, __, script) => {
      let last = script.getMoment(0);
      for (const ms of getTimes(script).slice(1)) {
        const next = script.getMoment(ms);
        expect(getGap([next.lens.eye, last.lens.eye])).toBeLessThan(9);
        const turned = getGap([next.lens.forward, last.lens.forward]);
        expect(turned).toBeLessThan(0.007);
        expect(next.carAt).toBeGreaterThanOrEqual(last.carAt);
        last = next;
      }
    }
  );

  it.each(journeys)(
    "%s: the camera makes one gentle tilt and never rolls",
    (_, track, script) => {
      const way = track.roomAhead ? 1 : -1;
      let last = script.getMoment(0).lens;
      let turned = 0;
      for (const ms of getTimes(script).slice(1)) {
        const { lens } = script.getMoment(ms);
        expect(Math.abs(lens.right[2])).toBeLessThan(1e-9);
        // Towards the horizon going in, back down over the desk coming home.
        const tilted = (lens.forward[2] - last.forward[2]) * way;
        expect(tilted).toBeGreaterThan(-1e-6);
        turned += getGap([lens.forward, last.forward]);
        last = lens;
      }
      // A quarter turn of it is the way from the desk to the room.
      expect(turned).toBeLessThan(2.1);
    }
  );

  it.each(journeys)("%s: the light never jumps", (_, __, script) => {
    let last = script.getMoment(0);
    for (const ms of getTimes(script).slice(1)) {
      const next = script.getMoment(ms);
      expect(Math.abs(next.dark - last.dark)).toBeLessThan(0.02);
      expect(Math.abs(next.desk - last.desk)).toBeLessThan(0.02);
      last = next;
    }
  });

  it("the light ahead only grows, from the bumper into the slice", () => {
    const [[, , leave]] = journeys;
    let last = leave.getMoment(0);
    expect(last.orb).toBe(0);
    for (const ms of getTimes(leave)) {
      const next = leave.getMoment(ms);
      if (next.slice > 0) {
        break;
      }
      expect(next.orb).toBeGreaterThanOrEqual(last.orb);
      last = next;
    }
    expect(last.orb).toBeGreaterThan(0.8);
  });

  it("the fire starts at the slice and runs on the way the car went", () => {
    const [[, , leave]] = journeys;
    expect(leave.getPassMs(-1)).toBeNaN();
    const passes = [0, 500, 1000, 2000].map(leave.getPassMs);
    expect(passes).toEqual(passes.toSorted((a, b) => a - b));
    const [ignites = 0] = passes;
    expect(leave.getMoment(ignites).carAt).toBeGreaterThan(0);
  });

  it.each(journeys)(
    "%s: the world changes only as the camera passes the slice",
    (_, track, script) => {
      const before = track.roomAhead ? "desk" : "room";
      for (const ms of getTimes(script)) {
        const { lens, side } = script.getMoment(ms);
        // The camera is between the two for a millisecond at most.
        if (Math.abs(lens.eye[0]) > 5 && ms > 1200 && ms < 3500) {
          expect(side === before).toBe(lens.eye[0] < 0);
        }
      }
      expect(script.getMoment(0).side).toBe(before);
      expect(script.getMoment(script.arrivesMs).side).not.toBe(before);
    }
  );

  it.each(journeys)(
    "%s: the car stays ahead of the camera",
    (_, __, script) => {
      for (const ms of getTimes(script)) {
        const { carAt, carShare, lens } = script.getMoment(ms);
        if (carShare > 0 && ms > 1500 && ms < 3000) {
          expect(
            dot(subtract([carAt, 0, 0], lens.eye), lens.forward)
          ).toBeGreaterThan(0);
        }
      }
    }
  );

  it("leaves no car in the room at rest, and the fire goes out", () => {
    const [[, , leave]] = journeys;
    expect(leave.getMoment(leave.arrivesMs).carShare).toBe(0);
    expect(leave.endsMs).toBeGreaterThan(leave.arrivesMs);
  });

  it.each(journeys)(
    "%s: the desk's own car only shows under one that looks like it",
    (_, __, script) => {
      for (const ms of getTimes(script)) {
        const { carShare, deskCar, picture } = script.getMoment(ms);
        if (deskCar > 0) {
          expect(carShare).toBe(1);
          expect(picture).toBeGreaterThan(0.99);
        }
      }
    }
  );

  it("takes a lens to the road and back unchanged", () => {
    const back = lensToWorld(opening.room, lensToRoad(opening.room, row));
    expect(getGap([back.eye, row.eye])).toBeLessThan(1e-6);
  });
});
