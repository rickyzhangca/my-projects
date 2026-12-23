import type { ScreenStudioRig } from "../rig/lighting-rig";

/**
 * What of the rig, beyond the lamp, changes a drawn surface: the render pass
 * in any mode, and at night the strip's place and colour temperature.
 */
export const screenRigSignature = (rig: ScreenStudioRig): string => {
  const pass = `${rig.renderPass}${rig.oakDesk ? ":oak" : ""}`;
  if (rig.nocturne <= 0.001) {
    return pass;
  }
  const { horizon, stripTint } = rig;
  return `${pass}|${Math.round(horizon.ax * 2)},${Math.round(horizon.ay * 2)},${Math.round(horizon.bx * 2)},${Math.round(horizon.by * 2)},${Math.round(horizon.z * 2)}|${stripTint.x.toFixed(3)},${stripTint.y.toFixed(3)},${stripTint.z.toFixed(3)}`;
};
