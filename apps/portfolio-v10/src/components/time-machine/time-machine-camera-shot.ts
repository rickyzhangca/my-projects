import { animate } from "motion/react";

import { CAMERA_KEYS, CAMERA_SPRING } from "./time-machine-constants";
import { isCameraTurned, readPose } from "./time-machine-helpers";
import {
  CLOSING_SHOT,
  getShotPose,
  OPENING_SHOT,
  type Shot,
} from "./time-machine-shots";
import type { CameraValues, Phase, Pose } from "./time-machine-types";

/** Zooming faster than this, in scale a second, the camera is mid-flight. */
const RESTING_ZOOM_SPEED = 0.05;

/**
 * The shot for a move, if it has one: into the room from the whole desk, and
 * home from the timeline. Both start from rest; a camera caught mid-flight
 * keeps its speed on the spring instead.
 */
export const getShot = (camera: CameraValues, phase: Phase): Shot | null => {
  const isResting =
    !isCameraTurned(camera) &&
    Math.abs(camera.scale.getVelocity()) < RESTING_ZOOM_SPEED;
  if (!isResting) {
    return null;
  }
  if (phase === "timeline" && camera.crop.get() < 1e-3) {
    return OPENING_SHOT;
  }
  return phase === "closing" && camera.crop.get() > 0.999 ? CLOSING_SHOT : null;
};

export interface CameraMove {
  finished: Promise<unknown>;
  stop: () => void;
}

export const springTo = (
  camera: CameraValues,
  pose: Pose,
  keepsScroll = false
): CameraMove => {
  const animations = CAMERA_KEYS.filter(
    (key) => !(keepsScroll && key === "x")
  ).map((key) => animate(camera[key], pose[key], CAMERA_SPRING));
  return {
    finished: Promise.all(animations),
    stop: () => {
      for (const animation of animations) {
        animation.stop();
      }
    },
  };
};

export const playShot = (
  camera: CameraValues,
  shot: Shot,
  pose: Pose,
  step: number
): CameraMove => {
  const from = readPose(camera);
  // Going in, it looks down the row though it ends where it began. Home from
  // the present's own place there is nothing to look round for.
  const turn =
    shot === OPENING_SHOT ? 1 : Math.min(1, Math.abs(pose.x - from.x) / step);
  const progress = animate(0, 1, {
    duration: shot.durationMs / 1000,
    ease: "linear",
    onUpdate: (t) => {
      if (t < 1) {
        const next = getShotPose(shot, from, pose, t, turn);
        for (const key of CAMERA_KEYS) {
          camera[key].set(next[key]);
        }
      }
    },
  });
  let isStopped = false;
  return {
    finished: progress.then(() => {
      if (!isStopped) {
        // At rest exactly, with no speed left for a lift to wait on.
        for (const key of CAMERA_KEYS) {
          camera[key].jump(pose[key]);
        }
      }
    }),
    stop: () => {
      isStopped = true;
      progress.stop();
    },
  };
};

/**
 * Keeps the camera on a native scroll, one to one. While it is still coming
 * in it is not at the row yet, so it springs there instead.
 */
export const followScroll = (camera: CameraValues, x: number) => {
  if (camera.travel.get() === 0 && isCameraTurned(camera)) {
    animate(camera.x, x, CAMERA_SPRING);
  } else {
    camera.x.jump(x);
  }
};
