import { clamp, smoothstep } from "../math";
import { angleDelta, REST_YAW_RAD } from "./plane-flight-math";
import type { Waypoint3D } from "./plane-flight-math";
import {
  getFromScreen,
  getTurnRoll,
  samplePlanePath,
} from "./plane-flight-path";
import { PLANE_LANDING_DURATION_MS, REST_ROLL_RAD } from "./plane-flight-poses";
import type {
  FlightFramePose,
  ScreenPoint,
  ViewportSize,
} from "./plane-flight-types";

/** Share of the landing spent in the air; the rest is the tip onto its side. */
export const TOUCHDOWN_T = 0.8;

/** From the parting clouds down to the desk plane's resting centre. */
const getLandingWaypoints = (
  target: ScreenPoint,
  viewport: ViewportSize
): Waypoint3D[] => {
  const { fromScreen, vh, vw } = getFromScreen(viewport);
  const dirX = Math.cos(REST_YAW_RAD);
  const dirY = Math.sin(REST_YAW_RAD);
  // Approach runway point directly behind `target` along `-REST_YAW_RAD` so
  // the plane lines up squarely onto its resting angle before touching down.
  const runwayDist = Math.min(vw * 0.2, 210);
  return [
    fromScreen(vw * 0.22, vh * 0.16, 410),
    fromScreen(vw * 0.18, vh * 0.5, 265),
    fromScreen(
      Math.min(target.x - runwayDist * 1.45, vw * 0.3),
      Math.max(target.y + vh * 0.1, vh * 0.76),
      115
    ),
    fromScreen(target.x - runwayDist * dirX, target.y - runwayDist * dirY, 34),
    { x: target.x, y: target.y, z: 0 },
  ];
};

const getDescentPitch = (climb: number, speed: number) =>
  clamp(Math.atan2(climb, Math.max(speed * 0.85, 160)), -0.28, 0.15);

/**
 * Evaluates the graceful descending landing approach from the parting clouds
 * back onto the plane's exact resting position and `-14°` heading on the desk,
 * complete with a gentle pre-touchdown flare and rising desk shadow.
 */
export const sampleLandingFlight = (
  elapsedMs: number,
  target: ScreenPoint,
  viewport: ViewportSize
): FlightFramePose => {
  const rawT = clamp(elapsedMs / PLANE_LANDING_DURATION_MS, 0, 1);
  // First 80%: sweeping glide-in & touchdown on keel (z -> 0, roll -> 0).
  // Final 20% (~360ms): plane physically tips over onto its resting lower
  // wing (`roll: 0 -> REST_ROLL_RAD`) with a delicate damped paper settle.
  const glideT = clamp(rawT / TOUCHDOWN_T, 0, 1);
  const u = 1 - (1 - glideT) * (1 - glideT) * (1 - 0.18 * glideT);

  const approach = getLandingWaypoints(target, viewport);
  const {
    curvature,
    pos,
    speed: speed2D,
    vel,
    yaw: pathYaw,
  } = samplePlanePath(approach, u * (approach.length - 1));
  const lockYaw = smoothstep(0.72, 0.98, glideT);
  const yaw = pathYaw + angleDelta(pathYaw, REST_YAW_RAD) * lockYaw;

  // Nose gently dips during descent, then performs a realistic aerodynamic
  // flare (+7°) right before kissing the desk at glideT = 1.
  const descentPitch = getDescentPitch(vel.z, speed2D);
  const flare = Math.sin(clamp((glideT - 0.66) / 0.34, 0, 1) * Math.PI) * 0.12;
  const levelOut = smoothstep(0.72, 1.0, glideT);
  const pitch =
    rawT >= TOUCHDOWN_T
      ? 0
      : descentPitch * (1 - levelOut) +
        flare * (1 - smoothstep(0.92, 1.0, glideT));

  // Bank naturally into the sweeping approach turn, level wings for keel
  // touchdown, then tip naturally over onto the lower wing with micro-bounce.
  const approachRoll =
    getTurnRoll(curvature, 400, 0.72) * (1 - smoothstep(0.64, 0.94, glideT));

  let roll = approachRoll;
  if (rawT > TOUCHDOWN_T) {
    const tipT = clamp((rawT - TOUCHDOWN_T) / (1 - TOUCHDOWN_T), 0, 1);
    const tipProgress = smoothstep(0, 0.78, tipT);
    const bounce =
      tipT > 0.65
        ? Math.sin(((tipT - 0.65) / 0.35) * Math.PI) * 0.045 * (1 - tipT) * 3
        : 0;
    roll = REST_ROLL_RAD * (tipProgress + bounce);
  }

  const opacity = smoothstep(0.0, 0.22, glideT);
  const shadowOpacity = smoothstep(0.42, 0.9, glideT);

  if (rawT >= 1) {
    return {
      opacity: 1,
      pitch: 0,
      roll: REST_ROLL_RAD,
      shadowOpacity: 1,
      x: target.x,
      y: target.y,
      yaw: REST_YAW_RAD,
      z: 0,
    };
  }

  return {
    opacity,
    pitch,
    roll,
    shadowOpacity,
    x: rawT >= TOUCHDOWN_T ? target.x : pos.x,
    y: rawT >= TOUCHDOWN_T ? target.y : pos.y,
    yaw: rawT >= TOUCHDOWN_T ? REST_YAW_RAD : yaw,
    z: rawT >= TOUCHDOWN_T ? 0 : Math.max(0, pos.z),
  };
};
