/**
 * The time machine's camera in depth. The windows stand in one plane
 * (z = 0, towards the viewer is positive) of a dark room; the camera looks at
 * the world point `x`, `y` from `focal / scale` away, turned by `yaw` about
 * the vertical and raised by `pitch`. Facing the plane squarely, this is
 * exactly the flat camera of time-machine-camera.ts, so everything that hit
 * tests or measures at rest can keep using that one.
 */
import { dot, scale, subtract, type Vec3 } from "../space.ts";
import type { Camera, Point, Size } from "./time-machine.ts";

/** Radians. Positive yaw sends the past into the distance. */
export interface TurnedCamera extends Camera {
  pitch: number;
  yaw: number;
}

/** The lens, as a share of the screen's height: about a 35mm. */
const FOCAL_SHARE = 1.5;
/** Below this the camera counts as facing the windows squarely. */
const SQUARE_EPSILON = 1e-5;

export const getFocalLength = (viewport: Size) => viewport.height * FOCAL_SHARE;

export const isTurned = ({ pitch, yaw }: Pick<TurnedCamera, "pitch" | "yaw">) =>
  Math.abs(yaw) + Math.abs(pitch) > SQUARE_EPSILON;

/**
 * A camera anywhere in the world: where it is, the directions its picture's
 * right, down and depth run in, its focal length in px, and `reach`, the
 * distance it is focused at, where a world px is `focal / reach` screen px.
 */
export interface Lens {
  down: Vec3;
  eye: Vec3;
  focal: number;
  forward: Vec3;
  reach: number;
  right: Vec3;
}

export const getLens = (viewport: Size, camera: TurnedCamera): Lens => {
  const { pitch, scale: zoom, yaw } = camera;
  const sinYaw = Math.sin(yaw);
  const cosYaw = Math.cos(yaw);
  const sinPitch = Math.sin(pitch);
  const cosPitch = Math.cos(pitch);
  const focal = getFocalLength(viewport);
  const reach = focal / zoom;
  const forward: Vec3 = [sinYaw * cosPitch, sinPitch, -cosYaw * cosPitch];
  return {
    down: [-sinYaw * sinPitch, cosPitch, cosYaw * sinPitch],
    eye: subtract([camera.x, camera.y, 0], scale(forward, reach)),
    focal,
    forward,
    reach,
    right: [cosYaw, 0, sinYaw],
  };
};

/**
 * The CSS transform (origin 0 0) that stands an element, laid out in world
 * px, in the plane z = 0 with its top left corner at `origin`: the plane's
 * homography, scaled by the reach so that a square camera's is affine. What
 * lies behind the camera keeps its negative `w`, which browsers clip.
 */
export const getPlaneTransform = (
  viewport: Size,
  lens: Lens,
  origin: Point
) => {
  const { down, eye, focal, forward, reach, right } = lens;
  const zoom = focal / reach;
  const toColumn = (v: Vec3) => {
    const w = dot(v, forward) / reach;
    return [
      dot(v, right) * zoom + (viewport.width / 2) * w,
      dot(v, down) * zoom + (viewport.height / 2) * w,
      0,
      w,
    ];
  };
  const columns = [
    toColumn([1, 0, 0]),
    toColumn([0, 1, 0]),
    [0, 0, 1, 0],
    toColumn(subtract([origin.x, origin.y, 0], eye)),
  ];
  const values = columns.flat().map((value) => value.toFixed(9));
  return `matrix3d(${values.join(",")})`;
};

/** A point of the plane's distance from the camera over the target's. */
export const getDepth = ({ eye, forward, reach }: Lens, point: Point) =>
  dot(subtract([point.x, point.y, 0], eye), forward) / reach;
