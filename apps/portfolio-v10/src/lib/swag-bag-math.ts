export const degrees = (value: number) => (value * Math.PI) / 180;

/** A small deterministic PRNG, so the pile packs the same way every visit. */
export const createRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return (state - 1) / 2_147_483_646;
  };
};
