import type { RefObject } from "react";

import { setLampFlare } from "@/components/lighting/lamp/desk-lamp";
import { dropDeskLean } from "@/lib/desk/desk-lean";
import { fadeDeskStage, holdDeskStage } from "@/lib/desk/desk-stage";
import type { TimelineGeometry } from "@/lib/time-machine/time-machine";
import {
  getPictureScale,
  holdTimecarPicture,
  PICTURE,
  recordTimecar,
  stopRecordingTimecar,
} from "@/lib/time-machine/timecar-picture";
import { getTimecar } from "@/lib/time-machine/timecar-rider";

import { takeDeskPicture } from "./desk/desk-picture";
import { createJourney, type Journey } from "./journey/journey";
import { getJourneyLayer } from "./journey/layer";
import { dropJourney, type JourneyMove, playJourney } from "./journey/play";
import { BOARD_MS } from "./journey/script-opening";
import { loadRoomSpace } from "./room/room-space";
import { syncDeskLight } from "./sync-desk-light";
import { getShot } from "./time-machine-camera-shot";
import { CAMERA_KEYS } from "./time-machine-constants";
import { readPose } from "./time-machine-helpers";
import { OPENING_SHOT } from "./time-machine-shots";
import type { CameraValues, Phase, Pose } from "./time-machine-types";

/** The toolbar can fade back in this long before it. */
const LAND_BEFORE_MS = 420;

interface TravelOptions {
  camera: CameraValues;
  canvasWindow: RefObject<HTMLElement | null>;
  geometry: TimelineGeometry;
  journeyRef: RefObject<Journey | null>;
  onLanding: () => void;
  phase: Phase;
  pose: Pose;
}

/** The car wears what the desk paints of it from here on. */
const keepPicture = () => recordTimecar(getPictureScale(PICTURE.width));

/** Plays the journey; once there, nothing wears the picture any more. */
const play = (
  { camera, journeyRef }: TravelOptions,
  isRewinding = false
): JourneyMove => {
  const move = playJourney(journeyRef, camera, isRewinding);
  return { ...move, finished: move.finished.then(stopRecordingTimecar) };
};

/** Carries on a journey this phase already has, or runs one back. */
const resume = (options: TravelOptions): JourneyMove | null => {
  const { camera, canvasWindow, geometry, journeyRef, phase } = options;
  const journey = journeyRef.current;
  if (!journey?.isTravelling) {
    return null;
  }
  const isSame = journey.geometry === geometry;
  if (isSame && journey.kind === "opening" && phase === "closing") {
    // Thought better of it: time runs back to the car in its spot, which has
    // calmed down since.
    keepPicture();
    if (canvasWindow.current) {
      syncDeskLight(canvasWindow.current, true);
    }
    const move = play(options, true);
    return {
      ...move,
      finished: move.finished.then(() => getTimecar()?.onRewound()),
    };
  }
  if (isSame && (journey.kind === "opening") === (phase === "timeline")) {
    return play(options);
  }
  dropJourney(journeyRef, camera);
  return null;
};

/** Gives the slice and the floor the desk to show. */
const showDeskPicture = (desk: HTMLElement, geometry: TimelineGeometry) => {
  const picture = takeDeskPicture(desk, geometry);
  // The picture was lit with everything back in its place. What the charge
  // has thrown aside left its shadow there, unless it was still moving.
  syncDeskLight(desk, false);
  if (picture) {
    // Not in the click's own frame, busy enough: the camera sees neither
    // before the car is through.
    window.setTimeout(() => getJourneyLayer()?.setDeskPicture(picture), 60);
    window.setTimeout(async () => {
      const room = await loadRoomSpace();
      room?.setDeskPicture(picture);
    }, 120);
  }
};

/**
 * The car's way between the desk and the room, with the camera behind it,
 * when this phase has one: into the room from the whole desk, and home from
 * the row at rest. The camera's own values are at its destination from the
 * start, so whatever the row does meanwhile, it is where the camera arrives.
 */
export const startTravel = (options: TravelOptions): JourneyMove | null => {
  const { camera, canvasWindow, geometry, journeyRef, onLanding, phase, pose } =
    options;
  const resumed = resume(options);
  if (resumed) {
    return resumed;
  }
  const shot = getShot(camera, phase);
  if (!shot) {
    setLampFlare(null);
    return null;
  }
  const isOpening = shot === OPENING_SHOT;
  const from = readPose(camera);
  let isBoarded = false;
  let isParked = false;
  let isLanding = false;
  let isRelit = false;
  const onStep = ({ lane, moment, ms, script }: Journey) => {
    getTimecar()?.setShown(moment.deskCar);
    fadeDeskStage(moment.dimming);
    if (isOpening) {
      // The desk's own car lies under the 3D one until they part.
      if (isBoarded !== ms >= BOARD_MS) {
        isBoarded = !isBoarded;
        getTimecar()?.[isBoarded ? "onBoarded" : "onRewound"]();
      }
      const isInRoom = moment.side === "room";
      if (canvasWindow.current && isInRoom !== isRelit) {
        // The car has taken its light along: the desk in the row is without
        // it. Run back over the desk, what lay there is aside for it again.
        isRelit = isInRoom;
        setLampFlare(null);
        syncDeskLight(canvasWindow.current, isInRoom);
      } else if (canvasWindow.current && !isInRoom && lane.hasMoved) {
        // What slides back behind it takes its shadow along.
        syncDeskLight(canvasWindow.current, false);
      }
      return;
    }
    // Over the desk, what slides back behind the car takes its shadow along.
    if (canvasWindow.current && (moment.side === "room" || lane.hasMoved)) {
      syncDeskLight(canvasWindow.current, !isRelit);
      isRelit = true;
    }
    if (!isLanding && ms >= script.arrivesMs - LAND_BEFORE_MS) {
      isLanding = true;
      onLanding();
    }
    if (!isParked && ms >= script.stopsMs) {
      isParked = true;
      getTimecar()?.onParked();
    }
  };
  const journey = createJourney({
    desk: canvasWindow.current,
    geometry,
    getRoomPose: isOpening ? () => readPose(camera) : () => from,
    kind: isOpening ? "opening" : "closing",
    onStep,
    roomPose: isOpening ? pose : from,
  });
  dropDeskLean();
  if (isOpening && canvasWindow.current) {
    // With no car to drive as well: the floor mirrors the desk either way.
    showDeskPicture(canvasWindow.current, geometry);
  }
  if (!journey) {
    // Nothing takes the car's light along, so it goes out here.
    setLampFlare(null);
    return null;
  }
  if (isOpening) {
    holdTimecarPicture();
    holdDeskStage();
  } else {
    keepPicture();
  }
  journeyRef.current = journey;
  for (const key of CAMERA_KEYS) {
    camera[key].jump(pose[key]);
  }
  return play(options);
};
