import type { LaneItem, LaneWay } from "@/lib/desk-lane";
import { mix } from "@/lib/space";

import { CAR, type Script } from "./script";
import { PHOTO, type Track } from "./track";

/** Aside in time for the car's nose, and on the way back behind its tail. */
const MAKE_WAY_MS = 170;
const RETURN_MS = 400;
/** It sets off just before the tail is past: it has a way to go. */
const LEAD_MS = 40;
/** What reaches no further over the car's photo, px, lies beside the car. */
const TOUCH = 12;
/** This far from its spot, metres, the car has as good as stopped. */
const NEARLY = 0.45;
/** Sliding, it slows to a stop. */
const SLIDE_POWER = 2.4;

export interface LaneTimes {
  /** When the nose gets to it, ms; -Infinity where it is aside already. */
  comesMs: number;
  /** When the tail is past it, ms; Infinity where the car stays. */
  passedMs: number;
}

const slide = (from: number, lasts: number, ms: number) =>
  1 - (1 - Math.min(1, Math.max(0, (ms - from) / lasts))) ** SLIDE_POWER;

/** How far aside it is, 0 to 1, if it was `first` as the car set off. */
export const getOut = (
  { comesMs, passedMs }: LaneTimes,
  ms: number,
  first: number
) => {
  const there =
    comesMs === Number.NEGATIVE_INFINITY
      ? mix(first, 1, slide(0, MAKE_WAY_MS, ms))
      : slide(comesMs - MAKE_WAY_MS, MAKE_WAY_MS, ms);
  return there * (1 - slide(passedMs - LEAD_MS, RETURN_MS, ms));
};

/** The first ms at which the car's middle is as far as `at`. */
const findMs = ({ arrivesMs, getCarAt }: Script, at: number) => {
  for (let ms = 0; ms <= arrivesMs; ms += 4) {
    if (getCarAt(ms) >= at) {
      return ms;
    }
  }
  return Number.POSITIVE_INFINITY;
};

export const getLaneTimes = (
  { left, right }: Pick<LaneItem, "left" | "right">,
  way: LaneWay,
  script: Script,
  { carScale, parkedAt }: Pick<Track, "carScale" | "parkedAt">
): LaneTimes => {
  const half = CAR.half * carScale;
  const toRoad = (x: number) =>
    parkedAt + ((PHOTO.width / 2 - x) * carScale) / PHOTO.pxPerMetre;
  // Leaving, it is gone once it is through the slice. Coming home it only
  // crawls past what lies right behind its spot: near enough is past it.
  let last = Math.min(0, toRoad(left));
  if (way === "home") {
    const isOffSpot = left >= PHOTO.width - TOUCH;
    last = isOffSpot
      ? Math.min(toRoad(left), parkedAt - half - NEARLY * carScale)
      : Number.POSITIVE_INFINITY;
  }
  return {
    comesMs:
      way === "out"
        ? Number.NEGATIVE_INFINITY
        : findMs(script, toRoad(right) - half),
    passedMs: findMs(script, last + half),
  };
};

export interface JourneyLane {
  /** Whether anything in it moved with the last step. */
  hasMoved: boolean;
  setTime: (ms: number) => void;
}

/** What stands aside for the car, moved by the journey's own clock. */
export const createJourneyLane = (
  items: readonly LaneItem[],
  way: LaneWay,
  script: Script,
  track: Track
): JourneyLane => {
  const times = items.map((item) => getLaneTimes(item, way, script, track));
  const first = items.map(({ out }) => out);
  const lane: JourneyLane = {
    hasMoved: false,
    setTime: (ms) => {
      lane.hasMoved = false;
      for (const [index, item] of items.entries()) {
        const out = getOut(times[index], ms, first[index]);
        lane.hasMoved ||= out !== item.out;
        item.out = out;
      }
    },
  };
  return lane;
};
