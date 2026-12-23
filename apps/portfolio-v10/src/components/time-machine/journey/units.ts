/** Where each texture is kept, for as long as the layer lives. */
export const UNITS = {
  burn: 5,
  burst: 4,
  facing: 8,
  fire: 1,
  floor: 6,
  glow: 10,
  pages: 0,
  paint: 9,
  picture: 2,
  wheel: 7,
  witness: 3,
} as const;

/** The same, by the uniforms that read them. */
export const SAMPLERS = {
  uBurn: UNITS.burn,
  uBurstSheet: UNITS.burst,
  uFacing: UNITS.facing,
  uFloor: UNITS.floor,
  uGlow: UNITS.glow,
  uPages: UNITS.pages,
  uPaint: UNITS.paint,
  uPicture: UNITS.picture,
  uSheet: UNITS.fire,
  uWheel: UNITS.wheel,
  uWitness: UNITS.witness,
} as const;
