/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin and path the map's data is served from, ending in "/" (default "/"). */
  readonly VITE_DATA_BASE?: string;
}

interface Window {
  /** What index.html started loading with the page: the tile index and its level files (see tile-index.ts). */
  mapData?: {
    base: string;
    index: Promise<unknown>;
    levels: Promise<Record<string, Promise<ArrayBuffer>>>;
  };
}
