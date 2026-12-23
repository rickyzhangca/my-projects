import { cancelFrame, frame } from "motion/react";
import type { RefObject } from "react";

import { fadeDeskStage } from "@/lib/desk/desk-stage";

import type { CameraMove } from "../time-machine-camera-shot";
import { CAMERA_KEYS } from "../time-machine-constants";
import type { CameraValues } from "../time-machine-types";
import { type Journey, releaseLane, setJourneyTime } from "./journey";
import { getJourneyLayer } from "./layer";
import { watchLayerFrame } from "./layer-quality";

/** A slow frame holds the journey up rather than skip any of it. */
const MAX_STEP_MS = 34;
const HURRY_RATE = 3.2;
const REWIND_RATE = -1.8;
/** Run back, the camera has this long to square up over the desk. */
const SETTLE_MS = 700;

export interface JourneyMove extends CameraMove {
  /** Runs the rest of the way there. */
  hurry: () => void;
}

/** Forgets the journey, wherever it has got to. */
export const dropJourney = (
  journeyRef: RefObject<Journey | null>,
  camera: CameraValues
) => {
  if (journeyRef.current?.isTravelling) {
    releaseLane();
  }
  journeyRef.current = null;
  getJourneyLayer()?.clear();
  fadeDeskStage(0);
  camera.travel.set(0);
};

/**
 * Runs `journeyRef`'s journey on from where it is, or back to its start. The
 * promise settles when the camera arrives; the fire it left burns on after,
 * whatever the camera does next, until it is out.
 */
export const playJourney = (
  journeyRef: RefObject<Journey | null>,
  camera: CameraValues,
  isRewinding: boolean
): JourneyMove => {
  const journey = journeyRef.current;
  let rate = isRewinding ? REWIND_RATE : 1;
  if (journey) {
    journey.settlesFrom = isRewinding
      ? Math.min(SETTLE_MS, Math.max(1, journey.ms))
      : undefined;
  }
  let arrive: () => void = () => undefined;
  const finished = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  const step = ({ delta }: { delta: number }) => {
    if (!journey || journeyRef.current !== journey) {
      cancelFrame(step);
      return;
    }
    const { arrivesMs, endsMs } = journey.script;
    const ms = journey.ms + Math.min(MAX_STEP_MS, delta) * rate;
    setJourneyTime(journey, Math.max(0, ms));
    journey.onStep?.(journey);
    if (journey.isTravelling) {
      watchLayerFrame(delta);
    }
    const isThere = isRewinding ? ms <= 0 : ms >= arrivesMs;
    if (journey.isTravelling && isThere) {
      if (isRewinding) {
        // The row's values were at its destination all along: the last frames
        // over the desk would show the room.
        for (const key of CAMERA_KEYS) {
          camera[key].jump(journey.deskPose[key]);
        }
      }
      journey.isTravelling = false;
      releaseLane();
      rate = 1;
      camera.travel.set(0);
      arrive();
    }
    camera.clock.set(ms);
    if (!journey.isTravelling && (isRewinding || ms >= endsMs)) {
      cancelFrame(step);
      if (!isRewinding && journey.kind === "opening") {
        dropJourney(journeyRef, camera);
      }
    }
  };
  camera.travel.set(1);
  frame.update(step, true);
  return {
    finished,
    hurry: () => {
      rate = HURRY_RATE;
    },
    stop: () => {
      // Arrived, only the fire is left, which nothing stops.
      if (journey?.isTravelling) {
        cancelFrame(step);
      }
    },
  };
};
