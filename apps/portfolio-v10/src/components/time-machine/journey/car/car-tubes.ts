import { mix } from "@/lib/math";
import { add, dot, normalize, scale, subtract, type Vec3 } from "@/lib/space";
import type { Lens } from "@/lib/time-machine/time-machine-projection";
import { PICTURE } from "@/lib/time-machine/timecar-picture";
import { TUBE_POINTS, TUBES } from "@/lib/time-machine/timecar-tubes";

import type { Moment } from "../script";
import { PHOTO } from "../track";

/** As road.glsl's project(). */
const NEAR = 12;
const FAR = 24_000;
/** Their light reaches this far, photo px; off the nose, ahead, further. */
const REACH = 70;
const NOSE_REACH = 130;
/** They lie on the steel: this much nearer the eye, it does not cut them. */
const PROUD_METRES = 0.12;

const [COS, SIN] = [Math.cos(PHOTO.tilt), Math.sin(PHOTO.tilt)];

/** Where a point of the photo is on the car itself, metres. */
const toCarPoint = (
  { near, x, y }: { near: number; x: number; y: number },
  middle: number
): Vec3 => {
  const across = (y - PICTURE.height / 2) / PHOTO.pxPerMetre + middle;
  return [
    (PICTURE.width / 2 - x) / PHOTO.pxPerMetre,
    across * COS + near * SIN,
    near * COS - across * SIN,
  ];
};

interface TubeFrame {
  /** Each tube's box on screen: from and to, CSS px. */
  boxes: Float32Array;
  /** Which way the car's front and its left are on screen. */
  ways: Float32Array;
  points: Float32Array;
  /** Per point: its place on screen, CSS px a photo px there, its depth. */
  screens: Float32Array;
}

/** Per point: where it is in the photo, its tube and that one's group. */
export const TUBE_PHOTO = new Float32Array(
  TUBE_POINTS.flatMap(({ group, tube, x, y }) => [x, y, tube, group])
);
export const TUBE_COUNT = TUBES.length;

interface TubeCamera {
  getRide: (at: number) => number;
  lens: Lens;
  /** Px of road per metre of car. */
  metre: number;
  middle: number;
  moment: Pick<Moment, "carAt" | "carDepth">;
  shake: Vec3;
  viewport: { height: number; width: number };
}

/** Puts the tubes where the car is now, as car-vertex.glsl puts its steel. */
export const projectTubes = ({
  getRide,
  lens,
  metre,
  middle,
  moment: { carAt, carDepth },
  shake,
  viewport,
}: TubeCamera): TubeFrame => {
  const count = TUBE_POINTS.length;
  const boxes = new Float32Array(TUBES.length * 4);
  const points = new Float32Array(count * 3);
  const screens = new Float32Array(count * 4);
  const toScreen = (point: Vec3) => {
    const from = subtract(point, lens.eye);
    const away = Math.max(NEAR, dot(from, lens.forward));
    return {
      away,
      x: viewport.width / 2 + (dot(from, lens.right) * lens.focal) / away,
      y: viewport.height / 2 + (dot(from, lens.down) * lens.focal) / away,
    };
  };
  const toRoad = (point: Vec3): Vec3 => {
    const [x, y, z] = toBody(point, carDepth);
    const ride = getRide(carAt + x * metre) * carDepth;
    return add([carAt + x * metre, y * metre, z * metre + ride], shake);
  };
  for (const [index, point] of TUBE_POINTS.entries()) {
    const at = toRoad(toCarPoint(point, middle));
    const { away, x, y } = toScreen(at);
    const size = ((lens.focal / away) * metre) / PHOTO.pxPerMetre;
    const proud = Math.max(NEAR, away - PROUD_METRES * metre);
    const depth =
      (proud * (FAR + NEAR) - 2 * FAR * NEAR) / (FAR - NEAR) / proud;
    points.set(at, index * 3);
    screens.set([x, y, size, depth * 0.5 + 0.5], index * 4);
    const reach = (point.group === 0 ? NOSE_REACH : REACH) * size;
    const box = boxes.subarray(point.tube * 4, point.tube * 4 + 4);
    const isFirst = TUBE_POINTS[index - 1]?.tube !== point.tube;
    box.set([
      Math.min(isFirst ? x - reach : box[0], x - reach),
      Math.min(isFirst ? y - reach : box[1], y - reach),
      Math.max(isFirst ? x + reach : box[2], x + reach),
      Math.max(isFirst ? y + reach : box[3], y + reach),
    ]);
  }
  const nose = toScreen(toRoad([2, 0, 0.4]));
  const getWay = (point: Vec3) => {
    const to = toScreen(toRoad(point));
    return normalize([to.x - nose.x, to.y - nose.y, 0]).slice(0, 2);
  };
  const ways = new Float32Array([
    ...getWay([2.4, 0, 0.4]),
    ...getWay([2, 0.4, 0.4]),
  ]);
  return { boxes, points, screens, ways };
};

/** Flat on the desk, as the photo has it, or standing (car-vertex.glsl). */
const toBody = ([x, y, z]: Vec3, depth: number): Vec3 => [
  x,
  mix(y * COS - z * SIN, y, depth),
  mix(z * 0.03, z, depth),
];

/** A move on the photo, px, as one of the car on the road. */
export const toRoadShake = (
  { x, y }: { x: number; y: number },
  depth: number,
  metre: number
): Vec3 => scale([-x, y, -y * 0.5 * depth], metre / PHOTO.pxPerMetre);
