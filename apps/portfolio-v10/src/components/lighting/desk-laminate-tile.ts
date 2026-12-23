/**
 * The desk's laminate, one texel per desk px, worked out here rather than
 * loaded: it is only noise, which no image format makes small (it was 300 KB).
 *
 * A matte white laminate takes its surface from the steel plate it is pressed
 * against while the resin cures. Its three scales, each with an RMS of its
 * own (in slope, which is what light responds to):
 *
 * - a board is never quite flat: a slow swell a few hundred px across
 * - the press plate's fine grain, about two px across
 * - stipple finer than a desk px. It cannot be drawn as relief, so, as in a
 *   microfacet model, where it is stronger the desk is rougher.
 */
const TILE = 512;
/** Encoding range of the slopes; desk-shadow-shader.wgsl has it too. */
export const LAMINATE_MAX_SLOPE = 0.012;

const SWELL = { cells: 4, octaves: 3, slope: 0.0004 };
const PLATE = { cells: 256, octaves: 1, slope: 0.0016 };
const ROUGHNESS = { base: 0.62, spread: 0.01 };

export interface LaminateLevel {
  data: Uint8ClampedArray<ArrayBuffer>;
  size: number;
}

export const encodeSlope = (slope: number) =>
  Math.round(128 + (slope / LAMINATE_MAX_SLOPE) * 127);

/** The same numbers on every visit (mulberry32), from 0 to 1. */
const createRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = Math.trunc(state + 0x6d_2b_79_f5);
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** Adds gradient noise that repeats, `cells` across the tile. */
const addNoise = (
  heights: Float32Array,
  cells: number,
  weight: number,
  random: () => number
) => {
  const gradients = new Float32Array(cells * cells * 2);
  for (let i = 0; i < gradients.length; i += 2) {
    const turn = random() * 2 * Math.PI;
    gradients[i] = Math.cos(turn) * weight;
    gradients[i + 1] = Math.sin(turn) * weight;
  }
  for (let y = 0; y < TILE; y += 1) {
    const v = ((y + 0.5) / TILE) * cells;
    const row = Math.floor(v);
    const dy = v - row;
    const top = row * cells;
    const bottom = ((row + 1) % cells) * cells;
    const fadeY = dy * dy * dy * (dy * (dy * 6 - 15) + 10);
    for (let x = 0; x < TILE; x += 1) {
      const u = ((x + 0.5) / TILE) * cells;
      const left = Math.floor(u);
      const right = (left + 1) % cells;
      const dx = u - left;
      const fadeX = dx * dx * dx * (dx * (dx * 6 - 15) + 10);
      const a = (top + left) * 2;
      const b = (top + right) * 2;
      const c = (bottom + left) * 2;
      const d = (bottom + right) * 2;
      const above =
        (gradients[a] * dx + gradients[a + 1] * dy) * (1 - fadeX) +
        (gradients[b] * (dx - 1) + gradients[b + 1] * dy) * fadeX;
      const below =
        (gradients[c] * dx + gradients[c + 1] * (dy - 1)) * (1 - fadeX) +
        (gradients[d] * (dx - 1) + gradients[d + 1] * (dy - 1)) * fadeX;
      heights[y * TILE + x] += above * (1 - fadeY) + below * fadeY;
    }
  }
};

/** One scale's slopes across and down, at its RMS; the tile wraps. */
const createRelief = (
  { cells, octaves, slope }: typeof SWELL,
  random: () => number
) => {
  const heights = new Float32Array(TILE * TILE);
  for (let octave = 0; octave < octaves; octave += 1) {
    addNoise(heights, cells * 2 ** octave, 0.5 ** octave, random);
  }
  const slopes = new Float32Array(TILE * TILE * 2);
  let squares = 0;
  for (let y = 0; y < TILE; y += 1) {
    const above = ((y + TILE - 1) % TILE) * TILE;
    const below = ((y + 1) % TILE) * TILE;
    for (let x = 0; x < TILE; x += 1) {
      const row = y * TILE;
      const across =
        heights[row + ((x + 1) % TILE)] -
        heights[row + ((x + TILE - 1) % TILE)];
      const down = heights[below + x] - heights[above + x];
      slopes[(row + x) * 2] = across;
      slopes[(row + x) * 2 + 1] = down;
      squares += across * across + down * down;
    }
  }
  return { scale: slope / Math.sqrt(squares / (TILE * TILE)), slopes };
};

/** Red and green: slope across and down. Blue: roughness. */
export const createLaminateTile = (): LaminateLevel => {
  const random = createRandom(20_261_213);
  const swell = createRelief(SWELL, random);
  const plate = createRelief(PLATE, random);
  const data = new Uint8ClampedArray(TILE * TILE * 4);
  for (let i = 0; i < TILE * TILE; i += 1) {
    for (let axis = 0; axis < 2; axis += 1) {
      const at = i * 2 + axis;
      data[i * 4 + axis] = encodeSlope(
        swell.slopes[at] * swell.scale + plate.slopes[at] * plate.scale
      );
    }
    // Three evens make a bell, 0.5 from its middle to one deviation.
    const stipple = (random() + random() + random() - 1.5) * 2;
    data[i * 4 + 2] = Math.round(
      (ROUGHNESS.base + stipple * ROUGHNESS.spread) * 255
    );
    data[i * 4 + 3] = 255;
  }
  return { data, size: TILE };
};
