import { MOSS_FLOOR } from "./moss-floor-manifest";
import { type Rotation, toAxes } from "./moss-rotation";
import { MOSS_SCREEN_HEIGHT, MOSS_SCREEN_WIDTH } from "./moss-screen-layout";

/** The turned iPad's cover glass as the shader's camera sees it. */

/** The shader's eye distance (world px): `EYE_DISTANCE` in ipad-pro.wgsl. */
export const MOSS_IPAD_EYE = 2200;

/** Seen at `(ax + by, cx + dy) / (1 + gx + hy)` from the glass's `(x, y)`. */
const getPlane = (rotation: Rotation) => {
  const [x, y, z] = toAxes(rotation);
  return {
    a: x[0],
    b: y[0],
    c: x[1],
    d: y[1],
    facing: z[2] > 0,
    g: -x[2] / MOSS_IPAD_EYE,
    h: -y[2] / MOSS_IPAD_EYE,
  };
};

export const isMossScreenFacing = (rotation: Rotation) =>
  getPlane(rotation).facing;

/** The world point that, on the level iPad, is what `point` now shows. */
export const unturnMossPoint = (
  point: { x: number; y: number },
  rotation: Rotation
) => {
  const { x: centerX, y: centerY } = MOSS_FLOOR.ipad;
  const { a, b, c, d, g, h } = getPlane(rotation);
  const px = point.x - centerX;
  const py = point.y - centerY;
  // px (1 + gx + hy) = ax + by and py (1 + gx + hy) = cx + dy, for x and y.
  const m00 = a - px * g;
  const m01 = b - px * h;
  const m10 = c - py * g;
  const m11 = d - py * h;
  const det = m00 * m11 - m01 * m10;
  return {
    x: centerX + (px * m11 - m01 * py) / det,
    y: centerY + (m00 * py - m10 * px) / det,
  };
};

/** Turns the DOM layer over the screen (`getMossScreenPlacement`) with it. */
export const getMossTurnMatrix = (
  place: { scale: number; x: number; y: number },
  rotation: Rotation
) => {
  const { a, b, c, d, g, h } = getPlane(rotation);
  const halfW = MOSS_SCREEN_WIDTH / 2;
  const halfH = MOSS_SCREEN_HEIGHT / 2;
  const cx = place.x + place.scale * halfW;
  const cy = place.y + place.scale * halfH;
  const m11 = place.scale * a + cx * g;
  const m12 = place.scale * c + cy * g;
  const m21 = place.scale * b + cx * h;
  const m22 = place.scale * d + cy * h;
  const cells = [
    [m11, m12, 0, g],
    [m21, m22, 0, h],
    [0, 0, 1, 0],
    [
      cx - m11 * halfW - m21 * halfH,
      cy - m12 * halfW - m22 * halfH,
      0,
      1 - g * halfW - h * halfH,
    ],
  ];
  return `matrix3d(${cells
    .flat()
    .map((cell) => cell.toFixed(8))
    .join(", ")})`;
};
