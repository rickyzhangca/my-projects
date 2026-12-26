# macOS Icon History

The icons of Apple's macOS apps across every release, from Rhapsody DR1 (1997) to macOS 27, as they shipped. Served at https://macos-icon-history.rickyzhang.me.

## Commands

```sh
pnpm install
pnpm dev            # the app at http://localhost:5173
pnpm data           # rebuild public/data, public/thumbs, public/mini and public/layers from ../icons
pnpm build          # typecheck, build, then prerender the static pages into dist/
pnpm preview        # serve dist/ to check the built site
```

`pnpm data` reads the extracted archive in `../icons` (see `../tools`). It keeps what it makes in `../work/pictures`, by the contents of each original, so it only reads and draws what is new, and says at the end what changed since the last build. It also lists the folders in `../icons` that no release names. The site gets each different picture once, named after its contents, so an icon kept for ten releases is one file.

An Icon Composer icon's layers, which its card spreads out, come from `../tools/extract-layers` (macOS 26 and later), which `extract-version.sh` runs.

A release's builds for one Mac alone are its `also` in `../icons/versions.json`: an app only they have is added to the release, with the Mac's identifier in the data (`device`), which the site does not show.

After adding a release, `../tools/share-copies.py` lets the archive's identical files share their disk space.

The icons are Apple's and are not in git: `public/thumbs`, `public/mini` and `public/layers` exist only where `pnpm data` has run, so build and deploy from that machine.

The app itself, the data build and the prerender are in `packages/icon-history`, shared with other archives. What is about the Mac is here: `src/site.ts` (names and notes the site shows), `icon-history.config.mjs`, and the rules it gathers from `scripts/rules/`.

## Deploying

Upload `dist/` to a static host. It is about 80 MB in some 6,200 files, so it fits Cloudflare Pages' free plan (20,000 files, 25 MiB a file), which also has no bandwidth charge.

- Build command `pnpm build`, output directory `dist`.
- `SITE_URL` sets the address the pages and sitemap name (default `https://macos-icon-history.rickyzhang.me`).
- Every app has its own page at `/<slug>/`; `dist/404.html` answers any other address. Addresses from before (`/#com.apple.finder`) still open the right app.
- `public/_headers` (Cloudflare Pages and Netlify read it) sets caching: built assets and icons are immutable (their names change with their contents), the data is always revalidated.

## What the build makes

`scripts/prerender.mjs` (`packages/icon-history/build/prerender.mjs`) writes, after the Vite build:

- a page per app and a home page, each with its own title, description, canonical address, Open Graph and Twitter tags, JSON-LD and the page's content as plain HTML for crawlers;
- `og/<slug>.png`, the 1200 × 630 link preview of each app (cached in `node_modules/.cache/og`);
- `sitemap.xml` (with image entries), `robots.txt`, the PNG icons and `site.webmanifest`.

Icons solely remain © Apple Inc. This is an unofficial fan archive.
