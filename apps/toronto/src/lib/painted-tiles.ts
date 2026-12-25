import * as maplibregl from "maplibre-gl";

import { emptyTile } from "./empty-tile";
import { indexTile, TILE_CSS } from "./map-coords";
import type { TileIndex } from "./tile-index";

/** An open map's painted tiles. */
export interface Painted {
  index: TileIndex;
  /** The first view's tiles, by URL, asked for before the map was made (prefetch). */
  early: Map<string, Promise<ArrayBuffer>>;
  loaded: () => void;
  /** A tile couldn't be loaded (MapLibre shows a coarser one instead). */
  failed: () => void;
}

// Every open map's, by id (a protocol is global).
export const maps = new Map<string, Painted>();

const fetchTile = async (
  url: string,
  signal?: AbortSignal
): Promise<ArrayBuffer> => {
  const r = await fetch(url, { signal });
  if (!r.ok) {
    throw new Error(`${r.status} ${url}`);
  }
  return await r.arrayBuffer();
};

maplibregl.addProtocol("painted", async (params, abort) => {
  const [id, ...zxy] = params.url.slice("painted://".length).split("/");
  const map = maps.get(id);
  if (!map) {
    throw new Error("map removed");
  }
  const [z, x, y] = zxy.map(Number);
  const t = indexTile(map.index, z, x, y);
  try {
    // Its level's part of the index may still be on its way.
    await map.index.ready(t.level);
    const url = map.index.url(t.level, t.x, t.y);
    if (!url) {
      return { data: await emptyTile() };
    }
    const early = map.early.get(url);
    map.early.delete(url);
    const data =
      (await early?.catch(() => {
        // Asked for again below.
      })) ?? (await fetchTile(url, abort.signal));
    map.loaded();
    return { data };
  } catch (error) {
    if (!abort.signal.aborted) {
      map.failed();
    }
    throw error;
  }
});

/**
 * Asks for the tiles of the first view right away: making the map takes MapLibre a while (up to ~0.3 s the first time
 * a browser compiles its shaders), and it only asks for tiles after that.
 */
export const prefetch = async (
  { index, early }: Painted,
  {
    x,
    y,
    css,
    w,
    h,
  }: { x: number; y: number; css: number; w: number; h: number }
) => {
  const { world, levels, tile } = index.meta;
  // The level MapLibre picks: the nearest to a tile over TILE_CSS px.
  const level = Math.min(
    levels,
    Math.round(Math.log2((css * tile) / TILE_CSS))
  );
  await index.ready(level);
  // In map px.
  const size = tile * 2 ** (levels - level);
  const [rx, ry] = [(w / 2 / css) * world, (h / 2 / css) * world];
  for (let ty = Math.floor((y - ry) / size); ty * size < y + ry; ty += 1) {
    for (let tx = Math.floor((x - rx) / size); tx * size < x + rx; tx += 1) {
      const url = index.url(level, tx, ty);
      if (!url) {
        continue;
      }
      const data = fetchTile(url);
      data.catch(() => {
        // Then it's asked for again when the map wants it.
      });
      early.set(url, data);
    }
  }
};
