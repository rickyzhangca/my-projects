import { draw } from "./basemap-draw";
import { layers } from "./basemap-layers";
import type { Layers } from "./basemap-layers";
import type { Lod, LodFile } from "./basemap-types";
import { LIVE_MPP } from "./tile-index";
import { load, serveTiles, tileBox } from "./worker-tiles";

// Draws the street map's tiles, in a worker (see basemap.ts): water, rivers, highways and main roads from
// OpenStreetMap, already projected into map pixels by scripts/basemap.py. Two levels of detail, each its own
// content-named file (basemap/index.json names them); the close-in one loads when the view gets near needing it.

// Tiles at most this many map px per tile px use the detailed file; from twice that, it starts loading.
const HI_AT = 16;
// Features are cut into the cells of a grid (map px, per level of detail), so a tile draws only what's near it: the
// lake alone is 17,000 points, and a highway runs across the whole map.
const CELL: Record<Lod, number> = { lo: 65_536, hi: 4096 };

// The worker: the coarse file first (without it there's no street map), the detailed one when the view gets near
// needing it.
serveTiles((init) => {
  // Map px per the first map's (LIVE_MPP): the constants in map px are in the first map's px.
  const k = LIVE_MPP / init.mpp;
  const loadNames = async (): Promise<Record<Lod, string>> => {
    const r = await load(`${init.base}basemap/index.json`, {
      cache: "no-cache",
    });
    // oxlint-disable-next-line typescript/no-unsafe-assignment -- parsed JSON of a file the map's scripts write
    const json: Record<Lod, string> = await r.json();
    return json;
  };
  const names = loadNames();
  const loadLayers = async (lod: Lod): Promise<Layers> => {
    const n = await names;
    const r = await load(`${init.base}basemap/${n[lod]}.json`);
    // oxlint-disable-next-line typescript/no-unsafe-assignment -- parsed JSON of a file the map's scripts write
    const data: LodFile = await r.json();
    return layers(data, CELL[lod] * k, k);
  };
  const files = new Map<Lod, Promise<Layers>>();
  const file = async (lod: Lod) => {
    let f = files.get(lod);
    if (!f) {
      f = loadLayers(lod);
      files.set(lod, f);
    }
    return await f;
  };
  return {
    extent: file("lo").then((lo) => lo.extent),
    draw: async (ctx, level, x, y) => {
      // In map px per tile px.
      const scale = 2 ** (init.levels - level);
      if (scale <= HI_AT * k * 2) {
        void file("hi").catch(() => {
          // The coarse one is drawn instead.
        });
      }
      const lo = await file("lo");
      // The detailed file close in (the coarse one if it can't be had).
      const lod = scale <= HI_AT * k ? await file("hi").catch(() => lo) : lo;
      const box = tileBox(init.levels, level, x, y);
      return draw(ctx, lod, box, scale, init.dpr, init.mpp);
    },
  };
});
