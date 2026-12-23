import { smoothstep } from "@/lib/math";
import { LABEL_SPACE_PX } from "@/lib/time-machine/time-machine";

import {
  DEPTH_BAND_MARGIN_PX,
  DEPTH_LAYERS,
  DEPTH_YAW,
  SQUARED_YAW,
} from "../time-machine-constants";
import type { FrameEnv, FrameValues } from "./time-machine-frame-types";

/** Blurs change in steps no eye can tell apart, not on every frame. */
const BLUR_STEP_PX = 0.1;
/** Below this much blur a layer only costs. */
const LEAST_BLUR_PX = 0.15;

/**
 * Focuses the camera. The lens opens as it comes to face the row, so its
 * sides go soft by degrees, and stops down again as it turns away or as one
 * window takes the screen. The soft sides start at the edges of the window
 * in focus wherever a zoom has got them, so it pushes them off the screen as
 * it grows and is never blurred itself.
 */
export const writeFrameDepth = (env: FrameEnv, fv: FrameValues) => {
  const { depthLeftRef, depthRightRef, geometry, viewport } = env;
  const { isOverDesk, lens, scale, timelineLight } = fv;
  // How far from square to the row the camera looks, radians.
  const turn = Math.acos(Math.min(1, Math.abs(lens.forward[2])));
  const faced = 1 - smoothstep(SQUARED_YAW, DEPTH_YAW, turn);
  const open = isOverDesk ? 0 : smoothstep(0, 1, timelineLight) * faced;
  const grown = scale / geometry.timelineScale;
  const restHeight = geometry.window.height * geometry.timelineScale;
  const middle = (viewport.height - LABEL_SPACE_PX) / 2;
  // Turned, the near windows stand taller than the row does at rest.
  const reach =
    turn > SQUARED_YAW
      ? viewport.height
      : (restHeight / 2) * grown + LABEL_SPACE_PX + DEPTH_BAND_MARGIN_PX;
  const top = Math.max(0, Math.round(middle - reach));
  const bottom = Math.min(viewport.height, Math.round(middle + reach));
  const push =
    (geometry.window.width * geometry.timelineScale * (grown - 1)) / 2;
  for (const [side, towards] of [
    [depthLeftRef.current, -1],
    [depthRightRef.current, 1],
  ] as const) {
    if (!side) {
      continue;
    }
    side.style.visibility = open > 1e-3 ? "" : "hidden";
    side.style.top = `${top}px`;
    side.style.height = `${bottom - top}px`;
    side.style.transform = `translateX(${(towards * push).toFixed(1)}px)`;
    for (const [index, { blur }] of DEPTH_LAYERS.entries()) {
      const layer = side.children[index] as HTMLElement;
      const radius = Math.round((blur * open) / BLUR_STEP_PX) * BLUR_STEP_PX;
      const filter =
        radius > LEAST_BLUR_PX ? `blur(${radius.toFixed(1)}px)` : "none";
      if (layer.style.backdropFilter !== filter) {
        layer.style.backdropFilter = filter;
        layer.style.setProperty("-webkit-backdrop-filter", filter);
      }
    }
  }
};
