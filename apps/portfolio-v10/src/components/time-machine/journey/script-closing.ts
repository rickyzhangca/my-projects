import { ease } from "@/lib/space";
import type { Lens } from "@/lib/time-machine/time-machine-projection";

import { CAR, findThroughMs, getSpeed, type Script } from "./script";
import { lensToRoad, type Track } from "./track";
import { followViews, getThroughView, getViewLens, readView } from "./view";

/** The car's middle goes through the slice, ms. */
const SLICE_MS = 1100;
/** Its speed out of the past, metres a ms. */
const SPEED = 0.034;
/** It brakes harder the slower it is; the power joins the two speeds. */
const BRAKE_POWER = 2.7;
/** How far its nose dives on the brakes, a slope. */
const DIVE = 0.03;
const THROUGH_MS = 1900;
const ARRIVE_MS = 3900;
/** It puts on the desk's picture of it, ice and all, as the camera rises. */
const PICTURE_MS = [2350, 3400] as const;
/** The desk is still dark as the camera comes onto it, and lights up. */
const LIGHTS_MS = [2050, 3600] as const;

interface ClosingOptions {
  desk: Lens;
  from: Lens;
  track: Track;
  width: number;
}

/**
 * Coming home: the car comes out of the dark along the row and through a
 * slice onto the desk; the slice gives way round the camera, which tilts
 * down over the car as it brakes, while the desk's lamps come up.
 */
export const getClosingScript = ({
  desk,
  from,
  track,
  width,
}: ClosingOptions): Script => {
  const { carScale, parkedAt } = track;
  const { focal } = desk;
  const start = readView(lensToRoad(track.room, from));
  const through = getThroughView(focal, width, carScale);
  const end = readView(lensToRoad(track.desk, desk));
  const speed = SPEED * carScale;
  const brakeMs = (parkedAt * BRAKE_POWER) / speed;
  const getCarAt = (ms: number) => {
    const since = ms - SLICE_MS;
    if (since <= 0) {
      return since * speed;
    }
    return parkedAt * (1 - (1 - Math.min(1, since / brakeMs)) ** BRAKE_POWER);
  };
  const getLens = (ms: number) =>
    getViewLens(
      followViews([start, through, end], THROUGH_MS, ARRIVE_MS, ms),
      focal
    );
  const throughMs = findThroughMs((ms) => getLens(ms).eye[0], 0, ARRIVE_MS);
  const goneMs = SLICE_MS + CAR.half / SPEED;
  return {
    arrivesMs: ARRIVE_MS,
    burstMs: Number.NaN,
    endsMs: ARRIVE_MS,
    getCarAt,
    getMoment: (ms) => ({
      carAt: getCarAt(ms),
      carDepth: 1 - ease(2450, ARRIVE_MS - 150, ms),
      carShare: 1,
      // Spent: its tubes are out by the time it is the desk's own again.
      charge: 1 - ease(goneMs, ARRIVE_MS - 700, ms),
      dark: 1 - ease(...LIGHTS_MS, ms),
      desk: 1,
      deskCar: ease(ARRIVE_MS - 420, ARRIVE_MS - 120, ms),
      dimming: 0,
      frost: ease(SLICE_MS - 40, SLICE_MS + 340, ms),
      lens: getLens(ms),
      orb: 0,
      orbAt: 0,
      picture: ease(...PICTURE_MS, ms),
      side: ms < throughMs ? "room" : "desk",
      slice: ease(380, 1040, ms) * (1 - ease(throughMs, throughMs + 400, ms)),
      speed: getSpeed(getCarAt, ms, carScale),
      squat:
        -DIVE *
        ease(SLICE_MS, SLICE_MS + 160, ms) *
        (1 - ease(SLICE_MS + brakeMs - 160, SLICE_MS + brakeMs + 220, ms)),
      swell: ease(goneMs - 60, throughMs + 90, ms),
    }),
    getPassMs: () => Number.NaN,
    stopsMs: SLICE_MS + brakeMs,
  };
};
