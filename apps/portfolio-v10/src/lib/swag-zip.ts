import { loadSegments, settleSegments } from "./swag-zip-physics";
/**
 * The swag bag's press-to-close zip, as a row of interlock segments along
 * the track between the side seals.
 *
 * Pulling the panels apart loads each segment; it holds until the load
 * beats its own (slightly uneven) grip, then pops open with a kick. An open
 * neighbour puts the whole pull on the next one, as the tip of a crack
 * does, so even a gentle pull unzips the full width: outward from the
 * fingers in a quick run of pops, never all at once, out to the welds. A
 * harder pull only parts it wider. The parted track bends like a strip, so
 * neighbours pull on each other.
 * Let go and the film eases back to a slight gape of its own, until a
 * fingertip presses the zip shut, sliding from one end to the other; each
 * segment snaps closed as it passes.
 *
 * `profile` is how far each segment's front track has dropped, as a share
 * of the slit's depth. Pure and DOM-free.
 */
import {
  createZipArrays,
  measureOpen,
  PULL_RATE,
  pullShape,
  SLIDE_SPEED_OPEN,
  SLIDE_SPEED_PEEK,
  SLIDE_WIDTH,
  SUBSTEP,
  ZIP_PEEK_PULL,
  ZIP_SEGMENTS,
  zipSegmentAt,
} from "./swag-zip-state";
import type { Zip } from "./swag-zip-state";

export {
  sampleZipProfile,
  ZIP_OPEN_PULL,
  ZIP_PEEK_PULL,
  ZIP_SEGMENTS,
  zipSegmentAt,
} from "./swag-zip-state";
export type { Zip } from "./swag-zip-state";

export const createZip = (open = 0): Zip => {
  const arrays = createZipArrays();
  const { grip, latched, profile, rest, velocity } = arrays;
  let pull = 0;
  /** The pull the fingers have taken up so far. */
  let load = 0;
  let isSliding = false;
  let slider = -1;
  let slideSpeed = SLIDE_SPEED_OPEN;
  let slideProgress = 0;
  let peakPull = 0;
  let active = false;
  let open_ = 0;

  const measure = () => {
    open_ = measureOpen(profile);
  };

  const jump = (next: number) => {
    pull = next;
    load = next;
    peakPull = next;
    slider = -1;
    isSliding = false;
    slideProgress = 0;
    for (let index = 0; index < ZIP_SEGMENTS; index += 1) {
      const target = next * pullShape(zipSegmentAt(index));
      const pops = next >= ZIP_PEEK_PULL || target > (grip[index] ?? 0);
      latched[index] = pops ? 0 : 1;
      profile[index] = pops ? Math.max(target, rest[index] ?? 0) : 0;
      velocity[index] = 0;
    }
    measure();
    active = false;
  };

  const substep = (dt: number) => {
    if (isSliding) {
      const travel = 1 + 2 * SLIDE_WIDTH;
      slideProgress = Math.min(1, slideProgress + (slideSpeed * dt) / travel);
      const eased = slideProgress * slideProgress * (3 - 2 * slideProgress);
      slider = -SLIDE_WIDTH + travel * eased;
    }
    load =
      pull < load
        ? pull
        : load + (pull - load) * (1 - Math.exp(-dt * PULL_RATE));
    const popped = loadSegments(arrays, load, dt);
    const settling = settleSegments(arrays, dt, isSliding, slider);
    const moving =
      isSliding || Math.abs(pull - load) > 0.002 || popped || settling;
    if (isSliding && slideProgress === 1) {
      isSliding = false;
      slider = -1;
      for (let index = 0; index < ZIP_SEGMENTS; index += 1) {
        latched[index] = 1;
        profile[index] = 0;
        velocity[index] = 0;
      }
    }
    active = moving;
  };

  jump(open);

  return {
    get open() {
      return open_;
    },
    profile,
    get slider() {
      return isSliding ? Math.max(0, slider) : -1;
    },
    isActive: () => active,
    jump,
    setPull: (next) => {
      if (next === pull) {
        return;
      }
      if (next < pull && next === 0) {
        // Let go: a fingertip presses it shut, end to end.
        slideSpeed =
          peakPull > ZIP_PEEK_PULL ? SLIDE_SPEED_OPEN : SLIDE_SPEED_PEEK;
        slider = -SLIDE_WIDTH;
        slideProgress = 0;
        isSliding = true;
        peakPull = 0;
      } else if (next > 0) {
        slider = -1;
        isSliding = false;
        peakPull = Math.max(peakPull, next);
      }
      pull = next;
      active = true;
    },
    step: (dt) => {
      if (!active) {
        return;
      }
      let remaining = Math.min(dt, 1 / 20);
      while (remaining > 1e-6) {
        const h = Math.min(SUBSTEP, remaining);
        substep(h);
        remaining -= h;
      }
      measure();
    },
  };
};
