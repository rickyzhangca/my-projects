import type { RefObject } from "react";

import {
  isLampPaused,
  setLampFlare,
} from "@/components/lighting/lamp/desk-lamp";

import { CHARGE_LIGHT, ORB_Y, PLASMA_LAMP } from "./charge-config";

/** The car's own light takes over from the desk lamp as it outshines it. */
export const writeFlare = (
  bodyRef: RefObject<HTMLDivElement | null>,
  plasma: { energy: number; x: number },
  pulse: number,
  isParked: boolean,
  width: number,
  height: number
) => {
  if (isLampPaused("time-machine")) {
    // The time machine has the desk, and its light with it (`startTravel`).
    // Put out here, the lamp jumped back to the pointer at the next redraw,
    // and every shadow on the desk with it, a moment after the click.
    return;
  }
  const rect = bodyRef.current?.parentElement?.getBoundingClientRect();
  const zoom = rect ? rect.width / width : 0;
  if (!(rect && zoom > 0 && plasma.energy >= 0.01) || isLampPaused()) {
    setLampFlare(null);
    return;
  }
  const power = plasma.energy ** PLASMA_LAMP.curve;
  setLampFlare({
    // Parked it only fills in: at full strength every shadow went black.
    brightness: power * pulse * (isParked ? CHARGE_LIGHT.shadow : 1),
    weight: PLASMA_LAMP.weight * power,
    x: rect.left + plasma.x * zoom,
    y: rect.top + height * ORB_Y * zoom,
  });
};
