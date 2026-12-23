import {
  angleDelta,
  evalCatmullRom,
  REST_YAW_RAD,
  type Waypoint3D,
} from "./plane-flight-math";
import type { ViewportSize } from "./plane-flight-types";

const PERSPECTIVE = 1000;

/**
 * Converts a point on the screen at altitude `z` into the 3D point that is
 * seen there, so perspective never pushes a high arc out of the viewport.
 */
export const getFromScreen = (viewport: ViewportSize) => {
  const vw = Math.max(viewport.width, 320);
  const vh = Math.max(viewport.height, 320);
  const fromScreen = (sx: number, sy: number, z: number): Waypoint3D => {
    const invMag = Math.max(PERSPECTIVE - z, 120) / PERSPECTIVE;
    return {
      x: vw * 0.5 + (sx - vw * 0.5) * invMag,
      y: vh * 0.5 + (sy - vh * 0.5) * invMag,
      z,
    };
  };
  return { fromScreen, vh, vw };
};

/** Where a point is seen on the screen, and how much larger than at z = 0. */
export const toScreen = (
  { x, y, z }: Waypoint3D,
  { height, width }: ViewportSize
) => {
  const mag = PERSPECTIVE / Math.max(PERSPECTIVE - z, 80);
  return {
    mag,
    x: width * 0.5 + (x - width * 0.5) * mag,
    y: height * 0.5 + (y - height * 0.5) * mag,
  };
};

/** How far along the path a turn is felt to either side, in waypoints. */
const LEAN_REACH = 0.5;

/** The point `index` waypoints along a path, its heading and its turn. */
export const samplePlanePath = (
  waypoints: readonly Waypoint3D[],
  index: number
) => {
  const last = waypoints.length - 1;
  const at = (place: number) => evalCatmullRom(waypoints, place / last);
  const { pos, vel } = at(index);
  // The bend at a single point jumps from one waypoint to the next, and a
  // plane rolled by it flips over and back; over a stretch it is even.
  const back = at(Math.max(0, index - LEAN_REACH));
  const ahead = at(Math.min(last, index + LEAN_REACH));
  const turn = angleDelta(
    Math.atan2(back.vel.y, back.vel.x),
    Math.atan2(ahead.vel.y, ahead.vel.x)
  );
  const way =
    Math.hypot(pos.x - back.pos.x, pos.y - back.pos.y) +
    Math.hypot(ahead.pos.x - pos.x, ahead.pos.y - pos.y);
  const speed = Math.hypot(vel.x, vel.y);
  return {
    /** Height gained per px flown, over the same stretch. */
    climb: (ahead.pos.z - back.pos.z) / Math.max(way, 1),
    /** Signed curvature of the path on the screen, per px. */
    curvature: turn / Math.max(way, 1),
    pos,
    speed,
    vel,
    yaw: speed > 1e-3 ? Math.atan2(vel.y, vel.x) : REST_YAW_RAD,
  };
};

/** A turning plane leans into its turn, up to `limit` radians. */
export const getTurnRoll = (curvature: number, gain: number, limit: number) =>
  limit * Math.tanh((curvature * gain) / limit);
