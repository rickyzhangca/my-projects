import {
  BUDGET_GROWTH,
  BUDGET_GROWTH_NEAR_CEILING,
  CEILING_DISPROVED,
  INITIAL_PIXEL_BUDGET,
  LATE_AGAIN_MS,
  MAX_PIXEL_BUDGET,
  MIN_PIXEL_BUDGET,
  NEAR_CEILING,
} from "./lit-surface-constants";

/** Backing pixels the surfaces may redraw in one frame. */
let pixelBudget = INITIAL_PIXEL_BUDGET;
/** The budget the last late frame ran at. */
let ceiling = MAX_PIXEL_BUDGET;
/** When a frame that was drawing near its budget last ran late. */
let lateAt = Number.NEGATIVE_INFINITY;

export const getPixelBudget = () => pixelBudget;

/**
 * A frame drawing near its budget ran late. One late frame is not a limit:
 * the first frame of a quick move ran late at 2.2 million pixels on a GPU
 * that then drew as many for seconds on time. A second within
 * `LATE_AGAIN_MS` is, and halves the budget.
 */
export const noteLateFrame = (time: number) => {
  if (time - lateAt < LATE_AGAIN_MS) {
    ceiling = pixelBudget;
    pixelBudget = Math.max(MIN_PIXEL_BUDGET, pixelBudget / 2);
    lateAt = Number.NEGATIVE_INFINITY;
  } else {
    lateAt = time;
  }
};

/**
 * An on-time frame left surfaces waiting: the budget grows, slowly near the
 * last ceiling, which is forgotten once the budget is well past it.
 */
export const growBudget = () => {
  const growth =
    pixelBudget < ceiling * NEAR_CEILING
      ? BUDGET_GROWTH
      : BUDGET_GROWTH_NEAR_CEILING;
  pixelBudget = Math.min(MAX_PIXEL_BUDGET, pixelBudget * (1 + growth));
  if (pixelBudget > ceiling * CEILING_DISPROVED) {
    ceiling = MAX_PIXEL_BUDGET;
  }
};
