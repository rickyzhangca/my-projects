/** Holds a value between two others, by default 0 and 1. */
export const clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value));

export const clamp01 = (value: number): number =>
  Math.min(1, Math.max(0, value));

/** The value `share` of the way from one to another. */
export const mix = (from: number, to: number, share: number): number =>
  from + (to - from) * share;

/** Eases 0..1 in and out, holding still past either end. */
export const smoothstep01 = (value: number): number => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

/** GLSL's `smoothstep`: 0 up to `edge0`, 1 from `edge1`, eased between. */
export const smoothstep = (
  edge0: number,
  edge1: number,
  value: number
): number => smoothstep01((value - edge0) / (edge1 - edge0));

export const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
