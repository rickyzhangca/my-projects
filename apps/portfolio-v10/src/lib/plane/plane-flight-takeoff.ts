import { clamp, smoothstep } from "../math";
import type { Waypoint3D } from "./plane-flight-math";
import { angleDelta, REST_YAW_RAD } from "./plane-flight-math";
import {
  getFromScreen,
  getTurnRoll,
  samplePlanePath,
} from "./plane-flight-path";
import {
  HOVER_LOCAL_POSE,
  PLANE_SKY_Z,
  PLANE_TAKEOFF_DURATION_MS,
} from "./plane-flight-poses";
import type {
  FlightFramePose,
  LocalPlanePose,
  ScreenPoint,
  ViewportSize,
} from "./plane-flight-types";

const WIND_UP_PX = 26;

interface TakeoffOptions {
  /** Where the path goes on to after the loop. */
  beyond?: readonly Waypoint3D[];
  /** How hard the plane was thrown, 0 to 1. */
  power?: number;
}

/** The takeoff loop's waypoints; the flight into the sky goes on from the last. */
export const getTakeoffWaypoints = (
  start: ScreenPoint,
  viewport: ViewportSize,
  initialPose: LocalPlanePose = HOVER_LOCAL_POSE,
  scale = 1,
  power = 0
): Waypoint3D[] => {
  const { fromScreen, vh, vw } = getFromScreen(viewport);
  const dirX = Math.cos(REST_YAW_RAD);
  const dirY = Math.sin(REST_YAW_RAD);
  // Waypoints trace the sweeping counter-clockwise climbing loop cleanly
  // inside the viewport while approaching the lens (z: 24 -> 430px, ~1.75x).
  // A harder throw leaves the desk further along its nose before it turns.
  const leadDist = Math.min(vw * 0.2, 230) * (1 + 0.45 * power);
  const startGlide = initialPose.glide * scale;
  const startLift = Math.max(0, initialPose.lift * scale);
  return [
    {
      x: start.x + startGlide * dirX,
      y: start.y + startGlide * dirY,
      z: startLift,
    },
    fromScreen(
      Math.min(vw * 0.82, start.x + leadDist * dirX),
      Math.max(vh * 0.56, start.y + leadDist * dirY),
      88
    ),
    fromScreen(vw * 0.86, vh * 0.34, 165),
    fromScreen(vw * 0.62, vh * 0.14, 245),
    fromScreen(vw * 0.2, vh * 0.22, 320),
    fromScreen(vw * 0.17, vh * 0.56, 380),
    fromScreen(vw * 0.36, vh * 0.74, PLANE_SKY_Z),
  ];
};

/**
 * Brisk aerodynamic throw: snappy immediate launch that glides steadily
 * through the entire grand counter-clockwise spiral without stalling.
 */
const getTakeoffTravel = (rawT: number) =>
  clamp(rawT + 0.14 * Math.sin(rawT * Math.PI) * (1 - rawT * 0.5), 0, 1);

/** How fast the loop is still being flown as it ends, in loops per second. */
export const getTakeoffExitRate = (durationMs: number) =>
  (1 - 0.07 * Math.PI) / (durationMs / 1000);

/** A thrown plane covers the same loop in less time. */
export const getTakeoffDuration = (power: number) =>
  PLANE_TAKEOFF_DURATION_MS * (1 - 0.16 * power);

/** The plane `index` waypoints along a path that starts with the takeoff. */
export const poseTakeoff = (
  waypoints: readonly Waypoint3D[],
  index: number,
  rawT: number,
  initialPose: LocalPlanePose
): FlightFramePose => {
  const { climb, curvature, pos, yaw } = samplePlanePath(waypoints, index);
  // Blend seamlessly from exact resting heading over the first 10% of flight.
  const yawBlend = smoothstep(0, 0.1, rawT);
  // Nose-up pitch tracks vertical climb angle smoothly from initial hover pitch.
  const climbPitch = clamp(Math.atan(climb / 0.72), -0.25, 0.48);
  const pitchBlend = smoothstep(0, 0.14, rawT);
  // Aerodynamic banking proportional to signed 2D path curvature: leans inward
  // into the sweeping counter-clockwise left turn!
  const rollBlend = smoothstep(0, 0.18, rawT);
  return {
    opacity: 1,
    pitch: initialPose.pitch * (1 - pitchBlend) + climbPitch * pitchBlend,
    roll:
      initialPose.roll * (1 - rollBlend) +
      getTurnRoll(curvature, 460, 0.82) * rollBlend,
    // Shadow stays visible during the initial low-altitude launch over the desk,
    // then dissolves cleanly as the plane climbs high and Moss World takes over.
    shadowOpacity:
      initialPose.shadowOpacity * (1 - smoothstep(0.14, 0.42, rawT)),
    x: pos.x,
    y: pos.y,
    yaw: REST_YAW_RAD + angleDelta(REST_YAW_RAD, yaw) * yawBlend,
    z: pos.z,
  };
};

/**
 * Evaluates the sweeping counter-clockwise climbing takeoff loop across the
 * full viewport: launches right/up-right off the desk, arcs up the right edge,
 * sweeps across the top and down the left edge while climbing toward the
 * camera, on its way to the waypoints `beyond`.
 */
export const sampleTakeoffFlight = (
  elapsedMs: number,
  start: ScreenPoint,
  viewport: ViewportSize,
  initialPose: LocalPlanePose = HOVER_LOCAL_POSE,
  scale = 1,
  { beyond = [], power = 0 }: TakeoffOptions = {}
): FlightFramePose => {
  const rawT = clamp(elapsedMs / getTakeoffDuration(power), 0, 1);
  const waypoints = getTakeoffWaypoints(
    start,
    viewport,
    initialPose,
    scale,
    power
  );
  const pose = poseTakeoff(
    [...waypoints, ...beyond],
    getTakeoffTravel(rawT) * (waypoints.length - 1),
    rawT,
    initialPose
  );
  // A plane that was only clicked draws back for a moment before it goes; a
  // held one is drawn back already.
  const windUp =
    WIND_UP_PX *
    scale *
    (1 - power) *
    Math.sin(clamp(rawT / 0.1, 0, 1) * Math.PI) ** 2;
  return {
    ...pose,
    x: pose.x - Math.cos(pose.yaw) * windUp,
    y: pose.y - Math.sin(pose.yaw) * windUp,
  };
};
