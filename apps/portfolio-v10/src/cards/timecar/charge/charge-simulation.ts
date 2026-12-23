import type { RefObject } from "react";

import {
  getArrivalOffset,
  getDriveOffset,
  type getSliceTimes,
  OPEN_MS,
  type Point,
  RETURN_MS,
  stepCharge,
} from "@/lib/time-machine/flux-charge";
import { getTimecar } from "@/lib/time-machine/timecar-rider";

import type { Trip } from "../trip";
import type { createArrivalBolts } from "./charge-arrival-bolts";
import type { createChargeAssets } from "./charge-assets";
import {
  MAX_TRAILS,
  RIDE_UPLOAD_DELAY_MS,
  STEAM_UPLOAD_DELAY_MS,
  SURGE_SECONDS,
} from "./charge-config";
import type { createMoteEmitter } from "./charge-mote-emitter";
import type { createChargeShader } from "./charge-shader";
import type { ChargeState } from "./charge-state";
import { stepSurge } from "./charge-surge";

interface SimulationDependencies {
  arrivalBolts: ReturnType<typeof createArrivalBolts>;
  /** See FluxCharge's `arrivedMs`. */
  arrivedRef: RefObject<number>;
  assets: ReturnType<typeof createChargeAssets>;
  callbacksRef: RefObject<{ onDeparted: () => void; onReturned: () => void }>;
  chargingRef: RefObject<boolean>;
  driveDistance: number;
  emergedMs: number;
  isShown: (now: number) => boolean;
  measureDeskPoint: () => Point | undefined;
  measureFireLength: () => number;
  shader: ReturnType<typeof createChargeShader>;
  slice: ReturnType<typeof getSliceTimes>;
  spawnMotes: ReturnType<typeof createMoteEmitter>;
  state: ChargeState;
  tripRef: RefObject<Trip>;
}

export const createChargeSimulation = ({
  arrivalBolts,
  arrivedRef,
  assets,
  callbacksRef,
  chargingRef,
  driveDistance,
  emergedMs,
  isShown,
  measureDeskPoint,
  measureFireLength,
  shader,
  slice,
  spawnMotes,
  state,
  tripRef,
}: SimulationDependencies) => {
  const followTrip = (now: number) => {
    const next = tripRef.current;
    if (next === state.trip) {
      return;
    }
    state.trip = next;
    clearTimeout(state.steamTimer);
    if (next === "away") {
      state.steamTimer = window.setTimeout(
        () => {
          assets.renderer?.prepareSteam(true);
          shader.reserveReturn();
        },
        getTimecar() ? RIDE_UPLOAD_DELAY_MS : STEAM_UPLOAD_DELAY_MS
      );
    }
    if (next === "departing") {
      assets.renderer?.prepareSteam(false);
      state.departedAt = now;
      state.departedCalled = false;
      shader.resetReservation();
      state.sliceBolts = [];
      state.trails = [
        {
          anchor: measureDeskPoint(),
          departedAt: now,
          length: measureFireLength(),
        },
        ...state.trails,
      ].slice(0, MAX_TRAILS);
    } else if (next === "returning") {
      assets.renderer?.prepareSteam(true);
      state.returnedAt = now - arrivedRef.current;
      state.returnedCalled = false;
      arrivalBolts.reset(arrivedRef.current > 0);
      state.level = 0;
    }
  };
  let isReserved = false;
  /**
   * While it charges the GPU has time to size the arrival's canvas. On the
   * first hover the renderer is still on its way, so it asks until it is there.
   */
  const reserveEarly = () => {
    const isCharging = state.trip === "parked" && chargingRef.current;
    if (!isCharging) {
      isReserved = false;
    } else if (!isReserved && assets.renderer) {
      shader.reserveReturn();
      isReserved = true;
    }
  };
  const step = (now: number, dt: number) => {
    reserveEarly();
    const elapsed = now - state.departedAt;
    const departing = state.trip === "departing";
    const returning = state.trip === "returning";
    let offset = 0;
    if (departing) {
      offset = getDriveOffset(elapsed, driveDistance);
    } else if (returning) {
      offset = getArrivalOffset(now - state.returnedAt);
    }
    if (returning) {
      arrivalBolts.throwFlashForks(now, offset, state.returnedAt);
      arrivalBolts.throwLandingBolts(
        now,
        state.returnedAt,
        emergedMs,
        state.arcs,
        assets.outline
      );
    }
    if (departing && isShown(now)) {
      state.level = Math.min(1, state.level + dt / SURGE_SECONDS);
    } else if (isShown(now)) {
      state.level = stepCharge(state.level, chargingRef.current, dt);
    } else {
      state.level = 0;
      if (!returning) {
        state.arcs = [];
      }
    }
    if (departing && elapsed >= OPEN_MS && !state.departedCalled) {
      state.departedCalled = true;
      callbacksRef.current.onDeparted();
    }
    if (
      state.trip === "returning" &&
      now - state.returnedAt >= RETURN_MS &&
      !state.returnedCalled
    ) {
      state.returnedCalled = true;
      callbacksRef.current.onReturned();
    }
    if (isShown(now)) {
      spawnMotes({
        coils: assets.outline.coils,
        departedAt: state.departedAt,
        dt,
        motes: state.motes,
        noseAt: slice.noseAt,
        now,
        trip: state.trip,
      });
    } else {
      state.motes = [];
    }
    state.arcs = state.arcs.filter((arc) => now - arc.born < arc.life);
    state.motes = state.motes.filter((mote) => now - mote.born < mote.life);
    state.impactSurge = stepSurge(state.motes, state.impactSurge, now, dt);
    return offset;
  };
  return { followTrip, step };
};
