import type { RefObject } from "react";

import { smoothstep } from "@/lib/math";
import {
  getWindowRect,
  type TimelineGeometry,
  WINDOW_RADIUS_PX,
} from "@/lib/time-machine/time-machine";

import type { Journey } from "../journey/journey";
import { watchFire } from "../journey/journey-view";
import { getJourneyLayer } from "../journey/layer";
import { getRoomSpace, loadRoomSpace } from "../room/room-space";
import { getPushedRect } from "../time-machine-helpers";
import type { FrameEnv, FrameValues } from "./time-machine-frame-types";

/** The present and the row's corners once the camera is in the room. */
const getRestingPresent = (geometry: TimelineGeometry, journey: Journey) => {
  const radius = WINDOW_RADIUS_PX / journey.getRoomPose().scale;
  return {
    present: { ...getWindowRect(geometry, 0), radius },
    presentLight: 1,
    radius,
  };
};

/** Draws the floor and the windows' sides through the frame's camera. */
export const writeFrameRoom = (env: FrameEnv, fv: FrameValues) => {
  const { geometry, viewport } = env;
  const { crop, from, isOverDesk, lens, push, radius } = fv;
  const inset = crop * geometry.padding;
  const shift =
    getPushedRect(geometry, 0, from, push).x - getWindowRect(geometry, 0).x;
  const room = {
    geometry,
    present: {
      height: viewport.height - inset - crop * geometry.bottomPadding,
      radius: crop * radius,
      width: viewport.width - inset * 2,
      x: inset + shift,
      y: inset,
    },
    presentLight: smoothstep(0.1, 1, crop),
    radius,
    viewport,
  };
  const space = getRoomSpace();
  if (space) {
    space.draw({ ...room, isOverDesk, lens });
  }
  const journey = env.journeyRef.current;
  if (journey) {
    if (!journey.isTravelling) {
      watchFire(journey, lens);
    }
    const { moment, ms, script, track } = journey;
    getJourneyLayer()?.draw({
      moment,
      ms,
      // Through the slice the row is as it will be found.
      room: isOverDesk
        ? { ...room, ...getRestingPresent(geometry, journey) }
        : room,
      script,
      track,
    });
  }
};

/**
 * Puts the room's canvas over the vignette, inside the element that fades it
 * in, and returns how to take it out again.
 */
export const mountRoomSpace = (
  roomRef: RefObject<HTMLDivElement | null>,
  deskColor: string,
  redraw: () => void
) => {
  let isMounted = true;
  const mount = () => {
    const space = getRoomSpace();
    if (space && isMounted) {
      space.setDeskColor(deskColor);
      roomRef.current?.append(space.canvas);
    }
    const layer = getJourneyLayer();
    if (layer && isMounted) {
      layer.setDeskColor(deskColor);
      document.body.append(layer.canvas);
    }
  };
  if (getRoomSpace()) {
    mount();
  } else {
    void loadRoomSpace().then(() => {
      mount();
      redraw();
    });
  }
  return () => {
    isMounted = false;
    getRoomSpace()?.canvas.remove();
    getJourneyLayer()?.canvas.remove();
  };
};
