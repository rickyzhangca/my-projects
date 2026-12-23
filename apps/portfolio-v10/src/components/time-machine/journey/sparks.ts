import { ease } from "@/lib/space";

import { MAX_BURST_CARDS, writeBurst } from "./burst";
import { FLAME_GAP, FLAMES, getBurn, writeBurn } from "./fire";
import { MAX_GLARES, writeGlares } from "./glares";
import type { Moment, Script } from "./script";
import type { Track } from "./track";

/** Half the rear track, metres. */
const TRACK_HALF = 0.76;
const FLOATS = 8;
/** What a card is; spark.glsl tells them apart by it. */
const KIND = {
  burst: 4,
  charge: 1,
  drop: 5,
  head: 2,
  jet: 7,
  smoke: 6,
  tail: 3,
} as const;
/** A wisp of smoke stands over every so many flames. */
const WISP_EVERY = 4;
/** What still glows as the fire ends fades over so long, ms. */
const FADE_MS = 1500;

export const SPARK_FLOATS = FLOATS;
export const MAX_SPARKS =
  Math.ceil(FLAMES / WISP_EVERY) * 2 + MAX_GLARES + MAX_BURST_CARDS;

/** An even scatter from 0 to 1. */
const scatter = (index: number) => (index * 0.618_034) % 1;

/**
 * Fills `out` with the frame's cards (see spark-vertex.glsl) and `burn` with
 * how the ground burns (fire.ts). Returns how many cards there are, and how
 * much of the fire's light is left before it all ends.
 */
export const writeSparks = (
  out: Float32Array,
  burnMap: Uint8Array,
  script: Script,
  track: Track,
  moment: Moment,
  ms: number,
  getRide: (at: number) => number
) => {
  const metre = track.carScale;
  let count = 0;
  const push = (...values: number[]) => {
    out.set(values, count * FLOATS);
    count += 1;
  };
  const left = 1 - ease(script.endsMs - FADE_MS, script.endsMs, ms);
  let heat = 0;
  // Furthest first: the fire hides what burns behind it.
  for (let i = FLAMES - 1; i >= 0; i -= 1) {
    const at = i * FLAME_GAP * metre;
    const age = ms - script.getPassMs(at);
    for (const side of [-1, 1]) {
      const burn = getBurn(i, side, age);
      writeBurn(burnMap, i, side, burn);
      if (burn.soot > 0) {
        heat = left;
      }
      const across = side * TRACK_HALF * metre;
      const seed = scatter(i * 2 + (side + 1) / 2);
      const smoke = burn.smoke * left;
      if (i % WISP_EVERY === 0 && smoke > 0.02) {
        const size = (0.8 + 0.7 * seed) * metre;
        push(at, across, getRide(at), size, KIND.smoke, smoke, seed, 0);
      }
    }
  }
  writeGlares(push, track, moment, KIND);
  writeBurst(push, ms - script.burstMs, metre, KIND);
  return { count, heat };
};
