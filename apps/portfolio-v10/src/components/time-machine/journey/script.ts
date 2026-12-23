import type { Lens } from "@/lib/time-machine/time-machine-projection";

import type { Side } from "./track";

/** Everything on the road at one moment, in the road's coordinates. */
export interface Moment {
  /** The car's middle along the road. */
  carAt: number;
  /**
   * 0 is the car as its photo sees it, flat on the desk from its angle; 1
   * the car itself, standing on the road.
   */
  carDepth: number;
  /** 1 while the car is there to see. */
  carShare: number;
  /** How much charge its conduits carry, 0 to 1. */
  charge: number;
  /** The desk's lamps going down, 0 to 1. */
  dark: number;
  /** How bright its own dimming still leaves the desk, 0 to 1. */
  desk: number;
  /** How much of the charge's dimming still lies on the desk, 0 to 1. */
  dimming: number;
  frost: number;
  /** How much of the desk's own car shows, under this one, 0 to 1. */
  deskCar: number;
  lens: Lens;
  /** The light gathering ahead of the nose, 0 to 1, and where it is. */
  orb: number;
  orbAt: number;
  /** How much of the desk's picture of it the car wears, 0 to 1. */
  picture: number;
  side: Side;
  /** How fast it goes, metres a ms. */
  speed: number;
  /** How far it sits back on its springs, or, braking, dives; a slope. */
  squat: number;
  /** How far the slice has torn open, 0 to 1. */
  slice: number;
  /** The slice giving way: from the car's size to all there is, 0 to 1. */
  swell: number;
}

export interface Script {
  /** When the camera arrives, ms. */
  arrivesMs: number;
  /** When the car is gone in its burst, ms; NaN where it is not. */
  burstMs: number;
  /** When the last of the fire is out, ms. */
  endsMs: number;
  /** Where the car's middle is along the road. */
  getCarAt: (ms: number) => number;
  getMoment: (ms: number) => Moment;
  /** When the fire reaches `at`, ms; NaN where nothing burns. */
  getPassMs: (at: number) => number;
  /** When the car has come to rest on the desk, ms; NaN where it does not. */
  stopsMs: number;
}

/** Half the car's length, and its axles from its middle, metres. */
export const CAR = { front: 1.216, half: 2.108, rear: 1.107 };

/** How fast a car that is at `getCarAt(ms)` goes, metres a ms. */
export const getSpeed = (
  getCarAt: (ms: number) => number,
  ms: number,
  metre: number
) => (getCarAt(ms + 4) - getCarAt(ms - 4)) / 8 / metre;

/** When the camera is level with the slice: the worlds change there, ms. */
export const findThroughMs = (
  getEyeAt: (ms: number) => number,
  from: number,
  to: number
) => {
  let ms = from;
  while (getEyeAt(ms) < 0 && ms < to) {
    ms += 1;
  }
  return ms;
};
