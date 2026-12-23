import { clamp, smoothstep } from "../math";
import type { ScreenBox } from "../moss/moss-trip";
import { PLANE_WIDTH } from "../origami/origami-plane";
import type { Waypoint3D } from "./plane-flight-math";
import type { ScreenPoint, ViewportSize } from "./plane-flight-types";

/**
 * The plane's round over the clouds: two half circles joined by straights, as
 * a racetrack, with the iPad floating over its middle. In a wide window the
 * turns show to the left and right of the iPad, in a tall one above and below.
 */
export interface Circuit {
  /** The iPad's middle, which the round is centred on. */
  center: ScreenPoint;
  /** Half the straight between the turns. */
  half: number;
  isWide: boolean;
  /** Once round, in px. */
  lap: number;
  radius: number;
}

/** Waypoints round the circuit; enough to keep its turns round. */
export const CIRCUIT_POINTS = 24;

const isWide = ({ height, width }: ViewportSize) => width >= height * 1.05;

/** What the iPad covers at rest, for a window whose iPad is not known yet. */
const getDefaultIpad = ({ height, width }: ViewportSize): ScreenBox => ({
  bottom: height * 0.82,
  left: width * 0.2,
  right: width * 0.8,
  top: height * 0.1,
});

/** The plane's length over the clouds, in CSS px: far below, so small. */
export const getSkyLength = ({ height, width }: ViewportSize) =>
  clamp(Math.min(width, height) * 0.13, 84, 136);

export const getSkySize = (viewport: ViewportSize, scale: number) =>
  getSkyLength(viewport) / (PLANE_WIDTH * Math.max(scale, 0.01));

export const getCircuit = (
  ipad: ScreenBox | null,
  viewport: ViewportSize
): Circuit => {
  const box = ipad ?? getDefaultIpad(viewport);
  const center = {
    x: (box.left + box.right) / 2,
    y: (box.top + box.bottom) / 2,
  };
  const wide = isWide(viewport);
  // The turns reach the middle of the sky left free beside the iPad.
  const reach = wide
    ? (box.right + Math.max(viewport.width, box.right)) / 2 - center.x
    : center.y - (box.top + Math.min(0, box.top)) / 2;
  const across = wide ? box.bottom - box.top : box.right - box.left;
  const radius = Math.min(reach, across * 0.43);
  const half = reach - radius;
  return {
    center,
    half,
    isWide: wide,
    lap: 2 * Math.PI * radius + 4 * half,
    radius,
  };
};

/**
 * The point `at` of the way round, counter-clockwise on the screen as the
 * takeoff turns: 0 is where the plane joins, about to turn over the right end
 * in a wide window and over the top in a tall one.
 */
export const getCircuitPoint = (
  { center, half, isWide: wide, lap, radius }: Circuit,
  at: number
): Waypoint3D => {
  const turn = Math.PI * radius;
  const straight = 2 * half;
  let s = (((at % 1) + 1) % 1) * lap;
  let side = 1;
  if (s >= lap / 2) {
    s -= lap / 2;
    side = -1;
  }
  // Along the long axis, and across it to the left of the way out.
  let along = half;
  let across = 0;
  if (s < turn) {
    const angle = s / radius - Math.PI / 2;
    along = half + Math.cos(angle) * radius;
    across = Math.sin(angle) * radius;
  } else {
    along = half - Math.min(s - turn, straight);
    across = radius;
  }
  along *= side;
  across *= side;
  return wide
    ? { x: center.x + along, y: center.y - across, z: 0 }
    : { x: center.x - across, y: center.y - along, z: 0 };
};

/** Lengths a second in the open: slow enough to be scenery, not an event. */
const CRUISE_RATE = 0.3;
/** And how many more while the iPad hides the plane. */
const HIDDEN_RATE = 0.7;

/** Cruising speed at `point` in px per second. */
export const getCruiseSpeed = (
  { x, y }: ScreenPoint,
  ipad: ScreenBox | null,
  length: number
) => {
  if (!ipad) {
    return length * CRUISE_RATE;
  }
  const depth = Math.min(
    x - ipad.left,
    ipad.right - x,
    y - ipad.top,
    ipad.bottom - y
  );
  return (
    length *
    (CRUISE_RATE + HIDDEN_RATE * smoothstep(length * 0.5, length * 3, depth))
  );
};
