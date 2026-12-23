import type { LocalShadowProxy } from "@/components/lighting/desk/desk-proxies";
import { PLANE_REST_ROTATE_DEG } from "@/lib/origami/origami-plane";
import type { ScreenPoint } from "@/lib/plane/plane-flight";

export const MAX_FLIGHT_DPR = 2;
export const RAD_TO_DEG = 180 / Math.PI;
const REST_YAW_RAD = (PLANE_REST_ROTATE_DEG * Math.PI) / 180;
export const REST_COS = Math.cos(REST_YAW_RAD);
export const REST_SIN = Math.sin(REST_YAW_RAD);
export const IDENTITY_LINEAR = { a: 1, b: 0, c: 0, d: 1 } as const;
export const NO_SHADOWS: readonly LocalShadowProxy[] = [];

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
