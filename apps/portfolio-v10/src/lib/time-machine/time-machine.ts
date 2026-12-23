/**
 * Geometry for the time machine, modelled as one camera over a row of
 * windows. Every version is a window of the same size (the screen inset by
 * the same padding at the sides and top, and by more below, where an open
 * window's controls sit), laid out left to right from the present
 * into the past in world px. The camera says which world point sits in the
 * middle of the screen and how far it has zoomed out:
 *
 * - closed: scale 1 on the present, whose window then fills the screen;
 * - timeline: zoomed out on a window in the row, scrolled by sliding the
 *   camera between the present on the left and earlier versions to its right;
 * - an earlier version open: scale 1 on its window, inset by the padding.
 *
 * Moving between these is moving the camera, so neighbours slide in and out
 * along the row instead of fading over each other.
 */

export interface Size {
  height: number;
  width: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

/** The world point shown in the middle of the screen, and the zoom. */
export interface Camera extends Point {
  scale: number;
}

/** Visual corner radius of every window, at any zoom. */
export const WINDOW_RADIUS_PX = 40;
/**
 * Room under each timeline window for its label and the step buttons beside
 * it (a gap and a 56px button), in screen px.
 */
export const LABEL_SPACE_PX = 76;
/** Added below an open window for its controls, in screen px. */
export const CONTROLS_SPACE_PX = 88;
/** Timeline windows stay within these shares of the screen. */
const MAX_TIMELINE_WIDTH_SHARE = 0.56;
const MAX_TIMELINE_HEIGHT_SHARE = 0.58;

export interface TimelineGeometry {
  /** World px between an open window and the screen's bottom edge. */
  bottomPadding: number;
  /** Scroll that centers the last window; scroll runs from 0 to this. */
  maxScroll: number;
  /** World px between an open window and the screen's other edges. */
  padding: number;
  /** How far neighbours are pushed apart while one window is close. */
  push: number;
  /** World px from one window to the next. */
  step: number;
  /** Camera zoom of the timeline. */
  timelineScale: number;
  viewport: Size;
  /** Every window's size, in world px. */
  window: Size;
}

/** The gap at an open window's sides and top. */
export const getWindowPadding = ({ height, width }: Size) =>
  Math.round(Math.min(40, Math.max(20, Math.min(width, height) * 0.045)));

export const getTimelineGeometry = (
  viewport: Size,
  count: number
): TimelineGeometry => {
  const padding = getWindowPadding(viewport);
  const bottomPadding = padding + CONTROLS_SPACE_PX;
  const window = {
    height: Math.max(1, viewport.height - padding - bottomPadding),
    width: Math.max(1, viewport.width - padding * 2),
  };
  const timelineScale = Math.min(
    (viewport.width * MAX_TIMELINE_WIDTH_SHARE) / window.width,
    (viewport.height * MAX_TIMELINE_HEIGHT_SHARE) / window.height
  );
  // The gap reads the same on screen at any size; in world px it is wider
  // than the padding, so an open window's neighbours sit off screen.
  const gap = Math.max(40, viewport.width * 0.035) / timelineScale;
  const step = window.width + gap;
  return {
    bottomPadding,
    maxScroll: Math.max(0, count - 1) * step,
    padding,
    push: window.width * 0.22,
    step,
    timelineScale,
    viewport,
    window,
  };
};

/** Window `index`'s rectangle in world px; the present is 0. */
export const getWindowRect = (
  geometry: TimelineGeometry,
  index: number
): Rect => ({
  ...geometry.window,
  x: geometry.padding + index * geometry.step,
  y: geometry.padding,
});

export const clampScroll = (scroll: number, max: number) =>
  Math.min(max, Math.max(0, scroll));

export { formatVersionDate, getSquirclePath } from "./time-machine-format.ts";
