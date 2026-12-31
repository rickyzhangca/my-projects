# Tiny Toronto

An illustrated, zoomable map of Toronto: [toronto.rickyzhang.me](https://toronto.rickyzhang.me). This is the site: React and Tailwind, with MapLibre GL JS drawing the tiles.

The map's data (tiles, street map, transit, boundaries) is made in a separate project and served from `tiles.rickyzhang.me`. It isn't in this repository.

## Working on it

Run from the repository root:

- `pnpm dev:toronto`: the dev server, with a developer toolbar (bottom right) to switch between map builds.
- `pnpm --filter toronto build`: a build in `dist/`. Its `404.html` is the map again, so that an address that names nothing answers 404.
- `pnpm --filter toronto run deploy`: builds against the live data and uploads it to Cloudflare Pages by hand. Normally not needed, see below.

Dev and preview serve a locally built map if there is one, in a `toronto` folder next to this repository (`MAP_ROOT`: another folder; `MAP_SITE`: another build in it, by default `out/next/site`). Without one they use the live map's data. `VITE_DATA_BASE` (ending in `/`) sets where the data comes from outright; that host has to allow the site's origin (CORS).

## Publishing

Cloudflare Pages (project `toronto`) builds and publishes the site when a push to `main` changes it. Its settings:

- Build command `pnpm --filter toronto build`, output directory `apps/toronto/dist`, root directory empty (dependencies are installed from the repository root).
- Build watch paths: `apps/toronto/*`, `packages/tsconfig/*`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`; this README is excluded.

## How it works

- **The page starts loading data before the code.** An inline script in `index.html` fetches the tile index and most of its level files while the app downloads; `src/lib/tile-index.ts` takes them over, or loads them itself.
- **Caching.** Tiles, index levels, street map files and built code are named by content and cached forever. Only `index.html` and the data's `index.json` files are fetched fresh. `public/_headers` keeps `assets/` for a year, and `public/assets/404.html` stops a missing asset from being answered with (and cached as) `index.html`.
- **The painted map** is a MapLibre raster source with a protocol of its own (`src/lib/painted-tiles.ts`). The map isn't geographic: its pixels are taken as Web Mercator coordinates (`src/lib/map-coords.ts`).
- **The street map** under the parts not painted yet is drawn in a worker, tile by tile, on demand (`src/lib/basemap-worker.ts`). Where the painted tile above is opaque its tile stays empty.
- **Transit lines and stops** are drawn on the GPU every frame (`src/lib/transit-gl.ts`), so they're sharp at any zoom. Each mode's data loads by area.
- **Municipal boundaries** load when switched on and are drawn on a canvas over the map (`src/lib/boundaries.ts`).
- **Links** hold the view in the URL (`src/lib/view-hash.ts`); links from the first version of the map still work.

`index.html` sets the link preview image, `public/og.jpg` (1200 × 630), which is picked by hand.

## Changing the data format

The site and the live data must agree. Have the site read both formats and deploy it first, then publish the new data; drop the old format in a later release.
