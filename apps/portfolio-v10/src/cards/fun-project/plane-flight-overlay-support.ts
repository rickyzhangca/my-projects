import type { LocalShadowProxy } from "@/components/lighting/desk-proxies";
import { PLANE_REST_ROTATE_DEG } from "@/lib/origami-plane";
import {
  type LocalPlanePose,
  sampleLandingFlight,
  sampleTakeoffFlight,
  type ScreenPoint,
} from "@/lib/plane-flight";

import type { PlaneFlightMode } from "./plane-flight-overlay-types";

export const MAX_FLIGHT_DPR = 2;
export const RAD_TO_DEG = 180 / Math.PI;
const REST_YAW_RAD = (PLANE_REST_ROTATE_DEG * Math.PI) / 180;
export const REST_COS = Math.cos(REST_YAW_RAD);
export const REST_SIN = Math.sin(REST_YAW_RAD);
export const IDENTITY_LINEAR = { a: 1, b: 0, c: 0, d: 1 } as const;
export const NO_SHADOWS: readonly LocalShadowProxy[] = [];

export const clamp01 = (value: number): number =>
  Math.min(1, Math.max(0, value));
export const smoothstep01 = (value: number): number => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export const measureElementCenter = (
  el: HTMLElement | null,
  fallback: ScreenPoint
): ScreenPoint => {
  if (!el) {
    return fallback;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width <= 1 || rect.height <= 1) {
    return fallback;
  }
  return {
    x: rect.left + rect.width * 0.5,
    y: rect.top + rect.height * 0.5,
  };
};

/** The plane's pose `elapsedMs` into a flight from or to `anchor`. */
export const sampleFlightPose = (
  mode: PlaneFlightMode,
  elapsedMs: number,
  anchor: ScreenPoint,
  startPose: LocalPlanePose,
  scale: number,
  viewport: { height: number; width: number }
) =>
  mode === "takeoff"
    ? sampleTakeoffFlight(elapsedMs, anchor, viewport, startPose, scale)
    : sampleLandingFlight(elapsedMs, anchor, viewport);
