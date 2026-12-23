import type { Mote } from "./charge-motes";

/** How far into its flight a mote lands in the light. */
const LANDS_AT = 0.78;

/** How much the light ahead swells as the conduits' motes land in it. */
export const stepSurge = (
  motes: Mote[],
  surge: number,
  now: number,
  dt: number
) => {
  let next = surge;
  for (const mote of motes) {
    if (!mote.absorbed && (now - mote.born) / mote.life >= LANDS_AT) {
      mote.absorbed = true;
      next = Math.min(1.1, next + 0.3);
    }
  }
  return next * Math.exp(-dt * 10);
};
