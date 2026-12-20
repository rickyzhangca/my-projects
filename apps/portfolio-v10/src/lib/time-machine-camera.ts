/**
 * The time machine's cameras, and mapping between its world and the screen
 * (see time-machine.ts for the geometry they look at).
 */
import {
  type Camera,
  getWindowRect,
  LABEL_SPACE_PX,
  type Point,
  type Size,
  type TimelineGeometry,
} from "./time-machine.ts";

/**
 * The camera with the screen filled by window `index`, inset by the padding
 * (the controls' room below it). Window 0 then rests as the whole canvas.
 */
export const getWindowCamera = (
  geometry: TimelineGeometry,
  index: number
): Camera => {
  const rect = getWindowRect(geometry, index);
  return {
    scale: 1,
    x: rect.x - geometry.padding + geometry.viewport.width / 2,
    y: rect.y - geometry.padding + geometry.viewport.height / 2,
  };
};

/**
 * The camera over the timeline, scrolled `scroll` world px into the past.
 * The row sits a little above the middle, leaving room for the labels.
 */
export const getTimelineCamera = (
  geometry: TimelineGeometry,
  scroll: number
): Camera => {
  const present = getWindowRect(geometry, 0);
  return {
    scale: geometry.timelineScale,
    x: present.x + present.width / 2 + scroll,
    y:
      present.y +
      present.height / 2 +
      LABEL_SPACE_PX / 2 / geometry.timelineScale,
  };
};

/** Where a world point lands on screen. */
export const toScreen = (
  viewport: Size,
  camera: Camera,
  point: Point
): Point => ({
  x: viewport.width / 2 + (point.x - camera.x) * camera.scale,
  y: viewport.height / 2 + (point.y - camera.y) * camera.scale,
});

/** The world point under a screen point. */
export const toWorld = (
  viewport: Size,
  camera: Camera,
  point: Point
): Point => ({
  x: camera.x + (point.x - viewport.width / 2) / camera.scale,
  y: camera.y + (point.y - viewport.height / 2) / camera.scale,
});

/** The window under a screen point, or null over empty space. */
export const getWindowAt = (
  geometry: TimelineGeometry,
  camera: Camera,
  point: Point,
  count: number
) => {
  const world = toWorld(geometry.viewport, camera, point);
  const index = Math.round(
    (world.x - geometry.padding - geometry.window.width / 2) / geometry.step
  );
  if (index < 0 || index >= count) {
    return null;
  }
  const rect = getWindowRect(geometry, index);
  const isInside =
    world.x >= rect.x &&
    world.x <= rect.x + rect.width &&
    world.y >= rect.y &&
    world.y <= rect.y + rect.height;
  return isInside ? index : null;
};

/** Whether window `index` lies wholly on screen, within half a px. */
export const isWindowInView = (
  geometry: TimelineGeometry,
  camera: Camera,
  index: number
) => {
  const rect = getWindowRect(geometry, index);
  const left = toScreen(geometry.viewport, camera, rect).x;
  const right = left + rect.width * camera.scale;
  return left >= -0.5 && right <= geometry.viewport.width + 0.5;
};
