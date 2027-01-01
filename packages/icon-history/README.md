# icon-history

The site an archive of Apple's icons is shown on: everything `macos-icons-history` and `ios-icons-history` have that is not about the Mac or the iPhone. It ships as source; the app's own build compiles it.

- `src/`: the React app (sidebar, release grid, popovers, release pages, addresses) and its styles.
- `build/data.mjs`: makes the app's `public/` (`data/icons.json`, `thumbs`, `mini`, `layers`) from the extracted `../icons`.
- `build/prerender.mjs`: writes a static page per app and per release, link previews, the sitemap, the response headers and the PNG icons into `dist/`.
- `build/vite.ts`: what the apps' `vite.config.ts` share (how the scripts are split, analytics, the version in the data's address).

## In an app

```tsx
import { IconHistory } from "@my-projects/icon-history";

<IconHistory site={site} />; // `site`: see src/site.ts
```

```css
@import "tailwindcss";
@import "@my-projects/liquid-glass/styles.css";
@import "@my-projects/icon-history/styles.css";
```

The two builds run in the app's web folder and read its `icon-history.config.mjs`, which exports `site`, `pages` and `data`; the head of `prerender.mjs` and of `data.mjs` lists what goes in them.

## What goes where

What differs between archives is settled when the data is built, so the app reads one format and has no rules of its own: an app's name, its section in the sidebar and the app it goes under are all in `icons.json`. A rule about particular apps or releases belongs in the archive's `scripts/rules/`, not here.

An update to a release (27.2, to 27) has `updates` in `versions.json`, the key of that release, and so have its betas. It is shown only for the icons it changed (`build/data/updates.mjs`); one for a single device, which lacks some apps, is `apart` (that device's identifier), and later releases are not measured against it. An app only one device has is in the release like any other, with that device in its icon's `device`. Both are in the data alone: the pages name no device.

An app the system does not come with can go by its own versions rather than by the releases (`ownApps`, `build/data/own-apps.mjs`): it has `versions` of its own in `icons.json`, with keys no release has. One app is one row and one page, even if some releases came with it; those have its icon of the time under their own keys, for their pages. Its betas can be an app beside it, where they have an icon of their own (`betas`, Xcode beta): they show by the same majors, and its own row then leaves out the candidates that only repeat the release's icon.

Betas and icon layers are optional: an archive without them shows neither. So is `pages`, which only the prerender reads. Icons the manifest marks `square` get their corners as the data is built (`build/data/corners.mjs`).

## On slow phones

A blur the size of the screen and WebGL glass, both redrawn as the drawer grows, stalled weak GPUs. So the drawer that fills a phone is plain white, its content is drawn once and only its edge moves (an `overflow: hidden` box with plain round corners; `clip-path` or `corner-shape` would paint a mask on every frame), all glass on the page is held still while the drawer moves (`use-drawer-motion.ts`), and inside an Android app's own browser (WebView, `src/lib/web-view.ts`) the glass is plain CSS from the start. It is decided once, by the browser, never by measuring frames.
