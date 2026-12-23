/**
 * The desk as the prerendered page shows it, before any script has run: the
 * lamp's pool of light (`src/router/first-desk.tsx`). Written out rather than
 * worked out from the lamp's settings, which every route's first load would
 * then carry; `first-desk.test.ts` holds it to them.
 */

/** Every this many steps of the room's falloff (`room-falloff.ts`). */
export const FIRST_POOL_STRIDE = 4;

/** The lamp's pool as the room draws it, from under the lamp outwards. */
export const FIRST_POOL_STOPS = [
  "rgb(128 32 0 / 0.010)",
  "rgb(107 33 0 / 0.012)",
  "rgb(73 31 0 / 0.016)",
  "rgb(46 24 1 / 0.022)",
  "rgb(17 10 12 / 0.037)",
  "rgb(3 2 17 / 0.061)",
  "rgb(0 0 16 / 0.085)",
  "rgb(0 0 12 / 0.114)",
  "rgb(0 0 10 / 0.132)",
] as const;
