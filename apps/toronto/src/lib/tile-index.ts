// The map's tile index (written by scripts/compose.py tile_index): which Deep Zoom tiles exist, their content-hashed
// file names, and which have no transparency. The small, coarse levels come inside index.json; the bigger ones are
// content-named files of their own: a tile waits only for its own level's, and the rest arrive in the background.
// index.html starts loading all but the biggest with the page.

import { fetchOk } from "./fetch-ok";
import { base64, HASH_BYTES, HEX, parseLevel } from "./tile-grid";
import type { LevelGrid } from "./tile-grid";

export type Bounds = [x0: number, y0: number, x1: number, y1: number];

export interface IndexMeta {
  world: number;
  tile: number;
  levels: number;
  bounds: Bounds;
  build: string;
  /** Levels stored in index.json itself, base64. */
  inline: Record<string, string>;
  /** The other levels: tiles/i/<hash>.bin. */
  files: Record<string, string>;
  /** Per level, which tiles have no transparency: one bit per cell of its grid, base64 (absent in older indexes). */
  opaque?: Record<string, string>;
  /** Map metres per world px at the finest level (absent: the first map's, LIVE_MPP). */
  mpp?: number;
  /** "north": the true-north map (scripts/next_site.py); absent: the first map, drawn at a 343° heading. */
  frame?: string;
}

/** The first map's metres per px (scripts/compose.py). */
export const LIVE_MPP = 300 / 1024;

/** Map metres per world px. */
export const metresPerPx = (meta: IndexMeta): number => meta.mpp ?? LIVE_MPP;

// Failures are swallowed where the thing is then loaded again.
const ignore = () => {
  // Nothing to do.
};

const fetchMeta = async (base: string): Promise<IndexMeta> => {
  const r = await fetchOk(`${base}tiles/index.json`, { cache: "no-cache" });
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- parsed JSON of a file the map's scripts write
  const meta: IndexMeta = await r.json();
  return meta;
};

const fetchLevel = async (url: string): Promise<ArrayBuffer> => {
  const r = await fetchOk(url);
  return await r.arrayBuffer();
};

export class TileIndex {
  readonly meta: IndexMeta;
  readonly base: string;
  /** The level files on their way, in, or failed (`failed`). */
  private readonly loads = new Map<number, Promise<void>>();
  private readonly failed = new Set<number>();
  /** Level files index.html started loading, until they're taken. */
  private early: Record<string, Promise<ArrayBuffer> | undefined> = {};
  private readonly grids: (LevelGrid | undefined)[];
  private readonly solid = new Map<number, Uint8Array | null>();

  private constructor(meta: IndexMeta, base: string) {
    this.meta = meta;
    this.base = base;
    this.grids = Array.from({ length: meta.levels + 1 });
  }

  /**
   * Loads the index file; the levels it names load as they're asked for (`ready`). Takes over what index.html started
   * loading (window.mapData), and loads whatever of that failed itself.
   */
  static async load(base: string): Promise<TileIndex> {
    const early = window.mapData?.base === base ? window.mapData : undefined;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- index.html's copy of index.json is untyped
    const meta = ((await early?.index.catch(ignore)) ??
      (await fetchMeta(base))) as IndexMeta;
    const index = new TileIndex(meta, base);
    index.early = (await early?.levels.catch(ignore)) ?? {};
    for (const [l, b64] of Object.entries(meta.inline)) {
      index.grids[Number(l)] = parseLevel(base64(b64).buffer);
    }
    performance.mark("map:index");
    return index;
  }

  /**
   * Resolves once the level's part of the index is in. Rejects if it can't be had, at once if that's already known (so
   * the map falls back to a coarser level without waiting again), until `forgetFailed`.
   */
  async ready(level: number): Promise<void> {
    const hash = this.meta.files[level];
    if (this.grids[level] || !hash) {
      return;
    }
    let load = this.loads.get(level);
    if (!load) {
      load = this.loadLevel(level, hash);
      load.catch(() => this.failed.add(level));
      this.loads.set(level, load);
    }
    await load;
  }

  /** Levels that failed are loaded again when next asked for. */
  forgetFailed() {
    for (const level of this.failed) {
      this.loads.delete(level);
    }
    this.failed.clear();
  }

  /** Loads every level that isn't in yet, ahead of zooming to it. */
  loadAll() {
    for (const level of Object.keys(this.meta.files)) {
      this.ready(Number(level)).catch(ignore);
    }
  }

  private async loadLevel(level: number, hash: string) {
    const early = this.early[level];
    Reflect.deleteProperty(this.early, level);
    const data: ArrayBuffer =
      (await early?.catch(ignore)) ??
      (await fetchLevel(`${this.base}tiles/i/${hash}.bin`));
    this.grids[level] = parseLevel(data);
  }

  private hashAt(level: number, x: number, y: number): number {
    const g = this.grids[level];
    if (!g) {
      return -1;
    }
    const cx = x - g.tx0;
    const cy = y - g.ty0;
    if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h) {
      return -1;
    }
    const at = (cy * g.w + cx) * HASH_BYTES;
    for (let i = 0; i < HASH_BYTES; i += 1) {
      if (g.hashes[at + i] !== 0) {
        return at;
      }
    }
    return -1;
  }

  has(level: number, x: number, y: number): boolean {
    return this.hashAt(level, x, y) >= 0;
  }

  /** Whether the tile exists and has no transparency (nothing under it shows). False when the index doesn't say. */
  opaque(level: number, x: number, y: number): boolean {
    const g = this.grids[level];
    if (!g) {
      return false;
    }
    let bits = this.solid.get(level);
    if (bits === undefined) {
      const b64 = this.meta.opaque?.[level];
      bits = b64 !== undefined && b64 !== "" ? base64(b64) : null;
      this.solid.set(level, bits);
    }
    if (!bits) {
      return false;
    }
    const cx = x - g.tx0;
    const cy = y - g.ty0;
    if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h) {
      return false;
    }
    const i = cy * g.w + cx;
    // oxlint-disable-next-line eslint/no-bitwise -- reading one bit of the packed per-tile flags
    return ((bits[i >> 3] >> (i & 7)) & 1) === 1;
  }

  url(level: number, x: number, y: number): string {
    const at = this.hashAt(level, x, y);
    const g = this.grids[level];
    if (at < 0 || !g) {
      return "";
    }
    let name = "";
    for (let i = 0; i < HASH_BYTES; i += 1) {
      name += HEX[g.hashes[at + i]];
    }
    return `${this.base}tiles/u/${name}.webp`;
  }
}
