import type { Viewer } from "./map-coords";
import type { TileIndex } from "./tile-index";
import { WorkerLayer } from "./worker-layer";

// A plain street map under the drawn map, so the parts not drawn yet still show the city: a layer under the map whose
// tiles basemap-worker.ts draws.

// Coarser than this level the whole map is a few tiles (in a 2^19 px world; as many levels up from the finest in
// another).
const MIN_LEVEL = 8;
const LEVELS = 19;

export class Basemap extends WorkerLayer {
  constructor(viewer: Viewer, index: TileIndex) {
    super(viewer, index, {
      worker: new Worker(new URL("basemap-worker.ts", import.meta.url), {
        type: "module",
      }),
      layer: "basemap",
      minLevel: MIN_LEVEL + index.meta.levels - LEVELS,
    });
  }
}
