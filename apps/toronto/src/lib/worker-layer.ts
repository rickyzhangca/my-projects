import * as maplibregl from "maplibre-gl";

import { emptyTile } from "./empty-tile";
import { indexTile, lngLat, PAINTED, TILE_CSS, tileZoom } from "./map-coords";
import type { Viewer } from "./map-coords";
import { metresPerPx } from "./tile-index";
import type { TileIndex } from "./tile-index";
import { tileBox } from "./worker-tiles";
import type { Box, FromWorker, ToWorker } from "./worker-tiles";

// A layer drawn by a worker, on demand, as a raster source under the painted map: the street map (basemap.ts). (The
// transit lines over the map aren't tiles: transit.ts.) The worker draws off the main thread so zooming stays smooth;
// MapLibre asks for its tiles through a protocol of its own and caches, fades and places them like the map's, coarser
// ones standing in while finer ones are drawn.

export interface LayerOptions {
  /** The layer's worker (made where the layer is, `new Worker(new URL(...))`, so the bundler finds it). */
  worker: Worker;
  /** Which of its kinds the worker draws. */
  layer?: string;
  /** Coarser than this level the layer is a few tiles: it starts here. */
  minLevel: number;
  /** Its data couldn't be loaded: the layer stays empty. */
  onFailed?: (message: string) => void;
}

interface Pending {
  resolve: (bitmap: ImageBitmap) => void;
  reject: (e: Error) => void;
}

// Every open layer, by id (a protocol is global).
const layers = new Map<string, WorkerLayer>();
let nextId = 0;
maplibregl.addProtocol("worker", async (params, abort) => {
  const [id, z, x, y] = params.url.slice("worker://".length).split("/");
  const layer = layers.get(id);
  if (!layer) {
    throw new Error("layer removed");
  }
  return await layer
    .tile(Number(z), Number(x), Number(y), abort.signal)
    .then((data) => ({ data }));
});

export class WorkerLayer {
  private readonly viewer: Viewer;
  private readonly index: TileIndex;
  private readonly options: LayerOptions;
  private readonly worker: Worker;
  private readonly id: string;
  private readonly jobs = new Map<number, Pending>();
  private nextJob = 0;
  private extent: Box | null = null;
  private destroyed = false;

  constructor(viewer: Viewer, index: TileIndex, options: LayerOptions) {
    this.viewer = viewer;
    this.index = index;
    this.options = options;
    this.worker = options.worker;
    this.id = `worker-${nextId}`;
    nextId += 1;
    layers.set(this.id.slice("worker-".length), this);
    this.worker.addEventListener("message", this.receive);
    this.post({
      type: "init",
      base: new URL(index.base, location.href).href,
      levels: index.meta.levels,
      mpp: metresPerPx(index.meta),
      dpr: viewer.getPixelRatio(),
      layer: options.layer ?? "",
    });
  }

  private readonly receive = (e: MessageEvent<FromWorker>) => {
    const m = e.data;
    if (m.type === "ready") {
      this.open(m.extent);
      return;
    }
    if (m.type === "failed") {
      if (!this.destroyed) {
        this.options.onFailed?.(m.message);
      }
      return;
    }
    const job = this.jobs.get(m.id);
    this.jobs.delete(m.id);
    if (job) {
      job.resolve(m.bitmap);
    } else {
      m.bitmap.close();
    }
  };

  destroy() {
    this.destroyed = true;
    this.worker.terminate();
    for (const job of this.jobs.values()) {
      job.reject(new Error("layer removed"));
    }
    this.jobs.clear();
    layers.delete(this.id.slice("worker-".length));
    if (this.viewer.getLayer(this.id)) {
      this.viewer.removeLayer(this.id);
    }
    if (this.viewer.getSource(this.id)) {
      this.viewer.removeSource(this.id);
    }
  }

  private post(m: ToWorker) {
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- Worker.postMessage has no targetOrigin
    this.worker.postMessage(m);
  }

  /** A tile, drawn by the worker; an empty one where there's nothing or it wouldn't show through the map. */
  async tile(
    z: number,
    x: number,
    y: number,
    signal: AbortSignal
  ): Promise<ImageBitmap> {
    const { level, x: tx, y: ty } = indexTile(this.index, z, x, y);
    const [x0, y0, x1, y1] = tileBox(this.index.meta.levels, level, tx, ty);
    const e = this.extent;
    if (!e) {
      throw new Error("layer not ready");
    }
    // (Empty, not missing: MapLibre would then draw the coarser tile here, and it would show through.)
    if (
      x0 > e[2] ||
      x1 < e[0] ||
      y0 > e[3] ||
      y1 < e[1] ||
      this.index.opaque(level, tx, ty)
    ) {
      return await emptyTile();
    }
    const id = this.nextJob;
    this.nextJob += 1;
    // oxlint-disable-next-line promise/avoid-new -- settled by the worker's reply or the abort event
    return await new Promise<ImageBitmap>((resolve, reject) => {
      this.jobs.set(id, { resolve, reject });
      signal.addEventListener("abort", () => {
        if (!this.jobs.delete(id)) {
          return;
        }
        this.post({ type: "cancel", id });
        reject(new DOMException("aborted", "AbortError"));
      });
      this.post({ type: "tile", id, level, x: tx, y: ty });
    });
  }

  private open(extent: Box) {
    if (this.destroyed) {
      return;
    }
    this.extent = extent;
    const { world, levels } = this.index.meta;
    const sw = lngLat(world, extent[0], extent[3]);
    const ne = lngLat(world, extent[2], extent[1]);
    this.viewer.addSource(this.id, {
      type: "raster",
      tiles: [`worker://${this.id.slice("worker-".length)}/{z}/{x}/{y}`],
      tileSize: TILE_CSS,
      minzoom: Math.max(0, tileZoom(this.index, this.options.minLevel)),
      maxzoom: tileZoom(this.index, levels),
      bounds: [sw.lng, sw.lat, ne.lng, ne.lat],
    });
    // Under the map.
    this.viewer.addLayer(
      {
        id: this.id,
        type: "raster",
        source: this.id,
        paint: { "raster-fade-duration": 150 },
      },
      PAINTED
    );
  }
}
