/** What a value is when, in order: ms and value. */
export type Keys = readonly (readonly [ms: number, value: number])[];

/** The slope through a key between two stretches: flat where they turn. */
const getSlope = (before: number, after: number) =>
  before * after <= 0 ? 0 : (2 * before * after) / (before + after);

/**
 * The value at `ms`, at rest at both ends and moving on through the keys in
 * between without a stop, a jolt or an overshoot (a monotone cubic).
 */
export const follow = (keys: Keys, ms: number) => {
  const last = keys.length - 1;
  let i = 0;
  while (i < last - 1 && ms > (keys[i + 1]?.[0] ?? 0)) {
    i += 1;
  }
  const from = keys.at(i) ?? [0, 0];
  const to = keys.at(i + 1) ?? from;
  const span = to[0] - from[0] || 1;
  const pitch = (at: number) => {
    const [a, b] = [keys[at], keys[at + 1]];
    return a && b ? (b[1] - a[1]) / (b[0] - a[0] || 1) : 0;
  };
  const rise = pitch(i);
  const start = i > 0 ? getSlope(pitch(i - 1), rise) : 0;
  const end = i < last - 1 ? getSlope(rise, pitch(i + 1)) : 0;
  const t = Math.min(1, Math.max(0, (ms - from[0]) / span));
  const u = 1 - t;
  return (
    from[1] * u * u * (1 + 2 * t) +
    to[1] * t * t * (3 - 2 * t) +
    span * t * u * (start * u - end * t)
  );
};
