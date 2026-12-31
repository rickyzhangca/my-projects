/**
 * Rotations of the floating iPad, as unit quaternions. The axes are the
 * screen's: x right, y down, z towards the viewer.
 */
export interface Rotation {
  w: number;
  x: number;
  y: number;
  z: number;
}

type Vector = readonly [x: number, y: number, z: number];

/** Where the turned iPad's own x, y and z point. */
type Axes = readonly [x: Vector, y: Vector, z: Vector];

export const LEVEL: Rotation = { w: 1, x: 0, y: 0, z: 0 };

/** `b`, then `a`. */
export const multiply = (a: Rotation, b: Rotation): Rotation => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});

/** A turn about the vector `(x, y, z)` by its length in radians. */
export const fromVector = (x: number, y: number, z: number): Rotation => {
  const angle = Math.hypot(x, y, z);
  if (angle < 1e-9) {
    return LEVEL;
  }
  const s = Math.sin(angle / 2) / angle;
  return { w: Math.cos(angle / 2), x: x * s, y: y * s, z: z * s };
};

export const toAxes = ({ w, x, y, z }: Rotation): Axes => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
  [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
  [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
];
