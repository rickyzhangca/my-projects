import type { Moment } from "./script";
import type { Track } from "./track";

const GLARES = 7;
/**
 * Where the lamps are on the car (its mesh has them there), metres: ahead of
 * its middle, off it to either side, and up. Its headlamps are in pairs.
 */
export const LAMPS = {
  head: { across: [0.425, 0.59], ahead: 1.97, up: 0.52 },
  tail: { across: [0.443], ahead: -1.93, up: 0.708 },
} as const;
/** Which way a lamp throws its light, along the car. */
const AHEAD = 1;
const BACK = -1;
/** At speed the tail lamps draw lines: this many glares, so many ms
 * apart: any further and they come apart into beads. */
const STREAK = { count: 50, ms: 2 };
/** Faster than this, metres a ms, they show in full. */
const STREAK_SPEED = 0.016;

export const MAX_GLARES = GLARES + STREAK.count * 2;

type Push = (...values: number[]) => void;

/** The light ahead of the car, on the road, and its lamps, on the car. */
export const writeGlares = (
  push: Push,
  { carScale: metre, roomAhead }: Track,
  { carDepth, carShare, orb, orbAt, speed }: Moment,
  kinds: { charge: number; head: number; tail: number }
) => {
  const glare = carShare * carDepth;
  if (orb > 0) {
    const size = (0.7 + 2.6 * orb) * metre;
    push(orbAt, 0, 0.62 * metre, size, kinds.charge, orb, 0, 0);
  }
  if (glare <= 0) {
    return;
  }
  const { head, tail } = LAMPS;
  const streak = Math.min(1, speed / STREAK_SPEED) * glare;
  const streaks = streak > 0.05 ? STREAK.count : 0;
  for (const side of [-1, 1]) {
    for (const off of tail.across) {
      const y = side * off;
      const light = 0.85 * glare;
      push(tail.ahead, y, tail.up, 0.5 * metre, kinds.tail, light, BACK, 0);
      for (let i = 1; i <= streaks; i += 1) {
        const x = tail.ahead - i * STREAK.ms * speed;
        const share = 0.15 * streak * (1 - i / (STREAK.count + 1));
        push(x, y, tail.up, 0.36 * metre, kinds.tail, share, BACK, 0);
      }
    }
    if (!roomAhead) {
      for (const off of head.across) {
        const y = side * off;
        const light = 0.8 * glare;
        push(head.ahead, y, head.up, metre, kinds.head, light, AHEAD, 0);
      }
    }
  }
};
