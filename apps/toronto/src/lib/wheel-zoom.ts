import type { Viewer } from "./map-coords";

// Zooming with a mouse wheel or a trackpad. MapLibre's own handling zooms by each event's delta through a curve, and
// changes its rate with what it guesses the device is: on macOS one slow notch of a mouse wheel (a delta of 4) zooms
// 0.03 levels, while a fast spin, whose deltas the system's acceleration makes ten or twenty times bigger, zooms a lot,
// so a small scroll does next to nothing and a slightly bigger one jumps. Here a mouse wheel zooms a fixed step a
// notch (a little more for a fast spin), with a short animation; a trackpad (pinch, or two-finger scroll) zooms at
// once by its delta, so the map follows the fingers.

// Chrome turns a pinch's scale into wheel deltas of -100 ln(scale): this undoes it exactly.
const PINCH_RATE = 1 / 100;
// Two-finger scrolling: slower than a pinch (its deltas are bigger, and momentum carries on after the fingers lift).
const SCROLL_RATE = 1 / 250;
// One mouse wheel notch (about 100 px of delta, or one unit on macOS) zooms by this; one event at most MAX_STEPS.
const WHEEL_STEP = Math.log2(1.25);
const MAX_STEPS = 3;
const WHEEL_MS = 200;
// Events closer than this belong to the same gesture: it keeps the kind its first event had.
const GESTURE_GAP_MS = 300;
// Pixels per line and per page, for wheels that report deltas in lines (Firefox) or pages.
const LINE_PX = 40;
const PAGE_PX = 800;
// Chrome and Safari on macOS report a mouse wheel's deltas as multiples of this.
const MAC_WHEEL_UNIT = 4.000244140625;

type Kind = "wheel" | "trackpad";

/** Classifies the first event of a gesture. Trackpads send small, uneven pixel deltas; wheels lines or round steps. */
const kindOf = (e: WheelEvent, dy: number): Kind => {
  if (e.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) {
    return "wheel";
  }
  if (e.ctrlKey) {
    return "trackpad";
  }
  if (dy % MAC_WHEEL_UNIT === 0) {
    return "wheel";
  }
  // (Windows: a notch is 100 or 120 px, in whole pixels, straight up or down.)
  if (Number.isInteger(dy) && Math.abs(dy) >= 50 && e.deltaX === 0) {
    return "wheel";
  }
  return "trackpad";
};

/** Pixels per unit of a wheel event's deltas. */
const unitOf = (e: WheelEvent) => {
  if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return LINE_PX;
  }
  if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return PAGE_PX;
  }
  return 1;
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Replaces the map's scroll-to-zoom; returns a function that puts it back. */
export const wheelZoom = (viewer: Viewer): (() => void) => {
  const el = viewer.getCanvasContainer();
  let kind: Kind = "trackpad";
  let last = -Infinity;
  // Where a wheel's animation is headed: notches during it add to that, not to where it has got to.
  let target: number | null = null;
  // A Safari pinch (gesture events, below) is under way: ignore wheel events meanwhile, in case both come.
  let gesturing = false;

  const zoomBy = (
    dz: number,
    clientX: number,
    clientY: number,
    animate: boolean
  ) => {
    const r = el.getBoundingClientRect();
    const around = viewer.unproject([clientX - r.left, clientY - r.top]);
    const from =
      animate && target !== null && viewer.isZooming()
        ? target
        : viewer.getZoom();
    const zoom = Math.min(
      viewer.getMaxZoom(),
      Math.max(viewer.getMinZoom(), from + dz)
    );
    target = animate ? zoom : null;
    viewer.easeTo({
      zoom,
      around,
      duration: animate ? WHEEL_MS : 0,
      easing: easeOut,
    });
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (gesturing) {
      return;
    }
    const dy = e.deltaY * unitOf(e);
    if (!dy) {
      return;
    }
    const now = performance.now();
    if (now - last > GESTURE_GAP_MS) {
      kind = kindOf(e, dy);
    }
    last = now;
    if (kind === "wheel") {
      const steps = Math.min(MAX_STEPS, Math.max(1, Math.abs(dy) / 100));
      zoomBy(-Math.sign(dy) * steps * WHEEL_STEP, e.clientX, e.clientY, true);
    } else {
      const rate = e.ctrlKey ? PINCH_RATE : SCROLL_RATE;
      // (A huge delta, e.g. from a fast fling, zooms no more than a few wheel notches.)
      const limit = MAX_STEPS * WHEEL_STEP;
      const dz = (-dy * rate) / Math.LN2;
      zoomBy(
        Math.max(-limit, Math.min(limit, dz)),
        e.clientX,
        e.clientY,
        false
      );
    }
  };

  // Desktop Safari reports a trackpad pinch as gesture events, with the scale since the pinch began. (Not on touch
  // screens: there MapLibre's own touch handling pinches.)
  let scale = 1;
  type GestureEvent = UIEvent & {
    scale: number;
    clientX: number;
    clientY: number;
  };
  const onGestureStart = (e: Event) => {
    e.preventDefault();
    gesturing = true;
    scale = 1;
  };
  const onGestureChange = (e: Event) => {
    e.preventDefault();
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Safari's gesture events aren't in the DOM types
    const g = e as GestureEvent;
    if (!g.scale) {
      return;
    }
    zoomBy(Math.log2(g.scale / scale), g.clientX, g.clientY, false);
    ({ scale } = g);
  };
  const onGestureEnd = (e: Event) => {
    e.preventDefault();
    gesturing = false;
  };

  const touch = "ontouchstart" in window;
  viewer.scrollZoom.disable();
  el.addEventListener("wheel", onWheel, { passive: false });
  if (!touch) {
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    el.addEventListener("gestureend", onGestureEnd);
  }
  return () => {
    el.removeEventListener("wheel", onWheel);
    el.removeEventListener("gesturestart", onGestureStart);
    el.removeEventListener("gesturechange", onGestureChange);
    el.removeEventListener("gestureend", onGestureEnd);
    viewer.scrollZoom.enable();
  };
};
