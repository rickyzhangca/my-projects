import { mix } from "@/lib/math";
import { ease } from "@/lib/space";
import type { Lens } from "@/lib/time-machine/time-machine-projection";

import { follow } from "./keys";
import { CAR, findThroughMs, getSpeed, type Script } from "./script";
import { lensToRoad, type Track } from "./track";
import {
  followViews,
  getSliceAt,
  getThroughView,
  getViewLens,
  readView,
  type View,
} from "./view";

/** Held on its brakes, it strains and sits back before it goes. */
const LAUNCH_MS = 520;
/** From standing to its nose in the slice. */
const RUN_MS = 1500;
/**
 * It keeps gathering speed, distance growing as time to this power, and hits
 * the slice at its fastest, some 25 metres a second: slower, it seemed to
 * stroll up to a door.
 */
const RUN_POWER = 2.1;
/**
 * The camera is left standing as it goes, and only then comes after it: kept
 * level with the car, it took all of its speed away. As the car gets there,
 * the slice stands this far to the left, as a share of half the picture.
 */
const CHASE_FROM_MS = 320;
const SLICE_SHARE = -0.78;
/** It draws back a little meanwhile, to have more of the run in the picture. */
const DRAW_BACK = 1.22;
/** The desk's own car has gone from under it, just before it moves. */
export const BOARD_MS = 380;
/** The camera follows it through, without hurry. */
const THROUGH_MS = 3480;
const ARRIVE_MS = 5680;
const ENDS_MS = 10_230;
/** The burst goes off this long after the nose is in the slice. */
const BURST_AFTER_MS = 10;
/**
 * The car is gone, and only its cloud is left, for this long before the
 * trails shoot out of it. At once, as in the film, the two ran together and
 * nobody could tell that the car had left and the fire was what came after.
 */
const FIRE_AFTER_MS = 450;
/** The trails race on ahead at this many metres a ms. */
const FIRE_SPEED = 0.04;
/** The picture the car wore on the desk gives way to its own steel. */
const PICTURE_MS = [420, 1150] as const;
/** How far its nose comes up under power, a slope. */
const SQUAT = 0.03;
/** How dark the charge has the desk (charge-dim.ts), and how that lifts. */
const CHARGED_DIM = 0.54;
const DIM_OUT_MS = 1100;
/** The road's own dark at its fullest (ground.glsl). */
const COVER = 0.9;
/** The light stops this far short of the slice, metres, and becomes it. */
const ORB_STOP = 0.1;

interface OpeningOptions {
  /** How charged the car is as it is clicked, 0 to 1. */
  charge: number;
  /** The camera over the desk, leaning in already if the car charges. */
  desk: Lens;
  getRest: () => Lens;
  track: Track;
  width: number;
}

/**
 * Leaving, after the film: the car runs at the light gathering ahead of it,
 * which tears open into the slice; it drives in and is gone, and where its
 * tyres crossed two trails of fire race on along the way it went. The camera
 * tilts up from over the desk all the while, and the slice gives way round
 * it onto the dark room, where it settles on the present.
 */
export const getOpeningScript = ({
  charge,
  desk,
  getRest,
  track,
  width,
}: OpeningOptions): Script => {
  const { carScale, parkedAt } = track;
  const { focal } = desk;
  const start = readView(lensToRoad(track.desk, desk));
  const through = getThroughView(focal, width, carScale);
  const toSlice = -parkedAt - CAR.half * carScale;
  const getCarAt = (ms: number) =>
    parkedAt + toSlice * (Math.max(0, ms - LAUNCH_MS) / RUN_MS) ** RUN_POWER;
  /** When a point this many metres behind the nose crosses the slice. */
  const getCrossMs = (behind: number) =>
    LAUNCH_MS + RUN_MS * (1 + (behind * carScale) / toSlice) ** (1 / RUN_POWER);
  const noseMs = getCrossMs(0);
  const igniteMs = getCrossMs(CAR.half + CAR.rear) + FIRE_AFTER_MS;
  const goneMs = getCrossMs(CAR.half * 2);
  const rest = () => readView(lensToRoad(track.room, getRest()));
  const getTurn = (ms: number, to: View): View => {
    const views = [start, through, to] as const;
    const view = followViews(views, THROUGH_MS, ARRIVE_MS, ms, CHASE_FROM_MS);
    const back =
      ease(CHASE_FROM_MS, noseMs, ms) * (1 - ease(noseMs, THROUGH_MS, ms));
    return { ...view, reach: view.reach * DRAW_BACK ** back };
  };
  const chaseAt = Math.min(
    through.at[0],
    Math.max(
      start.at[0],
      getSliceAt(getTurn(noseMs, rest()), focal, (SLICE_SHARE * width) / 2)
    )
  );
  const getLens = (ms: number) => {
    const to = rest();
    const view = getTurn(ms, to);
    const at = follow(
      [
        [CHASE_FROM_MS, start.at[0]],
        [noseMs, chaseAt],
        [THROUGH_MS, through.at[0]],
        [ARRIVE_MS, to.at[0]],
      ],
      ms
    );
    return getViewLens({ ...view, at: [at, view.at[1], view.at[2]] }, focal);
  };
  const throughMs = findThroughMs((ms) => getLens(ms).eye[0], 0, ARRIVE_MS);
  /** As the desk's own dimming lifts, the road's takes over in step. */
  const getDim = (ms: number) => {
    const dimming = 1 - ease(BOARD_MS, BOARD_MS + DIM_OUT_MS, ms);
    const lit = 1 - CHARGED_DIM * charge * dimming;
    return {
      dark: (1 - (1 - CHARGED_DIM * charge) / lit) / COVER,
      dimming,
      lit,
    };
  };
  const getOrbAt = (ms: number, orb: number) =>
    Math.min(
      -ORB_STOP * carScale,
      getCarAt(ms) + (CAR.half + 1.2 * orb) * carScale
    );
  return {
    arrivesMs: ARRIVE_MS,
    // It has grown over the car by the time its tail is through.
    burstMs: noseMs + BURST_AFTER_MS,
    endsMs: ENDS_MS,
    getCarAt,
    getMoment: (ms) => {
      // One light, drawn off the glowing nose and into the slice.
      const orb = ease(LAUNCH_MS, noseMs - 90, ms);
      const slice = ease(noseMs - 340, noseMs + 180, ms);
      const { dark, dimming, lit } = getDim(ms);
      return {
        carAt: getCarAt(ms),
        carDepth: ease(80, 1150, ms),
        carShare: ms < goneMs ? 1 : 0,
        charge: mix(charge, 1, ease(0, 420, ms)),
        dark: mix(dark, 1, ease(LAUNCH_MS, noseMs, ms)),
        desk: lit,
        deskCar: 1 - ease(60, BOARD_MS - 10, ms),
        dimming,
        frost: 0,
        lens: getLens(ms),
        orb: orb * (1 - ease(noseMs - 240, noseMs + 90, ms)),
        orbAt: getOrbAt(ms, orb),
        picture: 1 - ease(...PICTURE_MS, ms),
        side: ms < throughMs ? "desk" : "room",
        slice: slice * (1 - ease(throughMs, throughMs + 400, ms)),
        speed: getSpeed(getCarAt, ms, carScale),
        squat: SQUAT * ease(LAUNCH_MS - 260, LAUNCH_MS + 160, ms),
        swell: ease(goneMs - 60, throughMs + 90, ms),
      };
    },
    getPassMs: (at) =>
      at < 0 ? Number.NaN : igniteMs + at / carScale / FIRE_SPEED,
    stopsMs: Number.NaN,
  };
};
