import type { RefObject } from "react";

import { ARRIVAL, type getSliceTimes } from "@/lib/time-machine/flux-charge";

import type { createChargeAssets } from "./charge-assets";
import { CHARGE_LIGHT, PLASMA_FLICKER } from "./charge-config";
import { writeFlare } from "./charge-flare";
import { getChargeBlur, isCarHome, isChargeCarShown } from "./charge-motion";
import { getRift as readRift } from "./charge-rift";
import type { ChargeState } from "./charge-state";

interface EffectDependencies {
  assets: ReturnType<typeof createChargeAssets>;
  bodyRef: RefObject<HTMLDivElement | null>;
  driveDistance: number;
  emergedMs: number;
  height: number;
  obscuredRef: RefObject<boolean>;
  rear: number;
  reducedMotion: boolean;
  slice: ReturnType<typeof getSliceTimes>;
  state: ChargeState;
  width: number;
}

export const createChargeEffects = ({
  assets,
  bodyRef,
  driveDistance,
  emergedMs,
  height,
  obscuredRef,
  rear,
  reducedMotion,
  slice,
  state,
  width,
}: EffectDependencies) => {
  const getBlur = (now: number) =>
    getChargeBlur(
      {
        departedAt: state.departedAt,
        driveDistance,
        hasRenderer: Boolean(assets.renderer),
        returnedAt: state.returnedAt,
        trip: state.trip,
      },
      now
    );
  const isShown = (now: number) =>
    isChargeCarShown(
      state.trip,
      now,
      state.departedAt,
      state.returnedAt,
      slice.goneAt
    );
  const getRift = (now: number) =>
    readRift(
      {
        departedAt: state.departedAt,
        emergedMs,
        rear,
        returnedAt: state.returnedAt,
        slice,
        trip: state.trip,
        width,
      },
      now
    );
  const getPulse = () => state.plasmaFlicker * (1 + 0.2 * state.impactSurge);
  const stepFlicker = (now: number, dt: number) => {
    if (now >= state.plasmaFlickerNext) {
      const { holdMs, max, min } = PLASMA_FLICKER;
      state.plasmaFlickerTarget = min + Math.random() * (max - min);
      state.plasmaFlickerNext =
        now + holdMs.min + Math.random() * (holdMs.max - holdMs.min);
    }
    state.plasmaFlicker +=
      (state.plasmaFlickerTarget - state.plasmaFlicker) *
      (1 - Math.exp(-dt / PLASMA_FLICKER.easeSeconds));
  };
  const getPlasma = (now: number) => {
    const rift = getRift(now);
    if (state.trip === "parked" || (state.level > 0 && isCarHome(state, now))) {
      return { energy: state.level * CHARGE_LIGHT.light, x: 0 };
    }
    if (state.trip === "departing") {
      const snap = rift.since >= 0 ? Math.max(0, 1 - rift.since / 260) : 0;
      return {
        energy: Math.max(Math.min(1, rift.orb), rift.open, snap),
        x: rift.x,
      };
    }
    if (state.trip === "returning") {
      const since = now - state.returnedAt;
      let flash = 0;
      ARRIVAL.flashesMs.forEach((at, index) => {
        if (since >= at) {
          flash = Math.max(
            flash,
            (0.55 + 0.25 * index) * Math.exp(-(since - at) / 110)
          );
        }
      });
      return { energy: Math.max(flash, rift.open), x: ARRIVAL.slidePx };
    }
    return { energy: 0, x: 0 };
  };
  const writePlasmaLight = (now: number) => {
    const plasma =
      reducedMotion || obscuredRef.current
        ? { energy: 0, x: 0 }
        : getPlasma(now);
    const pulse = getPulse();
    state.plasmaLight = plasma.energy * pulse;
    const shift = (plasma.x - width / 2) * Math.min(1, plasma.energy * 3);
    state.plasmaShift =
      state.trip === "departing" || state.trip === "away"
        ? Math.min(state.plasmaShift, shift)
        : shift;
    state.plasmaX = plasma.x;
    writeFlare(bodyRef, plasma, pulse, isCarHome(state, now), width, height);
  };
  return { getBlur, getPulse, getRift, isShown, stepFlicker, writePlasmaLight };
};
