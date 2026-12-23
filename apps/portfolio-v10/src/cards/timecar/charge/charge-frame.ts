import type { RefObject } from "react";

import type { createDeskParting } from "../parting/desk-parting";
import type { createRoomDim } from "./charge-dim";
import type { createChargeEffects } from "./charge-effects";
import type { createEmission } from "./charge-emission";
import { isCarHome } from "./charge-motion";
import type { createChargePaint } from "./charge-paint";
import type { createChargeScene } from "./charge-scene";
import type { createChargeSimulation } from "./charge-simulation";
import type { ChargeState } from "./charge-state";

interface FrameDependencies {
  chargingRef: RefObject<boolean>;
  dim: ReturnType<typeof createRoomDim>;
  effects: ReturnType<typeof createChargeEffects>;
  emission: ReturnType<typeof createEmission>;
  obscuredRef: RefObject<boolean>;
  paint: ReturnType<typeof createChargePaint>;
  parting: ReturnType<typeof createDeskParting>;
  /** Hands the frame just painted to the car's 3D self (charge-picture.ts). */
  putPicture: (offset: number) => void;
  reducedMotion: boolean;
  scene: ReturnType<typeof createChargeScene>;
  simulation: ReturnType<typeof createChargeSimulation>;
  state: ChargeState;
}

export const createChargeFrame =
  ({
    chargingRef,
    dim,
    effects,
    emission,
    obscuredRef,
    paint,
    parting,
    putPicture,
    reducedMotion,
    scene,
    simulation,
    state,
  }: FrameDependencies) =>
  (now: number, dt: number) => {
    simulation.followTrip(now);
    if (reducedMotion) {
      state.level = 0;
      scene.writeBody(now, 0);
      return false;
    }
    effects.stepFlicker(now, dt);
    const offset = simulation.step(now, dt);
    const isCharging = chargingRef.current;
    parting.step({
      dt,
      isCarRaised: dim.isRaised(),
      isCharging,
      isHome: isCarHome(state, now),
      level: state.level,
      now,
      offset,
      trip: state.trip,
    });
    scene.lean(now);
    effects.writePlasmaLight(now);
    dim.write({
      departedAt: state.departedAt,
      dt,
      isCharging,
      isClear: parting.isCarClear(),
      level: state.level,
      now,
      obscured: obscuredRef.current,
      plasmaLight: state.plasmaLight,
      plasmaShift: state.plasmaShift,
      plasmaX: state.plasmaX,
      reducedMotion,
      returnedAt: state.returnedAt,
      trip: state.trip,
    });
    // The car is painted for where that has put it, over the dark or under.
    const shading = paint.draw(now, offset);
    putPicture(offset);
    scene.writeBody(now, offset);
    scene.writeGlow(now, offset);
    const particles = state.arcs.length + state.motes.length;
    const settled =
      state.level === 0 &&
      dim.isSettled() &&
      state.plasmaLight < 0.01 &&
      !emission.isDrawn() &&
      (parting.isSettled() || (state.trip === "away" && parting.isLent())) &&
      particles === 0 &&
      !shading &&
      state.trip !== "departing" &&
      !(state.trip === "returning" && !state.returnedCalled);
    return !settled;
  };
