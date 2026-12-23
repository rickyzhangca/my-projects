import { getHeldLean } from "@/lib/desk/desk-lean";
import { smoothstep } from "@/lib/math";
import {
  type Point,
  type Rect,
  type Size,
  WINDOW_RADIUS_PX,
} from "@/lib/time-machine/time-machine";
import {
  getDepth,
  getLens,
  getPlaneTransform,
  isTurned,
} from "@/lib/time-machine/time-machine-projection";

import {
  getJourneyChrome,
  getJourneyLens,
  getJourneyPose,
} from "../journey/journey-view";
import {
  DISTANCE_FADE,
  LIFT_PX,
  LIFT_SCALE,
  SQUARED_YAW,
  TURNED_YAW,
} from "../time-machine-constants";
import { readPose, toTransform } from "../time-machine-helpers";
import type { FrameEnv, FrameValues } from "./time-machine-frame-types";

export const computeFrameValues = (env: FrameEnv): FrameValues => {
  const {
    camera,
    glassScene,
    journeyRef,
    lifts,
    pushFrom,
    reducedMotion,
    viewport,
  } = env;
  glassScene.viewport = viewport;
  const journey = journeyRef.current?.isTravelling ? journeyRef.current : null;
  const view = journey ? getJourneyPose(journey) : readPose(camera);
  const { push, scale } = view;
  const crop = Math.min(1, Math.max(0, view.crop));
  // The desk still leans as the charging car had it, until the journey starts.
  const lean = journey ? null : getHeldLean(viewport);
  const turned = journey !== null || lean !== null || isTurned(view);
  const lens = journey
    ? getJourneyLens(journey)
    : (lean?.lens ?? getLens(viewport, view));
  const chrome =
    (journey ? getJourneyChrome(journey) : 1) *
    smoothstep(0.6, 1, crop) *
    (1 -
      smoothstep(
        SQUARED_YAW,
        TURNED_YAW,
        Math.abs(view.yaw) + Math.abs(view.pitch)
      ));
  const from = pushFrom.get();
  const radius = WINDOW_RADIUS_PX / scale;
  const opened = Math.min(1, Math.max(0, view.open));
  // The veils, rims and lift shadows belong to the timeline alone.
  const timelineLight = crop * (1 - opened);
  const motionShare = reducedMotion ? 0 : 1;

  /** Window `index`'s lift, as a growth about its centre and a rise. */
  const getLift = (index: number, origin: Point, size: Size) => {
    const lift = lifts[index]?.get() ?? 0;
    const grow = 1 + LIFT_SCALE * lift * motionShare;
    const rise = LIFT_PX * lift * motionShare;
    const centre = {
      x: origin.x + size.width / 2,
      y: origin.y + size.height / 2,
    };
    return {
      grow,
      light: Math.min(1, Math.max(0, lift)),
      place: (point: Point): Point => ({
        x: centre.x + (point.x - centre.x) * grow,
        y: centre.y + (point.y - centre.y) * grow - rise,
      }),
    };
  };
  const moment = journey?.moment;
  return {
    chrome,
    crop,
    from,
    getFade: (index: number, rect: Rect) => {
      // The journey ends at the present: it stands lit from the first.
      if (!turned || (journey && index === 0)) {
        return 0;
      }
      const depth = getDepth(lens, {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
      });
      return 1 - Math.exp(-DISTANCE_FADE * Math.max(0, depth - 1));
    },
    getLift,
    isOverDesk: moment?.side === "desk",
    lens,
    motionShare,
    opened,
    place: (origin: Point, flat: Point, grow: number) =>
      turned
        ? getPlaneTransform(viewport, lens, origin)
        : toTransform(flat.x, flat.y, scale * grow),
    push,
    radius,
    scale,
    timelineLight,
    view,
  };
};
