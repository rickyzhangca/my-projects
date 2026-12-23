import { clamp } from "../math";
import {
  clampMossCamera,
  getBaseMossScale,
  getMinMossZoom,
  MOSS_MAX_ZOOM,
  safeDim,
} from "./moss-floor-camera";
import { MOSS_FLOOR } from "./moss-floor-manifest";
import type { MossCamera, MossFloor } from "./moss-floor-types";

/**
 * Focal-point zoom: keeps the world point currently under `(cursorX, cursorY)`
 * pinned under the cursor while transitioning to `nextZoom`, then clamps strictly
 * inside world bounds.
 */
export const zoomMossCameraAtPoint = (
  camera: MossCamera,
  nextZoom: number,
  cursorX: number,
  cursorY: number,
  viewportWidth: number,
  viewportHeight: number,
  floor: MossFloor = MOSS_FLOOR
): MossCamera => {
  const vw = safeDim(viewportWidth);
  const vh = safeDim(viewportHeight);
  const baseScale = getBaseMossScale(vw, vh, floor);
  const minZoom = getMinMossZoom(vw, vh, floor);
  const curZoom = clamp(
    Number.isFinite(camera.zoom) ? camera.zoom : 1,
    minZoom,
    MOSS_MAX_ZOOM
  );
  const targetZoom = clamp(
    Number.isFinite(nextZoom) ? nextZoom : curZoom,
    minZoom,
    MOSS_MAX_ZOOM
  );
  const oldScale = curZoom * baseScale;
  const newScale = targetZoom * baseScale;
  const worldX = camera.centerX + (cursorX - vw / 2) / oldScale;
  const worldY = camera.centerY + (cursorY - vh / 2) / oldScale;
  const nextCenterX = worldX - (cursorX - vw / 2) / newScale;
  const nextCenterY = worldY - (cursorY - vh / 2) / newScale;
  return clampMossCamera(
    { centerX: nextCenterX, centerY: nextCenterY, zoom: targetZoom },
    vw,
    vh,
    floor
  );
};
