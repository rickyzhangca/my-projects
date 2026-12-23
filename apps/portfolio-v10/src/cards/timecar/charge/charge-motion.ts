import {
  ARRIVAL,
  getArrivalOffset,
  getDriveOffset,
  getVelocity,
  STOPPED_MS,
} from "@/lib/time-machine/flux-charge";

import type { Trip } from "../trip";
import { BLUR_SHARE_PX, MAX_BLUR_PX, SHUTTER_MS } from "./charge-config";

interface MotionState {
  departedAt: number;
  driveDistance: number;
  hasRenderer: boolean;
  returnedAt: number;
  trip: Trip;
}

export const getChargeBlur = (state: MotionState, now: number) => {
  const { departedAt, driveDistance, hasRenderer, returnedAt, trip } = state;
  let motion: ((at: number) => number) | undefined;
  if (trip === "departing") {
    motion = (at) => getDriveOffset(at - departedAt, driveDistance);
  } else if (trip === "returning") {
    motion = (at) => getArrivalOffset(at - returnedAt);
  }
  const reach = motion
    ? Math.max(
        -MAX_BLUR_PX,
        Math.min(MAX_BLUR_PX, -getVelocity(motion, now) * SHUTTER_MS)
      )
    : 0;
  const share = Math.min(
    1,
    Math.max(
      0,
      (Math.abs(reach) - BLUR_SHARE_PX.from) /
        (BLUR_SHARE_PX.full - BLUR_SHARE_PX.from)
    )
  );
  return { reach, share: hasRenderer ? share : 0 };
};

/** Whether it stands in its spot, be it still thawing. */
export const isCarHome = (
  { returnedAt, trip }: Pick<MotionState, "returnedAt" | "trip">,
  now: number
) =>
  trip === "parked" || (trip === "returning" && now - returnedAt >= STOPPED_MS);

export const isChargeCarShown = (
  trip: Trip,
  now: number,
  departedAt: number,
  returnedAt: number,
  goneAt: number
) => {
  if (trip === "departing") {
    return now - departedAt < goneAt;
  }
  if (trip === "away") {
    return false;
  }
  if (trip === "returning") {
    return now - returnedAt >= ARRIVAL.appearMs;
  }
  return true;
};
