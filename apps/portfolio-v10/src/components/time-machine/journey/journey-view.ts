import { ease } from "@/lib/space";
import type { Lens } from "@/lib/time-machine/time-machine-projection";

import type { Pose } from "../time-machine-types";
import type { Journey } from "./journey";
import { lensToRoad, lensToWorld } from "./track";

/** The camera in the world it is in: the desk's or the room's. */
export const getJourneyLens = ({ moment, track }: Journey): Lens =>
  lensToWorld(track[moment.side], moment.lens);

/** Arrived, the fire is seen by the row's own camera. */
export const watchFire = (journey: Journey, lens: Lens) => {
  journey.moment = {
    ...journey.moment,
    carShare: 0,
    lens: lensToRoad(journey.track.room, lens),
    side: "room",
  };
};

const HIDE_PUSH_MS = 300;

/** The row's own pose for the world the camera is in. */
export const getJourneyPose = (journey: Journey): Pose => {
  const { deskPose, getRoomPose, moment, ms } = journey;
  if (moment.side === "desk") {
    return deskPose;
  }
  const pose = getRoomPose();
  // Leaving from an open version, its neighbours close up behind it.
  const kept = journey.kind === "closing" ? 1 - ease(0, HIDE_PUSH_MS, ms) : 1;
  return { ...pose, open: pose.open * kept, push: pose.push * kept };
};

/** Labels and buttons: gone at once, back as the camera arrives. */
export const getJourneyChrome = ({ kind, moment, ms, script }: Journey) => {
  if (moment.side === "desk") {
    return 0;
  }
  return kind === "opening"
    ? ease(script.arrivesMs - 800, script.arrivesMs, ms)
    : 1 - ease(0, 220, ms);
};
