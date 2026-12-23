import { mix } from "@/lib/math";
import { ease } from "@/lib/space";

/** Along each tyre's track, a stretch that burns as one is this long, metres. */
export const FLAME_GAP = 0.36;
export const FLAMES = 230;
/** What a spot has to burn lasts from this long to that, ms. */
const FUEL_MS = [800, 2700] as const;
/** The burst at the slice splashes more of it there, over so many metres. */
const SPLASH = { metres: 2.4, ms: 500 };
/** Alight at once, and once the fuel is out, dying down over about this. */
const CATCH_MS = 70;
const DIE_MS = [320, 680] as const;
/**
 * The last of the fuel, too thin to make soot, burns on low and blue for this
 * long, and is out this fast (flames.glsl).
 */
const CLEAN = { flame: 0.28, fuelMs: [900, 2000], outMs: 220 } as const;
/** What is left glows on, cooling this fast. */
const COOL_MS = 1500;

const hash = (at: number) => {
  const scrambled = Math.sin(at * 127.1 + 311.7) * 43_758.5453;
  return scrambled - Math.floor(scrambled);
};

/** Smooth noise along a line, 0 to 1. */
const drift = (at: number) => {
  const from = Math.floor(at);
  return mix(hash(from), hash(from + 1), ease(0, 1, at - from));
};

interface Burn {
  /** How hot what is left on the ground glows, 0 to 1. */
  ember: number;
  /** How well fed the flames are, 0 to 1: under about 0.3 they burn blue. */
  flame: number;
  /** How thickly it smokes, 0 to 1. */
  smoke: number;
  /** How black the ground is, 0 to 1. */
  soot: number;
}

const NOTHING: Burn = { ember: 0, flame: 0, smoke: 0, soot: 0 };

/**
 * How flame `index` along a track burns, `age` ms after the fire reached it.
 * It is fuel burning, not a line drawn and rubbed out again: every spot has
 * its own share, so the trail does not go out from one end to the other but
 * thins into patches. Running dry, a flame sinks, leaps up again and gutters;
 * what is left burns clean and blue, close to the ground, and is out. The
 * ground glows on where it stood, and smokes.
 */
export const getBurn = (index: number, side: number, age: number): Burn => {
  if (!(age >= 0)) {
    return NOTHING;
  }
  const seed = index * 2 + (side > 0 ? 1 : 0);
  const own = hash(seed);
  // Pools a few flames long: both tracks have theirs in other places.
  const pool = ease(0.15, 0.85, drift(index * 0.21 + side * 37));
  const splash = Math.exp((-index * FLAME_GAP) / SPLASH.metres);
  const fuelMs = mix(...FUEL_MS, 0.72 * pool + 0.28 * own) + SPLASH.ms * splash;
  const over = age - fuelMs;
  const dry = Math.max(0, over);
  const low = ease(-900, 450, over);
  const gust = drift(age / 90 + seed * 5.3);
  const caught = 1 - Math.exp(-age / CATCH_MS);
  const left = Math.exp(-dry / mix(...DIE_MS, own));
  const cleanMs = mix(...CLEAN.fuelMs, 0.5 * own + 0.5 * pool);
  const clean =
    CLEAN.flame *
    (0.6 + 0.6 * gust) *
    Math.exp(-Math.max(0, dry - cleanMs) / CLEAN.outMs);
  return {
    ember: (1 - Math.exp(-age / 320)) * Math.exp(-dry / COOL_MS),
    flame: caught * Math.max(left * mix(1, 0.3 + 0.85 * gust, low), clean),
    // It is the soot that smokes: once it burns blue there is no more.
    smoke: ease(-500, 350, over) * Math.exp(-dry / 700) * (0.35 + 0.65 * pool),
    soot: 1 - Math.exp(-age / 500),
  };
};

/** The two tracks' burns as a texture's bytes, one row a side. */
export const createBurnMap = () => new Uint8Array(FLAMES * 2 * 4);

export const writeBurn = (
  map: Uint8Array,
  index: number,
  side: number,
  { ember, flame, smoke, soot }: Burn
) => {
  map.set(
    [flame, ember, smoke, soot].map((value) =>
      Math.round(255 * Math.min(1, value))
    ),
    (index + (side > 0 ? FLAMES : 0)) * 4
  );
};
