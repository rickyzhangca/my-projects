import { smoothstep } from "@/lib/math";
import { mossTrip } from "@/lib/moss/moss-trip";
import {
  CIRCUIT_POINTS,
  getCircuit,
  getCruiseSpeed,
  getSkyLength,
  getSkySize,
} from "@/lib/plane/plane-circuit";
import type {
  FlightFramePose,
  LocalPlanePose,
  ScreenPoint,
  ViewportSize,
} from "@/lib/plane/plane-flight";
import type { Waypoint3D } from "@/lib/plane/plane-flight-math";
import { samplePlanePath, toScreen } from "@/lib/plane/plane-flight-path";
import {
  getTakeoffExitRate,
  getTakeoffWaypoints,
  poseTakeoff,
} from "@/lib/plane/plane-flight-takeoff";
import {
  APPROACH_POINTS,
  getCircuitWaypoints,
  getGlideSway,
  getSkyWaypoints,
} from "@/lib/plane/plane-sky";

interface SkyLegOptions {
  initialPose: LocalPlanePose;
  power: number;
  scale: number;
  takeoffMs: number;
}

/** How quickly the plane slows from its climb to a cruise, per second. */
const SLOWING_RATE = 1.5;
/** Lengths a second on the way to the round, which it reaches with the camera. */
const JOINING_RATE = 2.4;

/** The plane from the end of its takeoff loop, round and round the clouds. */
export const createSkyLeg = ({
  initialPose,
  power,
  scale,
  takeoffMs,
}: SkyLegOptions) => {
  let seconds = 0;
  /** Waypoints flown since the loop, and px per second. */
  let flown = 0;
  let speed: number | null = null;

  const getWaypoints = (viewport: ViewportSize): Waypoint3D[] =>
    getSkyWaypoints(mossTrip.ipad, viewport);

  /** The path near the plane, and where on it the plane is. */
  const getLocalPath = (start: ScreenPoint, viewport: ViewportSize) => {
    const lap = flown - APPROACH_POINTS - 1;
    if (lap > 3) {
      const from = Math.floor(lap) - 2;
      const circuit = getCircuit(mossTrip.ipad, viewport);
      return {
        index: lap - from,
        path: getCircuitWaypoints(circuit, from % CIRCUIT_POINTS, 6),
      };
    }
    const loop = getTakeoffWaypoints(
      start,
      viewport,
      initialPose,
      scale,
      power
    );
    return {
      index: loop.length - 1 + flown,
      path: [...loop, ...getSkyWaypoints(mossTrip.ipad, viewport, 6)],
    };
  };

  const step = (
    dt: number,
    start: ScreenPoint,
    viewport: ViewportSize
  ): FlightFramePose => {
    const { index, path } = getLocalPath(start, viewport);
    const here = samplePlanePath(path, index);
    // `speed` in the sample is per whole path; here it is per waypoint.
    const perPoint = Math.max(here.speed / (path.length - 1), 1);
    speed ??=
      getTakeoffExitRate(takeoffMs) *
      (path.length - 1 - APPROACH_POINTS - 6) *
      perPoint;
    const length = getSkyLength(viewport);
    const cruise =
      getCruiseSpeed(toScreen(here.pos, viewport), mossTrip.cover, length) +
      length *
        JOINING_RATE *
        (1 - smoothstep(0.5, APPROACH_POINTS + 1.5, flown));
    speed = cruise + (speed - cruise) * Math.exp(-SLOWING_RATE * dt);
    flown += (speed * dt) / perPoint;
    seconds += dt;
    const pose = poseTakeoff(path, index, 1, initialPose);
    const settle = smoothstep(0.6, APPROACH_POINTS + 1, flown);
    const sway = getGlideSway(seconds);
    const size = getSkySize(viewport, scale);
    return {
      ...pose,
      pitch: pose.pitch * (1 - settle) + (0.08 + sway.pitch) * settle,
      roll: pose.roll * (1 - 0.6 * settle) + sway.roll * settle,
      size: 1 + (size - 1) * smoothstep(0, APPROACH_POINTS + 1.6, flown),
    };
  };
  return { getWaypoints, step };
};
