import { clamp, smoothstep, smoothstep01 } from "@/lib/math";
import { mossTrip } from "@/lib/moss/moss-trip";
import { createDescent } from "@/lib/plane/plane-descent";
import {
  PLANE_LANDING_DURATION_MS,
  type ScreenPoint,
  type ViewportSize,
} from "@/lib/plane/plane-flight";
import { TOUCHDOWN_T } from "@/lib/plane/plane-flight-landing";
import { angleDelta } from "@/lib/plane/plane-flight-math";
import { getFromScreen, toScreen } from "@/lib/plane/plane-flight-path";
import { PLANE_LANDING_TAIL_MS } from "@/lib/plane/plane-flight-poses";
import { getSkyLight } from "@/lib/plane/plane-sky";

import type { FlightStep } from "./plane-flight-overlay-types";

const MIN_DIVE_MS = 700;
/** The part of the flight over the desk, up to where the keel touches it. */
const GLIDE_MS = PLANE_LANDING_DURATION_MS * TOUCHDOWN_T;
/** How high over the desk the plane comes out of the cloud, in CSS px. */
const GLIDE_Z = 190;
const MAX_BANK = 0.6;

/**
 * The way home, from wherever the plane is to its keel on the desk, in one
 * line: `home` is where the desk plane lies once the camera is back.
 */
export const createDive = (
  { pose: from, skyLight }: FlightStep,
  speed: number,
  home: ScreenPoint,
  viewport: ViewportSize
) => {
  const durationMs =
    GLIDE_MS +
    Math.max(MIN_DIVE_MS, (mossTrip.remainingMs ?? 0) - PLANE_LANDING_TAIL_MS);
  const seen = toScreen(from, viewport);
  const fromScale = (from.size ?? 1) * seen.mag;
  const fly = createDescent(
    { speed, x: seen.x, y: seen.y, yaw: from.yaw },
    home,
    viewport,
    durationMs / 1000
  );

  const sample = (
    elapsedMs: number,
    size: ViewportSize,
    target: ScreenPoint
  ): FlightStep => {
    const t = clamp(elapsedMs / durationMs, 0, 1);
    const glide = clamp(1 - (durationMs - elapsedMs) / GLIDE_MS, 0, 1);
    const taken = smoothstep(0, 0.2, t);
    const { curvature, x, y, yaw } = fly(t);
    // The desk is still on its way up to its place until late in the glide.
    const settled = smoothstep(0.55, 0.96, glide);
    const z =
      from.z * (1 - smoothstep(0, 0.5, t)) +
      GLIDE_Z * smoothstep(0, 0.5, t) * (1 - smoothstep(0.05, 1, glide));
    const { mag } = toScreen({ x: 0, y: 0, z }, size);
    // Its size on the screen only ever grows until it sinks to the desk.
    const scale = fromScale * (mag / fromScale) ** smoothstep(0, 0.7, t);
    const bank = MAX_BANK * Math.tanh((curvature * 260) / MAX_BANK);
    const nose =
      -0.14 * smoothstep(0.02, 0.3, t) * (1 - smoothstep(0.5, 0.8, glide)) +
      0.12 * Math.sin(clamp((glide - 0.66) / 0.34, 0, 1) * Math.PI);
    return {
      anchor: target,
      deskBlend: smoothstep01((glide * TOUCHDOWN_T - 0.45) / 0.35),
      done: false,
      landed: true,
      pose: {
        opacity: from.opacity + (1 - from.opacity) * smoothstep(0, 0.6, t),
        pitch: from.pitch * (1 - taken) + nose,
        roll:
          from.roll * (1 - taken) +
          bank * taken * (1 - smoothstep(0.5, 0.96, glide)),
        shadowOpacity: smoothstep(0.42, 0.9, glide),
        size: scale / mag,
        yaw: from.yaw + angleDelta(from.yaw, yaw) * smoothstep(0, 0.05, t),
        ...getFromScreen(size).fromScreen(
          x + (target.x - home.x) * settled,
          y + (target.y - home.y) * settled,
          z
        ),
      },
      // Half the sky's light stays on it until it is down among the cards, or
      // the tube it passes on the way would flash it white at night.
      skyLight: Math.max(
        getSkyLight(mossTrip.cloud),
        skyLight * 0.5 * (1 - smoothstep(0.1, 0.9, glide))
      ),
    };
  };
  return { durationMs, sample };
};
