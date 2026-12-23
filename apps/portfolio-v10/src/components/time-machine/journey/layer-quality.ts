/** Longer than this between frames and one was missed, even at 60 a second. */
const LATE_MS = 25;
/** Fewer frames than this say nothing. */
const LEAST_FRAMES = 60;
/** With more of a journey late than this, the next is drawn coarser. */
const LATE_SHARE = 0.2;
const STEP = 0.8;
const LEAST = 0.64;

let quality = 1;
let frames = 0;
let late = 0;

/** What the layer's density is multiplied by, for this machine to keep up. */
export const getLayerQuality = () => quality;

/** Takes note of a journey's frame, `delta` ms after the one before it. */
export const watchLayerFrame = (delta: number) => {
  frames += 1;
  if (delta > LATE_MS) {
    late += 1;
  }
};

/**
 * Decides on the next journey by the one just over. Only between them: a new
 * size holds a frame up, and would show.
 */
export const settleLayerQuality = () => {
  if (frames >= LEAST_FRAMES && late / frames > LATE_SHARE) {
    quality = Math.max(LEAST, quality * STEP);
  }
  frames = 0;
  late = 0;
};
