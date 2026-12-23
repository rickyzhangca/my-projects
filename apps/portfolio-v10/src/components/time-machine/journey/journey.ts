import { getDeskLane, type LaneWay } from "@/lib/desk/desk-lane";
import { getHeldLean } from "@/lib/desk/desk-lean";
import { ease } from "@/lib/space";
import type { TimelineGeometry } from "@/lib/time-machine/time-machine";
import { getLens } from "@/lib/time-machine/time-machine-projection";
import {
  getTimecar,
  type TimecarRider,
} from "@/lib/time-machine/timecar-rider";

import { moveDeskLane, setDeskLane } from "../desk/desk-items";
import { getPose } from "../time-machine-helpers";
import type { Pose } from "../time-machine-types";
import { createJourneyLane, type JourneyLane } from "./lane";
import { getJourneyLayer } from "./layer";
import type { Moment, Script } from "./script";
import { getClosingScript } from "./script-closing";
import { getOpeningScript } from "./script-opening";
import {
  getClosingTrack,
  getOpeningTrack,
  lensToRoad,
  type Track,
} from "./track";
import { getViewLens, mixView, readView } from "./view";

/** The dark starts no nearer than this, however close the camera looks. */
const NEAREST_REACH = 1100;

export interface Journey {
  /** False once the camera has arrived and only the fire burns on. */
  isTravelling: boolean;
  kind: "closing" | "opening";
  /** Told after every tick, whoever is playing it. */
  onStep?: (journey: Journey) => void;
  moment: Moment;
  ms: number;
  /** The row's pose while the camera is in the room. */
  getRoomPose: () => Pose;
  deskPose: Pose;
  geometry: TimelineGeometry;
  /** What stands aside for the car. */
  lane: JourneyLane;
  script: Script;
  /** Run back from here, ms: it ends over the desk without its lean. */
  settlesFrom?: number;
  track: Track;
}

/** The photo's box and what is in its way, wherever the camera has the desk. */
const measureDesk = (rider: TimecarRider, desk: HTMLElement, way: LaneWay) => {
  const { transform } = desk.style;
  desk.style.transform = "none";
  const spot = rider.getBox();
  const aside = getDeskLane()?.hold(way) ?? [];
  setDeskLane(aside);
  desk.style.transform = transform;
  return { aside, spot };
};

/** The desk has back what stood aside, to bring home itself. */
export const releaseLane = () => {
  setDeskLane([]);
  getDeskLane()?.release();
};

interface JourneyOptions {
  desk: HTMLElement | null;
  geometry: TimelineGeometry;
  /** `roomPose` as it is now: it may be scrolled on the way there. */
  getRoomPose: () => Pose;
  kind: Journey["kind"];
  onStep: Journey["onStep"];
  /** Where it will rest, or, closing, where it sets off from. */
  roomPose: Pose;
}

/** A journey for the car, when it is there to take and its layer is built. */
export const createJourney = ({
  desk,
  geometry,
  getRoomPose,
  kind,
  onStep,
  roomPose,
}: JourneyOptions): Journey | null => {
  const layer = getJourneyLayer();
  const rider = getTimecar();
  if (!(layer && rider && desk)) {
    return null;
  }
  const { viewport } = geometry;
  const way = kind === "opening" ? "out" : "home";
  const { aside, spot } = measureDesk(rider, desk, way);
  const deskPose = getPose(geometry, "closing", 0, 0);
  const deskLens = getLens(viewport, deskPose);
  let track: Track;
  let script: Script;
  if (kind === "opening") {
    const lean = getHeldLean(viewport);
    track = getOpeningTrack(spot, layer.middle, geometry, roomPose);
    script = getOpeningScript({
      charge: lean?.charge ?? 0,
      desk: lean?.lens ?? deskLens,
      getRest: () => getLens(viewport, getRoomPose()),
      track,
      width: viewport.width,
    });
  } else {
    track = getClosingTrack(spot, layer.middle, geometry, roomPose);
    script = getClosingScript({
      desk: deskLens,
      from: getLens(viewport, roomPose),
      track,
      width: viewport.width,
    });
  }
  return {
    deskPose,
    geometry,
    getRoomPose,
    isTravelling: true,
    kind,
    lane: createJourneyLane(aside, way, script, track),
    moment: script.getMoment(0),
    ms: 0,
    onStep,
    script,
    track,
  };
};

/** Run back, the camera and the charge both let go of the car. */
const settle = (journey: Journey, moment: Moment): Moment => {
  const { deskPose, geometry, ms, script, settlesFrom, track } = journey;
  if (!settlesFrom || ms >= settlesFrom) {
    return moment;
  }
  const share = ease(0, settlesFrom, ms);
  const flat = lensToRoad(track.desk, getLens(geometry.viewport, deskPose));
  const view = mixView(readView(flat), readView(moment.lens), share);
  return {
    ...moment,
    charge: moment.charge * share,
    // Its own dimming does not come back, and what is left of it goes.
    desk: 1,
    dimming:
      share * Math.min(moment.dimming, script.getMoment(settlesFrom).dimming),
    lens: getViewLens(view, flat.focal),
    orb: moment.orb * share,
  };
};

export const setJourneyTime = (journey: Journey, ms: number) => {
  journey.ms = ms;
  journey.lane.setTime(ms);
  if (journey.lane.hasMoved) {
    moveDeskLane();
  }
  const moment = settle(journey, journey.script.getMoment(ms));
  const reach = Math.max(NEAREST_REACH, moment.lens.reach);
  journey.moment = { ...moment, lens: { ...moment.lens, reach } };
};
