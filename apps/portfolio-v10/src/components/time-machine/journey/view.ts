import { mix } from "@/lib/math";
import {
  add,
  cross,
  dot,
  mixVec,
  normalize,
  scale,
  type Vec3,
} from "@/lib/space";
import type { Lens } from "@/lib/time-machine/time-machine-projection";

import { follow } from "./keys";

/**
 * A camera on the road by what it looks at. Over the desk it looks straight
 * down (`pitch` a quarter turn) and in the room straight across the road
 * (`pitch` 0), with the car driving to the left of the picture in both: the
 * way between them is one tilt, with no roll and no turning back. `yaw`
 * turns it the way the car goes. The focal length never changes.
 */
export interface View {
  at: Vec3;
  pitch: number;
  reach: number;
  yaw: number;
}

export const getViewLens = (view: View, focal: number): Lens => {
  const { at, pitch, reach, yaw } = view;
  const level = Math.cos(pitch);
  const forward: Vec3 = [
    level * Math.sin(yaw),
    -level * Math.cos(yaw),
    -Math.sin(pitch),
  ];
  const right: Vec3 = [-Math.cos(yaw), -Math.sin(yaw), 0];
  return {
    down: cross(forward, right),
    eye: add(at, scale(forward, -reach)),
    focal,
    forward,
    reach,
    right,
  };
};

export const readView = ({ eye, forward, reach, right }: Lens): View => ({
  at: add(eye, scale(forward, reach)),
  pitch: Math.asin(Math.min(1, Math.max(-1, -forward[2]))),
  reach,
  yaw: Math.atan2(-dot(normalize(right), [0, 1, 0]), -right[0]),
});

/**
 * From one view, held until `fromMs`, through another to a third, passing the
 * middle at `throughMs`. Yaw holds a moment there; the distance goes by ratio, which
 * is even to the eye.
 */
export const followViews = (
  [from, through, to]: readonly [View, View, View],
  throughMs: number,
  arriveMs: number,
  ms: number,
  fromMs = 0
): View => {
  const go = (pick: (view: View) => number) =>
    follow(
      [
        [fromMs, pick(from)],
        [throughMs, pick(through)],
        [arriveMs, pick(to)],
      ],
      ms
    );
  return {
    at: [go(({ at }) => at[0]), go(({ at }) => at[1]), go(({ at }) => at[2])],
    pitch: go(({ pitch }) => pitch),
    reach: Math.exp(go(({ reach }) => Math.log(reach))),
    yaw: go(({ yaw }) => yaw),
  };
};

/**
 * How far along the road `view` has to look for the slice to stand `x` px from
 * the middle of the picture, negative to the left.
 */
export const getSliceAt = (view: View, focal: number, x: number) => {
  const share = x / focal;
  const { eye, forward, right } = getViewLens(view, focal);
  const across = -dot(eye, right) - share * -dot(eye, forward);
  return view.at[0] + across / (right[0] - share * forward[0]);
};

/** Between two views near each other. */
export const mixView = (from: View, to: View, share: number): View => ({
  at: mixVec(from.at, to.at, share),
  pitch: mix(from.pitch, to.pitch, share),
  reach: mix(from.reach, to.reach, share),
  yaw: mix(from.yaw, to.yaw, share),
});

/** The camera looks this much further the car's way than its picture is wide. */
const LOOK_PAST = 0.07;
const LEAST_YAW = 0.36;
/** From how far it sees the car go, as a share of its focal length. */
const THROUGH_REACH = 0.8;
const THROUGH_PITCH = 0.27;
const THROUGH_HEIGHT = 0.6;

/**
 * The view as the camera goes through the slice itself, level with it and
 * all of its picture past it: nothing of the world behind is left to see, so
 * the change of worlds cannot be told.
 */
export const getThroughView = (
  focal: number,
  width: number,
  metre: number
): View => {
  const yaw = Math.max(LEAST_YAW, Math.atan(width / 2 / focal) + LOOK_PAST);
  const reach = focal * THROUGH_REACH;
  return {
    at: [
      reach * Math.cos(THROUGH_PITCH) * Math.sin(yaw),
      0,
      THROUGH_HEIGHT * metre,
    ],
    pitch: THROUGH_PITCH,
    reach,
    yaw,
  };
};
