import * as maplibregl from "maplibre-gl";

import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre's worker is a file of its own: the bundler has to be told where it ends up.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

import {
  DPR,
  fromViewZoom,
  lngLat,
  PAINTED,
  TILE_CSS,
  tileZoom,
  zoomFor,
} from "./map-coords";
import type { Viewer } from "./map-coords";
import { maps, prefetch } from "./painted-tiles";
import type { Painted } from "./painted-tiles";
import { retryFailed } from "./retry-failed";
import type { TileIndex } from "./tile-index";
import { readHash } from "./view-hash";
import { wheelZoom } from "./wheel-zoom";

// The map, drawn by MapLibre GL JS. The map isn't geographic: its world px are taken as Web Mercator coordinates, so
// MapLibre draws the tiles as they are. The world is a quarter of Mercator's square, a world's size in from its top
// left corner, so there's room around it to zoom out until all of it (the whole GTA) fits on a narrow screen:
// Mercator x = (1 + x / world) / 4. A MapLibre tile z/x/y is then the index's level z + log2(tile) - 2, at x and y
// less 2^(z - 2): the level with the whole world in one tile is MapLibre's z 2.

maplibregl.setWorkerUrl(workerUrl);
// Image requests share one queue: the street map's tiles wait in their worker holding a place each (worker-layer.ts),
// so there are more places than the default 16, and the painted tiles still get theirs.
maplibregl.setMaxParallelImageRequests(24);

// --color-map
const BACKGROUND = "rgb(226, 233, 238)";
/** Room to pan around the world, in worlds. */
const PAD = 0.99;

let nextId = 0;

/** Out to the whole world (the whole GTA) on screen, and a little more. */
const minZoom = (element: HTMLElement) => {
  const [w, h] = [
    element.clientWidth || innerWidth,
    element.clientHeight || innerHeight,
  ];
  return zoomFor(Math.min(w, h)) - 0.25;
};

/** A map is a raster source of the painted tiles over a background, in the bounds of the drawn area. */
export const createViewer = (
  element: HTMLElement,
  index: TileIndex,
  onFirstTile: () => void
): { viewer: Viewer; remove: () => void } => {
  const { world, levels, bounds } = index.meta;
  const id = String(nextId);
  nextId += 1;
  let first = false;
  const retries = retryFailed(() => viewer, index);
  const painted: Painted = {
    index,
    early: new Map(),
    failed: retries.failed,
    loaded: () => {
      if (first) {
        return;
      }
      first = true;
      performance.mark("map:first-tile");
      onFirstTile();
    },
  };
  maps.set(id, painted);
  const [x0, y0, x1, y1] = bounds;
  const width = element.clientWidth || innerWidth;
  const height = element.clientHeight || innerHeight;
  const view = readHash(undefined, index.meta);
  // The link's view, or the whole drawn area.
  const fit = Math.min(width / (x1 - x0), height / (y1 - y0)) * world;
  prefetch(painted, {
    x: view?.x ?? (x0 + x1) / 2,
    y: view?.y ?? (y0 + y1) / 2,
    css: view ? view.z * width : fit,
    w: width,
    h: height,
  }).catch(() => {
    // The map asks for them itself.
  });
  const sw = lngLat(world, x0, y1);
  const ne = lngLat(world, x1, y0);
  const maxTileZoom = tileZoom(index, levels);

  const viewer = new maplibregl.Map({
    container: element,
    style: {
      version: 8,
      sources: {
        [PAINTED]: {
          type: "raster",
          tiles: [`painted://${id}/{z}/{x}/{y}`],
          tileSize: TILE_CSS,
          minzoom: tileZoom(index, Math.log2(index.meta.tile)),
          maxzoom: maxTileZoom,
          bounds: [sw.lng, sw.lat, ne.lng, ne.lat],
        },
      },
      layers: [
        {
          id: "background",
          type: "background",
          paint: { "background-color": BACKGROUND },
        },
        {
          id: PAINTED,
          type: "raster",
          source: PAINTED,
          paint: { "raster-fade-duration": 150 },
        },
      ],
    },
    ...(view
      ? {
          center: lngLat(world, view.x, view.y),
          zoom: fromViewZoom(view.z, width),
        }
      : { bounds: [sw, ne] }),
    minZoom: minZoom(element),
    // The finest level is 1 px per CSS px at maxTileZoom: up to 2 CSS px per px.
    maxZoom: maxTileZoom + 1,
    // About a world's size around the world. (MapLibre keeps the view inside: with less, the view would be held
    // closer in on a narrow screen than the whole world across it. Not quite a world: its left edge would be
    // longitude -180, which MapLibre takes as +180, and the bounds would then cross the antimeridian.)
    maxBounds: [
      lngLat(world, -PAD * world, (1 + PAD) * world),
      lngLat(world, (1 + PAD) * world, -PAD * world),
    ],
    renderWorldCopies: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    maxPitch: 0,
    rollEnabled: false,
    attributionControl: false,
    pixelRatio: DPR,
  });
  viewer.touchZoomRotate.disableRotation();
  viewer.keyboard.disableRotation();
  const unwheel = wheelZoom(viewer);
  viewer.on("resize", () => {
    viewer.setMinZoom(minZoom(viewer.getContainer()));
  });
  viewer.once("idle", () => {
    performance.mark("map:first-view");
    painted.early.clear();
  });
  return {
    viewer,
    remove: () => {
      retries.stop();
      unwheel();
      viewer.remove();
      maps.delete(id);
    },
  };
};
