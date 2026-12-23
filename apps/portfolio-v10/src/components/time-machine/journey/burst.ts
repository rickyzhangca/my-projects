import { mix } from "@/lib/math";
import { ease } from "@/lib/space";

import { JETS, writeJets } from "./jets";

/**
 * The burst the car is gone in, after the film: at one flash a cloud of white
 * vapour stands where the car was, jets of it shooting out. The flash in it
 * dies first; the cloud swells on after the car, comes apart (burst.glsl) and
 * is a mist low over the ground. It is simulated and rendered once
 * (tools/render-burst.py), solid to its last cell: the shader wears it thin.
 */
export const BURST_CELLS = 25;
/** The cell the cloud stands at its fullest in. */
const FULL_CELL = 14;
/** The last it gets to: later ones run into the side of their cells. */
const LAST_CELL = 19;
/** It is there within this long, ms, and starts to come apart. */
const OPEN_MS = 95;
const HOLD_MS = 170;
export const GONE_MS = 1900;
/** What glows in it is out long before it is gone. */
const GLOW = { fadeMs: 260, holdMs: 120, share: 0.66 };
/** How far it follows the car, swells and rises meanwhile. */
const DRIFT = { along: 0.9, size: 0.3, up: 0.35 };
/** The mist it leaves, ms. */
const MIST = { fromMs: 420, lastsMs: 2700 };

/** Where it goes off: round the car's middle as its nose is through, metres. */
const MIDDLE = { at: -1.25, up: 0 };
/** Its card's side, metres: a little over what it was simulated at. */
const SIZE = 9.8;

const DROPS = 44;
const DROP_MS = [380, 900] as const;
/** Drawn as this many dots along the way each went in so many ms. */
const DOTS = { count: 3, ms: 8 };
const GRAVITY = 9.8;

/** The mist, the cloud, its flash, the jets and the drops. */
export const MAX_BURST_CARDS = 5 + JETS + DROPS * DOTS.count;

/** How much of the cloud has come apart, 0 to 1. */
export const getWear = (ms: number) => ease(HOLD_MS, GONE_MS, ms) ** 0.8;

/** How far it has spread: fast at first, then the air has stopped it. */
const getSpread = (ms: number) =>
  1 - Math.exp(-Math.max(0, ms - OPEN_MS) / 620);

/** Which cell of the sheet the cloud is in. */
export const getBurstCell = (ms: number) => {
  const open = 1 - (1 - Math.min(1, Math.max(0, ms / OPEN_MS))) ** 2;
  return mix(FULL_CELL * open, LAST_CELL, getSpread(ms));
};

/** How brightly it glows, and lights what is round it, 0 to 1. */
export const getBurstLight = (ms: number) => {
  if (!(ms > 0)) {
    return 0;
  }
  const flash = Math.exp(-ms / 70);
  const glow =
    GLOW.share * Math.exp(-Math.max(0, ms - GLOW.holdMs) / GLOW.fadeMs);
  return ease(0, 24, ms) * Math.max(flash, glow);
};

const scatter = (index: number, step: number) => (index * step) % 1;

type Push = (...values: number[]) => void;

interface BurstKinds {
  burst: number;
  drop: number;
  head: number;
  jet: number;
}

const writeDrops = (push: Push, ms: number, metre: number, kind: number) => {
  for (let i = 0; i < DROPS; i += 1) {
    const lifeMs = mix(...DROP_MS, scatter(i, 0.754_877));
    const around = scatter(i, 0.618_034) * 2 * Math.PI;
    const out = 4 + 8 * scatter(i, 0.569_84);
    const up = 1.5 + 5.5 * scatter(i, 0.381_966);
    for (let dot = 0; dot < DOTS.count; dot += 1) {
      const age = ms - dot * DOTS.ms;
      const seconds = age / 1000;
      const height = 0.9 + up * seconds - (GRAVITY / 2) * seconds * seconds;
      if (age > 0 && age < lifeMs && height > 0) {
        // The air holds back so small a thing.
        const gone = (out * (1 - Math.exp(-2.4 * seconds))) / 2.4;
        push(
          (MIDDLE.at + Math.cos(around) * gone) * metre,
          Math.sin(around) * gone * metre,
          height * metre,
          (0.03 + 0.04 * scatter(i, 0.286)) * metre,
          kind,
          (1 - age / lifeMs) * (1 - (0.5 * dot) / DOTS.count),
          0,
          0
        );
      }
    }
  }
};

/** Low over the ground, spreading and thinning out where the cloud was. */
const writeMist = (push: Push, ms: number, metre: number, kind: number) => {
  const age = (ms - MIST.fromMs) / MIST.lastsMs;
  if (age <= 0 || age >= 1) {
    return;
  }
  const weight = 0.34 * ease(0, 0.12, age) * (1 - ease(0.25, 1, age));
  const cell = mix(14, BURST_CELLS - 1.001, age ** 0.7);
  for (const [at, across, size] of [
    [-3.1, -0.5, 7],
    [-0.4, 0.5, 8.2],
  ]) {
    const spread = size * (1 + 0.28 * age) * metre;
    const flip = across < 0 ? -1 : 1;
    push(at * metre, across * metre, 0, spread * flip, kind, cell, weight, 0);
  }
};

/** Fills in the cards of a burst `ms` old; `kinds` as in sparks.ts. */
export const writeBurst = (
  push: Push,
  ms: number,
  metre: number,
  kinds: BurstKinds
) => {
  if (!(ms >= 0)) {
    return;
  }
  writeMist(push, ms, metre, kinds.burst);
  if (ms < GONE_MS) {
    const spread = getSpread(ms);
    writeJets(push, ms, metre, MIDDLE.at, kinds.jet, -1);
    push(
      (MIDDLE.at + DRIFT.along * spread) * metre,
      0,
      DRIFT.up * spread * metre,
      SIZE * (1 + DRIFT.size * spread) * metre,
      kinds.burst,
      getBurstCell(ms),
      1 - getWear(ms),
      1
    );
    writeJets(push, ms, metre, MIDDLE.at, kinds.jet, 1);
    const flash = ease(0, 18, ms) * Math.exp(-ms / 55);
    if (flash > 0.02) {
      push(0, 0, metre, 5.5 * metre, kinds.head, flash * 1.5, 0, 0);
    }
  }
  writeDrops(push, ms, metre, kinds.drop);
};
