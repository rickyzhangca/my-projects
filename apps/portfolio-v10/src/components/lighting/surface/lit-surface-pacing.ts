import { withGpuFrame } from "../gpu/gpu-frame";
import {
  isLampCatchingUp,
  isLampSceneHidden,
  type LampPosition,
  wakeLamp,
} from "../lamp/desk-lamp";
import {
  getPixelBudget,
  growBudget,
  noteLateFrame,
} from "./lit-surface-budget";
import {
  INTERVAL_FALL,
  INTERVAL_RISE,
  LATE_FRAME,
  MAX_FRAME_GAP_MS,
  MIN_DISPLAY_INTERVAL_MS,
  MOTION_REST_MS,
  MOTION_SPEED,
  SATURATED_SHARE,
} from "./lit-surface-constants";
import type { PendingDraw } from "./lit-surface-types";
import { isDrawingWhole } from "./lit-surface-whole";

const pending = new Map<object, PendingDraw>();
const sideDraws = new Map<object, () => void>();
let flushQueued = false;
/** Whether the last frame left surfaces waiting for budget. */
let budgetSpent = false;
/**
 * Backing pixels the last frame redrew into canvases it already had. Draws
 * that allocate theirs are budgeted but teach nothing about the limit: the
 * entrance allocates every canvas on the desk in a few frames, which ran
 * late and left the ceiling at a quarter of what the GPU then redrew on time.
 */
let pixelsDrawn = 0;
let surfacesDrawn = 0;
let frameTime = 0;
/** The display's frame interval: adapts smoothly, ignoring sub-vsync jitter. */
let frameInterval = 0;
/** The lamp at the last frame, to measure its speed. */
let lastLamp: LampPosition | null = null;
/** Frame time until which the lamp counts as moving fast. */
let movingUntil = 0;

/** Starts counting a new frame's draws. */
const resetTally = () => {
  pixelsDrawn = 0;
  surfacesDrawn = 0;
  budgetSpent = false;
};

/**
 * Adjusts the draw budget and the lamp's motion once per frame, from the
 * lamp's frame timestamp and position.
 */
export const paceFrame = (time: number, lamp: LampPosition) => {
  if (time === frameTime) {
    return;
  }
  const interval = time - frameTime;
  frameTime = time;
  const previous = lastLamp;
  lastLamp = { x: lamp.x, y: lamp.y };
  if (
    interval <= 0 ||
    interval > MAX_FRAME_GAP_MS ||
    interval < MIN_DISPLAY_INTERVAL_MS
  ) {
    resetTally();
    return;
  }
  // Resolution drops only when a fast lamp leaves surfaces waiting for
  // budget, and then holds until the lamp slows. Dropped on speed alone,
  // every soft surface was redrawn sharp again 150ms after any quick move of
  // the pointer, a visible snap across the desk, on GPUs that had kept up at
  // full resolution all along.
  if (
    previous &&
    !isLampCatchingUp() &&
    (Math.hypot(lamp.x - previous.x, lamp.y - previous.y) / interval) * 1000 >
      MOTION_SPEED &&
    (budgetSpent || time < movingUntil)
  ) {
    movingUntil = time + MOTION_REST_MS;
  }
  if (frameInterval === 0) {
    frameInterval = interval;
  } else if (interval < frameInterval) {
    const clamped = Math.max(interval, frameInterval * 0.8);
    frameInterval += (clamped - frameInterval) * INTERVAL_FALL;
  } else {
    frameInterval += (interval - frameInterval) * INTERVAL_RISE;
  }
  const wasLate = interval > frameInterval * LATE_FRAME;
  if (wasLate) {
    if (
      surfacesDrawn > 1 &&
      pixelsDrawn >= getPixelBudget() * SATURATED_SHARE
    ) {
      noteLateFrame(time);
    }
  } else if (budgetSpent) {
    growBudget();
  }
  resetTally();
};

// Runs after every lamp listener of this frame has queued its redraw. The
// first surface always draws, so one larger than the budget is not stuck. A
// hidden scene has no frame to keep: there the budget only held the entrance.
export const flushDraws = () => {
  flushQueued = false;
  const queue = [...pending.entries()].sort(
    (a, b) => b[1].staleness - a[1].staleness || a[1].since - b[1].since
  );
  const extra = [...sideDraws.values()];
  sideDraws.clear();
  const unlimited = isDrawingWhole() || isLampSceneHidden();
  let spent = 0;
  let redrawn = 0;
  let drawn = 0;
  withGpuFrame(() => {
    for (const run of extra) {
      run();
    }
    for (const [owner, entry] of queue) {
      if (!unlimited && drawn > 0 && spent + entry.pixels > getPixelBudget()) {
        budgetSpent = true;
        wakeLamp();
        return;
      }
      pending.delete(owner);
      entry.draw();
      spent += entry.pixels;
      if (!entry.allocates) {
        redrawn += entry.pixels;
      }
      drawn += 1;
    }
  });
  pixelsDrawn += redrawn;
  surfacesDrawn += drawn;
};

const queueFlush = () => {
  if (!flushQueued) {
    flushQueued = true;
    queueMicrotask(flushDraws);
  }
};

/**
 * Joins this frame's shared `withGpuFrame` command encoder (used by
 * DeskShadowPlane so the whole desk submits once per frame).
 */
export const enqueueGpuDraw = (owner: object, draw: () => void) => {
  sideDraws.set(owner, draw);
  queueFlush();
};

export const cancelGpuDraw = (owner: object) => {
  sideDraws.delete(owner);
};

export const requestDraw = (
  owner: object,
  draw: () => void,
  staleness: number,
  pixels: number,
  allocates: boolean
) => {
  pending.set(owner, {
    allocates,
    draw,
    pixels,
    since: pending.get(owner)?.since ?? performance.now(),
    staleness,
  });
  queueFlush();
};

/** Drops the owner's waiting draw, if any. */
export const cancelPendingDraw = (owner: object) => {
  pending.delete(owner);
};

/** Whether the lamp, as of the last paced frame, is moving fast. */
export const isLampMovingFast = () => frameTime < movingUntil;

/** Whether the lamp counts as moving fast at the given frame time. */
export const isLampMovingFastAt = (time: number) => time < movingUntil;
