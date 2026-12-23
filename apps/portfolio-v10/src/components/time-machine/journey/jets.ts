import { mix } from "@/lib/math";
import { ease } from "@/lib/space";

/**
 * The jets the burst's cloud shoots out: thrown to their full length in a few
 * frames, held up by the air, and thinned out to nothing where they hang.
 */
export const JETS = 150;
/** Metres from the middle of the burst. */
const REACH = [2.3, 5.8] as const;
const ROOT = 0.9;
const WIDTH = [0.08, 0.3] as const;
/** How fast they are thrown, ms, and between when they thin out. */
const THROW_MS = 34;
const THIN_FROM_MS = [80, 200] as const;
const THIN_BY_MS = [320, 720] as const;
const MIDDLE_UP = 0.85;

const scatter = (index: number, step: number, offset = 0) =>
  (index * step + offset) % 1;

/** One jet's way out, metres along the road, across it and up. */
const getWay = (index: number) => {
  const around = scatter(index, 0.618_034) * 2 * Math.PI;
  // Most of them low and out to the sides, a few straight up.
  const up = mix(-0.06, 1.45, scatter(index, 0.754_877, 0.31) ** 1.25);
  const flat = Math.cos(up);
  return [
    Math.cos(around) * flat * 1.12,
    Math.sin(around) * flat,
    Math.sin(up),
  ] as const;
};

/** From where to where a jet reaches, metres, and how much of it is left. */
export const getJet = (index: number, ms: number) => {
  const long = scatter(index, 0.569_84, 0.17);
  // Few are long: they are what the eye takes the size of it from.
  const reach = mix(...REACH, long ** 2.2);
  const thin = ease(
    mix(...THIN_FROM_MS, scatter(index, 0.381_966)),
    mix(...THIN_BY_MS, scatter(index, 0.286)),
    ms
  );
  const thrown = 1 - Math.exp(-ms / (THROW_MS * (0.7 + long)));
  const tip = reach * thrown;
  // Its foot lets go of the cloud a little as it slows down.
  const foot = Math.min(tip, ROOT + 0.45 * reach * ease(40, 420, ms));
  return { foot, left: 1 - thin, tip };
};

/** Those on the camera's side of the cloud (1), or on the other (-1). */
export const writeJets = (
  push: (...values: number[]) => void,
  ms: number,
  metre: number,
  middle: number,
  kind: number,
  side: -1 | 1
) => {
  for (let i = 0; i < JETS; i += 1) {
    const way = getWay(i);
    const { foot, left, tip } = getJet(i, ms);
    const long = tip - foot;
    if (way[1] > 0 !== side > 0 || long < 0.05 || left < 0.02) {
      continue;
    }
    const sag = 0.5 * 9.8 * (ms / 1000) ** 2 * 0.5;
    const width = mix(...WIDTH, scatter(i, 0.445));
    push(
      (middle + way[0] * foot) * metre,
      way[1] * foot * metre,
      Math.max(0.03, MIDDLE_UP + way[2] * foot) * metre,
      width * metre * (0.6 + 0.4 * Math.min(1, long)) * (1.7 - 0.7 * left),
      kind + 0.9 * ease(0.05, 0.6, long) * left,
      way[0] * long * metre,
      way[1] * long * metre,
      (way[2] * long - sag) * metre
    );
  }
};
