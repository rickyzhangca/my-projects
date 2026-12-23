/** Small vectors for the time machine's camera and car. */
export type Vec3 = readonly [x: number, y: number, z: number];

export const add = (a: Vec3, b: Vec3): Vec3 => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];

export const subtract = (a: Vec3, b: Vec3): Vec3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];

export const scale = (a: Vec3, by: number): Vec3 => [
  a[0] * by,
  a[1] * by,
  a[2] * by,
];

export const dot = (a: Vec3, b: Vec3) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const normalize = (a: Vec3): Vec3 =>
  scale(a, 1 / (Math.hypot(...a) || 1));

export const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

export const mixVec = (a: Vec3, b: Vec3, share: number): Vec3 => [
  mix(a[0], b[0], share),
  mix(a[1], b[1], share),
  mix(a[2], b[2], share),
];

/** Quintic ease of `t` from `from` to `to`: no jolt at either end. */
export const ease = (from: number, to: number, t: number) => {
  const s = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return s * s * s * (s * (s * 6 - 15) + 10);
};
