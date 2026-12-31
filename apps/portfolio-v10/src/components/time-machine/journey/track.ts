import { add, dot, scale, subtract, type Vec3 } from "@/lib/space";
import type { Rect, TimelineGeometry } from "@/lib/time-machine/time-machine";
import {
  getFocalLength,
  type Lens,
} from "@/lib/time-machine/time-machine-projection";

import type { Pose } from "../time-machine-types";

/**
 * The road the car drives, in its own coordinates: `s` along it, `l` to the
 * car's left and `h` up, world px. The time slice stands across it at s = 0
 * and joins two worlds that are otherwise strangers: the desk, seen from
 * above, where up is towards the viewer; and the dark room, where up is up.
 * Car and camera only ever move along the road, so both go through the slice
 * without a cut.
 */
export type Side = "desk" | "room";

/** How the road lies in a world: where s = 0 is, and its axes there. */
interface Placement {
  h: Vec3;
  l: Vec3;
  origin: Vec3;
  s: Vec3;
}

export interface Track {
  /** The car's size: px of desk per metre of car. */
  carScale: number;
  desk: Placement;
  /** Where the car stands on the desk, along the road. */
  parkedAt: number;
  room: Placement;
  /** Whether the room lies past the slice: leaving, not coming home. */
  roomAhead: boolean;
}

/** The car's photo: its box's width and how it was shot (see charge-*). */
export const PHOTO = {
  pxPerMetre: 57.3,
  tilt: (26 * Math.PI) / 180,
  width: 248,
};
/**
 * From the parked car's middle to the slice it leaves by, photo px: room to
 * watch it get up to speed, which is what opens the slice. Over 700 it was
 * gone before anyone had taken in that it was off.
 */
export const LEAVE_PX = 1150;
/** From the slice it comes home by to its spot, photo px. */
export const ARRIVE_PX = 600;
/** How far out in front of the windows the road runs. */
const LANE = 430;
const FLOOR_GAP = 104;
/**
 * How far along the room's road the slice stands from where the camera rests,
 * as a share of its focal length: it comes in to the right of there, and goes
 * home to the left.
 */
const REST_FROM_SLICE = 0.76;

const getFloorY = ({ padding, window }: TimelineGeometry) =>
  padding + window.height + FLOOR_GAP;

const getApproach = ({ viewport }: TimelineGeometry) =>
  getFocalLength(viewport) * REST_FROM_SLICE;

/**
 * The road in the room runs to the left of the picture, as it does on the
 * desk, so the camera never has to turn round between the two.
 */
const getRoomLine = (geometry: TimelineGeometry, x: number): Placement => ({
  h: [0, -1, 0],
  l: [0, 0, 1],
  origin: [x, getFloorY(geometry), LANE],
  s: [-1, 0, 0],
});

/**
 * `spot` is the photo's box on the desk; `middle` how far the photo's middle
 * is from the line the car stands on, in metres (it is seen from an angle).
 */
const getDeskLine = (spot: Rect, middle: number) => {
  const carScale = (PHOTO.pxPerMetre * spot.width) / PHOTO.width;
  return {
    carScale,
    x: spot.x + spot.width / 2,
    y: spot.y + spot.height / 2 - middle * carScale,
  };
};

export const getOpeningTrack = (
  spot: Rect,
  middle: number,
  geometry: TimelineGeometry,
  rest: Pose
): Track => {
  const { carScale, x, y } = getDeskLine(spot, middle);
  const parkedAt = (-LEAVE_PX * spot.width) / PHOTO.width;
  return {
    carScale,
    desk: {
      h: [0, 0, 1],
      l: [0, 1, 0],
      origin: [x + parkedAt, y, 0],
      s: [-1, 0, 0],
    },
    parkedAt,
    room: getRoomLine(geometry, rest.x + getApproach(geometry)),
    roomAhead: true,
  };
};

export const getClosingTrack = (
  spot: Rect,
  middle: number,
  geometry: TimelineGeometry,
  from: Pose
): Track => {
  const { carScale, x, y } = getDeskLine(spot, middle);
  const parkedAt = (ARRIVE_PX * spot.width) / PHOTO.width;
  return {
    carScale,
    desk: {
      h: [0, 0, 1],
      l: [0, 1, 0],
      origin: [x + parkedAt, y, 0],
      s: [-1, 0, 0],
    },
    parkedAt,
    room: getRoomLine(geometry, from.x - getApproach(geometry)),
    roomAhead: false,
  };
};

const directionToWorld = ({ h, l, s }: Placement, v: Vec3): Vec3 =>
  add(add(scale(s, v[0]), scale(l, v[1])), scale(h, v[2]));

const directionToRoad = ({ h, l, s }: Placement, v: Vec3): Vec3 => [
  dot(v, s),
  dot(v, l),
  dot(v, h),
];

const toRoadPoint = (placement: Placement, point: Vec3) =>
  directionToRoad(placement, subtract(point, placement.origin));

export const lensToWorld = (placement: Placement, lens: Lens): Lens => ({
  ...lens,
  down: directionToWorld(placement, lens.down),
  eye: add(directionToWorld(placement, lens.eye), placement.origin),
  forward: directionToWorld(placement, lens.forward),
  right: directionToWorld(placement, lens.right),
});

export const lensToRoad = (placement: Placement, lens: Lens): Lens => ({
  ...lens,
  down: directionToRoad(placement, lens.down),
  eye: toRoadPoint(placement, lens.eye),
  forward: directionToRoad(placement, lens.forward),
  right: directionToRoad(placement, lens.right),
});
