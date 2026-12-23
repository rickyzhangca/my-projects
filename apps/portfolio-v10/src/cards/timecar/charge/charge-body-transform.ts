import type { RefObject } from "react";

import { getRumble, getRumbleStrength } from "@/lib/rumble";
import {
  ARRIVAL,
  DEPARTURE,
  getArrivalLift,
  getLaunchLift,
} from "@/lib/time-machine/flux-charge";

import type { Trip } from "../trip";
import { CUT_FEATHER_PX, MARGIN, ROAD_SHAKE } from "./charge-config";

interface BodyTransformFrame {
  departedAt: number;
  getBlur: () => { reach: number; share: number };
  isShown: () => boolean;
  level: number;
  now: number;
  offset: number;
  reducedMotion: boolean;
  returnedAt: number;
  riftSince: number;
  trip: Trip;
  width: number;
}

export const writeBodyTransform = (
  canvases: readonly HTMLCanvasElement[],
  bodyRef: RefObject<HTMLDivElement | null>,
  frame: BodyTransformFrame
) => {
  const {
    departedAt,
    getBlur,
    isShown,
    level,
    now,
    offset,
    reducedMotion,
    returnedAt,
    riftSince,
    trip,
    width,
  } = frame;
  const isRolling = Math.abs(getBlur().reach) > 0.5;
  // The car and all the light on it shake as one.
  const shake = reducedMotion
    ? { turn: 0, x: 0, y: 0 }
    : getRumble(
        now,
        Math.max(getRumbleStrength(level), isRolling ? ROAD_SHAKE : 0)
      );
  const place = `translate(${offset + shake.x}px, ${shake.y}px) rotate(${shake.turn}deg)`;
  const isStill = offset === 0 && shake.x === 0 && shake.y === 0;
  const departing = trip === "departing";
  let cut: number | undefined;
  if (departing) {
    cut = -DEPARTURE.slicePx - offset;
  } else if (trip === "returning") {
    cut = ARRIVAL.slidePx - offset;
  }
  const coming =
    trip === "returning" &&
    now - returnedAt >= ARRIVAL.appearMs &&
    cut !== undefined &&
    cut < width + MARGIN;
  let mask = "";
  if (departing && cut !== undefined && cut > -MARGIN && riftSince < 0) {
    const at = MARGIN + cut;
    mask = `linear-gradient(to right, transparent ${at - CUT_FEATHER_PX.inside}px, #000 ${at + CUT_FEATHER_PX.outside}px)`;
  } else if (coming && cut !== undefined) {
    const at = MARGIN + cut;
    mask = `linear-gradient(to right, #000 ${at - CUT_FEATHER_PX.outside}px, transparent ${at + CUT_FEATHER_PX.inside}px)`;
  }
  for (const canvas of canvases) {
    canvas.style.transform = isStill ? "" : place;
    canvas.style.maskImage = mask;
    canvas.style.setProperty("-webkit-mask-image", mask);
  }
  const body = bodyRef.current;
  if (!body) {
    return;
  }
  if (departing && cut !== undefined && cut > 0) {
    body.style.clipPath = `inset(0 0 0 ${Math.min(width, cut)}px)`;
  } else if (trip === "returning" && cut !== undefined && cut < width) {
    body.style.clipPath = `inset(0 ${width - Math.max(0, cut)}px 0 0)`;
  } else {
    body.style.clipPath = "";
  }
  const share = isShown() ? getBlur().share : 1;
  body.style.opacity = share > 0 ? String(1 - share) : "";
  let lift = 0;
  if (trip === "departing") {
    lift = getLaunchLift(now - departedAt);
  } else if (trip === "returning") {
    lift = getArrivalLift(now - returnedAt);
  }
  const skew = (Math.atan(lift / (width / 2)) * 180) / Math.PI;
  body.style.transform =
    isStill && skew === 0
      ? ""
      : `translateY(${-lift * 0.3}px) ${place} skewY(${skew}deg)`;
};
