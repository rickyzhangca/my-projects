import { smoothstep } from "../math";
import type { ScreenBox } from "../moss/moss-trip";
import {
  CIRCUIT_POINTS,
  type Circuit,
  getCircuit,
  getCircuitPoint,
} from "./plane-circuit";
import type { Waypoint3D } from "./plane-flight-math";
import { getFromScreen } from "./plane-flight-path";
import type { ViewportSize } from "./plane-flight-types";

/** Waypoints between the takeoff loop and the circuit. */
export const APPROACH_POINTS = 2;

/**
 * The way from the end of the takeoff loop onto the circuit and `count`
 * waypoints of it: round below the iPad, sinking away from the camera.
 */
export const getSkyWaypoints = (
  ipad: ScreenBox | null,
  viewport: ViewportSize,
  count = 3
): Waypoint3D[] => {
  const { fromScreen, vh, vw } = getFromScreen(viewport);
  const circuit = getCircuit(ipad, viewport);
  const approach = circuit.isWide
    ? [
        fromScreen(vw * 0.59, vh * 0.765, 300),
        fromScreen(vw * 0.74, vh * 0.755, 130),
      ]
    : [
        fromScreen(vw * 0.76, vh * 0.78, 300),
        fromScreen(vw * 0.93, vh * 0.5, 130),
      ];
  return [...approach, ...getCircuitWaypoints(circuit, 0, count)];
};

/** `count` waypoints round the circuit from the one numbered `from`. */
export const getCircuitWaypoints = (
  circuit: Circuit,
  from: number,
  count: number
): Waypoint3D[] =>
  Array.from({ length: count }, (_, i) =>
    getCircuitPoint(circuit, JOIN + (from + i) / CIRCUIT_POINTS)
  );

/** How far into the first turn the plane joins it, in laps. */
const JOIN = 0.075;

/** 0 in the desk's light, 1 in the sun above the cloud. */
export const getSkyLight = (cloud: number) => smoothstep(0.3, 0.72, cloud);

/** The sky's type takes the paper plane over as the cloud's own marks appear. */
export const getTypeShare = (cloud: number) => smoothstep(0.7, 0.9, cloud);

/** The air under a small plane: radians of pitch and roll. */
export const getGlideSway = (seconds: number) => ({
  pitch: Math.sin(seconds * 0.83 + 0.6) * 0.04,
  roll: Math.sin(seconds * 0.61) * 0.08,
});
