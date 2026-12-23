import type { RefObject } from "react";

import { ARRIVAL, DRIVE_END_MS, OPEN_MS } from "@/lib/time-machine/flux-charge";

import type { Trip } from "../trip";
import { ORB_Y, ROOM_DIM } from "./charge-config";
import type { RoomDark } from "./charge-emission";
import { isCarHome } from "./charge-motion";
import type { createShade } from "./charge-shade";

interface DimFrame {
  departedAt: number;
  dt: number;
  isCharging: boolean;
  /** Nothing lies on the car, so it can rise over the dark. */
  isClear: boolean;
  level: number;
  now: number;
  obscured: boolean;
  /** The light the charge throws on the desk, and where along it. */
  plasmaLight: number;
  plasmaX: number;
  plasmaShift: number;
  reducedMotion: boolean;
  returnedAt: number;
  trip: Trip;
}

const getTarget = (frame: DimFrame) => {
  const { departedAt, isClear, level, now, reducedMotion, returnedAt, trip } =
    frame;
  if (reducedMotion || trip === "away") {
    return 0;
  }
  if (trip === "departing") {
    return now - departedAt < OPEN_MS ? 1 : 0;
  }
  if (!isCarHome(frame, now)) {
    return now - returnedAt < ROOM_DIM.returnMs ? 1 : 0;
  }
  return isClear ? level * ROOM_DIM.parked : 0;
};

/** Whether the car stands over the desk's dark, and all that lies there. */
const isOverDark = (frame: DimFrame, dim: number) => {
  const { isCharging, isClear, level, now, plasmaLight, trip } = frame;
  if (trip === "away") {
    return plasmaLight > 0.01;
  }
  if (isCarHome(frame, now)) {
    // Let go, it is soon down again for its neighbours to come back to: under
    // the last of the dark it looks as it does over it (room-dark.glsl).
    return (
      isClear &&
      (isCharging ? level > 0 || dim > 0 : level > ROOM_DIM.lowerLevel)
    );
  }
  return true;
};

const NO_DARK: RoomDark = { dark: 0, pool: 0, poolAt: 0 };

/** The room's lamps going down round the car, and the car over the dark. */
export const createRoomDim = (
  shade: ReturnType<typeof createShade>,
  bodyRef: RefObject<HTMLDivElement | null>,
  width: number,
  height: number
) => {
  let dim = 0;
  let dimPool = 0;
  let room = NO_DARK;
  let raised: HTMLElement | undefined;
  const raise = (isRaised: boolean) => {
    if (!isRaised) {
      delete raised?.dataset.timeTravel;
      raised = undefined;
      return;
    }
    const item = bodyRef.current?.parentElement?.closest<HTMLElement>(
      ".canvas-entrance-item"
    );
    if (!raised && item) {
      item.dataset.timeTravel = "";
      raised = item;
    }
  };
  const clear = () => {
    dim = 0;
    dimPool = 0;
    room = NO_DARK;
    shade.remove();
    raise(false);
  };
  const write = (frame: DimFrame) => {
    const { departedAt, dt, now, plasmaLight, trip } = frame;
    if (frame.obscured) {
      clear();
      return;
    }
    const target = getTarget(frame);
    let seconds: number = ROOM_DIM.inSeconds;
    if (target <= dim) {
      seconds =
        trip === "returning" ? ROOM_DIM.outSeconds : ROOM_DIM.liftSeconds;
      if (isCarHome(frame, now) && dim <= ROOM_DIM.parked) {
        seconds = ROOM_DIM.parkedOutSeconds;
      }
    }
    dim += (target - dim) * (1 - Math.exp(-dt / seconds));
    if (target === 0) {
      dim = Math.max(0, dim - dt * ROOM_DIM.lastPerSecond);
    }
    const arrived = now - frame.returnedAt;
    raise(isOverDark(frame, dim));
    const carStands =
      trip === "parked" ||
      (trip === "departing" && now - departedAt < DRIVE_END_MS) ||
      (trip === "returning" && arrived >= ARRIVAL.appearMs);
    const poolTarget = Math.min(
      ROOM_DIM.poolMax,
      Math.max(plasmaLight * 1.3, carStands ? ROOM_DIM.carPool : 0)
    );
    dimPool +=
      (poolTarget - dimPool) * (1 - Math.exp(-dt / ROOM_DIM.poolSeconds));
    room = {
      dark: dim * ROOM_DIM.outer,
      pool: dimPool,
      poolAt: frame.plasmaShift,
    };
    shade.write({
      ...room,
      light: plasmaLight,
      lightAt: { x: frame.plasmaX - width / 2, y: height * (ORB_Y - 0.5) },
    });
  };
  return {
    clear,
    /** The dark on the car itself: what it stands over does not reach it. */
    getCarRoom: () => (raised ? room : NO_DARK),
    isRaised: () => raised !== undefined,
    isSettled: () => dim === 0 && raised === undefined,
    write,
  };
};
