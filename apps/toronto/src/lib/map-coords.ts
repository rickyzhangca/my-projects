import * as maplibregl from "maplibre-gl";

import type { TileIndex } from "./tile-index";

export type Viewer = maplibregl.Map;

export const DPR = Math.min(devicePixelRatio, 2);
/** CSS px a 512 px tile covers: on a high-density screen half, so its px are the screen's (MapLibre asks for one
 * level finer). */
export const TILE_CSS = DPR >= 1.5 ? 256 : 512;
/** The painted map's layer: other layers go under it (`beforeId`) or over it. */
export const PAINTED = "painted";

/** Worlds across Mercator's square, and where the world starts in it. */
const WORLDS = 4;
const ORIGIN = 1 / WORLDS;
const WORLD_ZOOM = Math.log2(WORLDS);

/** Map px <-> MapLibre's coordinates. */
export const lngLat = (
  world: number,
  x: number,
  y: number
): maplibregl.LngLat => {
  const f = (p: number) => ORIGIN + p / (world * WORLDS);
  return new maplibregl.MercatorCoordinate(f(x), f(y)).toLngLat();
};

export const mapPx = (
  world: number,
  ll: maplibregl.LngLatLike
): [number, number] => {
  const m = maplibregl.MercatorCoordinate.fromLngLat(ll);
  return [(m.x - ORIGIN) * world * WORLDS, (m.y - ORIGIN) * world * WORLDS];
};

/** The MapLibre tile z of an index level. */
export const tileZoom = (index: TileIndex, level: number) =>
  level - Math.log2(index.meta.tile) + WORLD_ZOOM;

/** The index's tile (level, x, y) of a MapLibre tile. */
export const indexTile = (
  index: TileIndex,
  z: number,
  x: number,
  y: number
) => {
  const shift = 2 ** z * ORIGIN;
  return {
    level: z + Math.log2(index.meta.tile) - WORLD_ZOOM,
    x: x - shift,
    y: y - shift,
  };
};

/** CSS px across the world at a MapLibre zoom (Mercator's square is 512 at zoom 0), and back. */
export const worldCss = (zoom: number) => (512 * 2 ** zoom) / WORLDS;
export const zoomFor = (css: number) => Math.log2((css * WORLDS) / 512);
// Links keep a zoom of 1 with the whole world across the window.
export const fromViewZoom = (z: number, width: number) => zoomFor(z * width);
export const toViewZoom = (zoom: number, width: number) =>
  worldCss(zoom) / width;

/** What's on screen: map px at the top left, CSS px per map px, the map's CSS size, device px per CSS px. */
export interface ScreenView {
  x0: number;
  y0: number;
  k: number;
  w: number;
  h: number;
  dpr: number;
}

export const screenView = (viewer: Viewer, world: number): ScreenView => {
  const canvas = viewer.getCanvas();
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const [x0, y0] = mapPx(world, viewer.unproject([0, 0]));
  return {
    x0,
    y0,
    k: worldCss(viewer.getZoom()) / world,
    w,
    h,
    dpr: viewer.getPixelRatio(),
  };
};
