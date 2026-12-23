import type { Pose } from "./time-machine-types";

/** When a move starts and ends, as shares of its shot. */
type Beat = readonly [from: number, to: number];

export interface Shot {
  crop: Beat;
  /** How much further back the camera swings while turned. */
  dolly: number;
  durationMs: number;
  /** Radians the camera rises at the height of its turn. */
  pitch: number;
  scale: Beat;
  /** Turning away from square, and back to it: they overlap. */
  turnAway: Beat;
  turnBack: Beat;
  x: Beat;
  y: Beat;
  /** Radians the camera turns at the height of its turn. */
  yaw: number;
}

/**
 * Into the room: the camera backs off the desk, which turns out to be one
 * lit panel standing in the dark, swings round to look down the row into the
 * past, then squares up to the present again, now the first window in it.
 * Nothing in the room moves but the camera.
 */
export const OPENING_SHOT: Shot = {
  crop: [0, 0.3],
  dolly: 0.2,
  durationMs: 1800,
  pitch: 0.15,
  scale: [0, 0.66],
  turnAway: [0, 0.46],
  turnBack: [0.36, 1],
  x: [0.16, 0.96],
  y: [0, 0.66],
  yaw: 0.66,
};

/** Home: a glance back along the row at the desk, then straight into it. */
export const CLOSING_SHOT: Shot = {
  crop: [0.36, 0.94],
  dolly: 0.1,
  durationMs: 1050,
  pitch: 0.06,
  scale: [0.14, 1],
  turnAway: [0, 0.44],
  turnBack: [0.3, 0.9],
  x: [0, 0.86],
  y: [0.1, 0.94],
  yaw: -0.36,
};

/** Quintic ease: no jolt in speed or acceleration at either end. */
const ease = ([from, to]: Beat, t: number) => {
  const s = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return s * s * s * (s * (s * 6 - 15) + 10);
};

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

/**
 * The camera `t` (0 to 1) of the way through a shot. `turn` scales how far
 * it turns: a camera already in front of its target has nothing to look
 * round for.
 */
export const getShotPose = (
  shot: Shot,
  from: Pose,
  to: Pose,
  t: number,
  turn = 1
): Pose => {
  const turned = turn * ease(shot.turnAway, t) * (1 - ease(shot.turnBack, t));
  // Zooms evenly to the eye: by ratio, not by difference.
  const scale = from.scale * (to.scale / from.scale) ** ease(shot.scale, t);
  return {
    crop: mix(from.crop, to.crop, ease(shot.crop, t)),
    open: mix(from.open, to.open, t),
    pitch: shot.pitch * turned,
    push: mix(from.push, to.push, t),
    scale: scale * (1 - shot.dolly * turned),
    x: mix(from.x, to.x, ease(shot.x, t)),
    y: mix(from.y, to.y, ease(shot.y, t)),
    yaw: shot.yaw * turned,
  };
};
