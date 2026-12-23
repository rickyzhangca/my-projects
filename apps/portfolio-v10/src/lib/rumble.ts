/** The most the toy car shakes at full charge, px, and turns, degrees. */
const SHAKE = { turn: 0.16, x: 0.42, y: 0.62 };

const wave = (seconds: number, hertz: number, phase: number) =>
  Math.sin((seconds * hertz + phase) * Math.PI * 2);

/**
 * An engine turning over: a few steady beats that drift in and out of step,
 * not a new place every frame. By the clock alone, so that everything on the
 * car, and its 3D self after it, shakes as one.
 */
export const getRumble = (now: number, strength: number) => {
  const seconds = now / 1000;
  const swell = 0.75 + 0.25 * wave(seconds, 1.7, 0.2);
  const share = strength * swell;
  return {
    turn: SHAKE.turn * share * wave(seconds, 9.3, 0.4),
    x:
      SHAKE.x *
      share *
      (0.65 * wave(seconds, 13.7, 0) + 0.35 * wave(seconds, 7.9, 0.3)),
    y:
      SHAKE.y *
      share *
      (0.6 * wave(seconds, 17.3, 0.6) + 0.4 * wave(seconds, 11.1, 0.1)),
  };
};

/** How hard it shakes at a charge. */
export const getRumbleStrength = (level: number) => {
  const share = Math.min(1, Math.max(0, (level - 0.15) / 0.75));
  return share * share * (3 - 2 * share);
};
