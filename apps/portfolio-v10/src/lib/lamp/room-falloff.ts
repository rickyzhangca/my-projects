import { getRoomGradientTones } from "./room-gradient";

/** How finely the falloff is sampled from under the lamp to the pool's edge. */
export const FALLOFF_STEPS = 32;

type Tone = readonly [number, number, number, number];

/**
 * The slope at each stop that keeps the curve through them from overshooting
 * (Fritsch and Carlson), level under the lamp and at the pool's edge.
 */
const getSlopes = (at: readonly number[], values: readonly number[]) =>
  values.map((value, index) => {
    if (index === 0 || index === values.length - 1) {
      return 0;
    }
    const before = at[index] - at[index - 1];
    const after = at[index + 1] - at[index];
    const left = (value - values[index - 1]) / before;
    const right = (values[index + 1] - value) / after;
    if (left * right <= 0) {
      return 0;
    }
    const heavy = 2 * after + before;
    const light = after + 2 * before;
    return (heavy + light) / (heavy / left + light / right);
  });

const sampleCurve = (
  at: readonly number[],
  values: readonly number[],
  slopes: readonly number[],
  x: number
) => {
  const found = at.findIndex((stop) => stop >= x);
  const end = Math.max(1, found === -1 ? at.length - 1 : found);
  const start = end - 1;
  const width = at[end] - at[start];
  const t = (x - at[start]) / width;
  const rest = 1 - t;
  return (
    values[start] * (1 + 2 * t) * rest * rest +
    slopes[start] * width * t * rest * rest +
    values[end] * t * t * (3 - 2 * t) -
    slopes[end] * width * t * t * rest
  );
};

/**
 * The room's tone from under the lamp to its pool's edge, premultiplied, 0 to
 * 1. One smooth curve through the designed stops: with straight lines between
 * them each stop showed as a faint ring on the desk.
 */
export const getRoomFalloff = (
  config: Parameters<typeof getRoomGradientTones>[0]
): Tone[] => {
  const tones = getRoomGradientTones(config);
  const at = tones.map(({ offset }) => offset);
  const channels = [0, 1, 2, 3].map((channel) => {
    const values = tones.map(({ overlay: { alpha, rgb } }) =>
      channel === 3 ? alpha : (rgb[channel] / 255) * alpha
    );
    return { slopes: getSlopes(at, values), values };
  });
  return Array.from({ length: FALLOFF_STEPS + 1 }, (_, step) => {
    const [red, green, blue, alpha] = channels.map(({ slopes, values }) =>
      sampleCurve(at, values, slopes, step / FALLOFF_STEPS)
    );
    return [red, green, blue, alpha];
  });
};
