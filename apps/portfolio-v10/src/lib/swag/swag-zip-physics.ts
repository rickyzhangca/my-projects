/**
 * One substep of the zip's segments (see swag-zip.ts): latched segments pop
 * when their strain beats their grip, open ones spring toward their target
 * and bend their neighbours, and a sliding fingertip presses them shut.
 */
import {
  BEAM,
  CRACK_GAP,
  type createZipArrays,
  DAMPING,
  NEIGHBOUR_LOAD,
  POP_KICK,
  PRESS_RATE,
  pullShape,
  REST_SPEED,
  SLIDE_WIDTH,
  STIFFNESS,
  ZIP_SEGMENTS,
  zipSegmentAt,
} from "./swag-zip-state";

type ZipArrays = ReturnType<typeof createZipArrays>;

/**
 * Pops the latched segments the pull overcomes and accelerates the open
 * ones toward their target. Returns whether any segment popped.
 */
export const loadSegments = (
  { grip, latched, profile, rest, velocity }: ZipArrays,
  load: number,
  dt: number
) => {
  let popped = false;
  for (let index = 0; index < ZIP_SEGMENTS; index += 1) {
    const t = zipSegmentAt(index);
    const gap = profile[index] ?? 0;
    if (latched[index]) {
      const neighbour = Math.max(
        latched[index - 1] === 0 ? (profile[index - 1] ?? 0) : 0,
        latched[index + 1] === 0 ? (profile[index + 1] ?? 0) : 0
      );
      const strain =
        load * pullShape(t) +
        NEIGHBOUR_LOAD * load * Math.min(1, neighbour / CRACK_GAP);
      if (load > 0 && strain > (grip[index] ?? 0)) {
        latched[index] = 0;
        velocity[index] = POP_KICK * load;
        popped = true;
      }
      continue;
    }
    const target = Math.max(rest[index] ?? 0, load * pullShape(t));
    const left = profile[index - 1] ?? 0;
    const right = profile[index + 1] ?? 0;
    const force =
      STIFFNESS * (target - gap) +
      BEAM * (left + right - 2 * gap) -
      DAMPING * (velocity[index] ?? 0);
    velocity[index] = (velocity[index] ?? 0) + force * dt;
  }
  return popped;
};

/**
 * Moves the open segments by their velocity. While `isSliding`, the
 * fingertip at `slider` presses the tracks together and latches what it has
 * passed. Returns whether any segment is still moving.
 */
export const settleSegments = (
  { latched, profile, velocity }: ZipArrays,
  dt: number,
  isSliding: boolean,
  slider: number
) => {
  let moving = false;
  for (let index = 0; index < ZIP_SEGMENTS; index += 1) {
    if (latched[index]) {
      continue;
    }
    let gap = (profile[index] ?? 0) + (velocity[index] ?? 0) * dt;
    const t = zipSegmentAt(index);
    if (gap <= 0) {
      gap = 0;
      velocity[index] = 0;
    }
    // Under the fingertip the press wins: the tracks meet and snap home.
    const press = isSliding
      ? Math.min(1, Math.max(0, (slider + SLIDE_WIDTH - t) / SLIDE_WIDTH))
      : 0;
    if (press > 0) {
      gap *= Math.exp(-dt * PRESS_RATE * press);
      velocity[index] = Math.min(velocity[index] ?? 0, 0);
    }
    if (isSliding && t < slider && gap < 0.02) {
      gap = 0;
      velocity[index] = 0;
      latched[index] = 1;
    }
    profile[index] = gap;
    if (Math.abs(velocity[index] ?? 0) > REST_SPEED) {
      moving = true;
    }
  }
  return moving;
};
