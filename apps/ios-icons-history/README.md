# iOS Icon History

The icons of Apple's iPhone apps across the releases of iOS, as they shipped: the tools that extract them, and a page to browse them on this machine.

## Browsing

```sh
pnpm dev:ios-icons   # from the repository root, then open http://localhost:5190
```

After extracting a release, put it on the site:

```sh
pnpm --filter ios-icons-history data
```

The site is `packages/icon-history`, shared with the macOS archive. What is about the iPhone is in `web/`: `src/site.ts`, `icon-history.config.mjs` and the rules it gathers from `scripts/rules/` (names, sidebar sections, the releases and their years). It only runs locally: there is no build and nothing to deploy yet.

## Extracting a release

```sh
tools/extract-version.sh 9.0                   # download, extract, check
tools/extract-version.sh --from-skeleton 9.0   # again from the kept files, no download
```

It needs Xcode's command line tools, `ipsw` (`brew install ipsw`) and the workspace installed (`pnpm install`), and borrows `ipsw-fetch.py`, `extract-layers` and `to-webp.mjs` from `apps/macos-icons-history`.

To add a release, look it up and put the line it prints in `tools/firmware.tsv`:

```sh
tools/find-firmware.py 9.0 13A344 iPhone4,1
```

Take the newest iPhone of the day, as its icons are the largest. Up to iOS 9 it has to be one whose key is public, which leaves out the 64-bit ones (iPhone 5s on).

| Release | How its system is read | Tried on |
| --- | --- | --- |
| iOS 1 to 9 | the whole firmware, decrypted with the key The Apple Wiki publishes | all nine |
| iOS 10 to 17 | the system's disk image only | 12.0 |
| iOS 18 on | just the files the icons need, by HTTP range; layered icons are drawn by this Mac | 26.0 |

Drawing iOS 26's icons takes macOS 26 or later, and was only tried on macOS 27.

## What it makes

- `skeletons/<version>/`: each app's `Info.plist`, icon files and asset catalog, kept for good.
- `icons/<version>/`: the icons as lossless WebP, the layers of the iOS 26 ones in `layers/`, `manifest.jsonl` with a record per app, `check.txt`, and `sheet.png` with every home screen icon. Look at the sheet after each new release: the check cannot tell a wrong picture of the right size.
- `icons/versions.json`: the releases, written by `data`.
- `installers/` and `work/`: downloads, unfinished runs, and the site's pictures by release (`work/images/`).
- `web/public/`: what the site shows, made by `data`.

Of all this only `web/public/data/` can go in git: the icons are Apple's.

In the manifest, `home` marks the apps a person sees, `optional` those that decide for themselves whether to show, and `square` the icons (iOS 7 to 18) whose corners the system rounds. Otherwise its fields are those of the macOS archive.

## Known gaps

- A few iOS 26 icons have a layer that only colours what is under it (Playground, Fitness). On its own it is drawn plainly, so their layers do not add up to the whole icon.
- Calendar's date was drawn by the system: its icon is an empty page up to iOS 6, and all white from iOS 7 to at least 12.
- Clock in 7.0 and 8.0 is only stored at 80 px, and Mail in 8.0 for an iPad, at 144 px; the check notes both.
- iOS 18's stored dark and tinted icons are exported as variants, and iOS 27's glass is drawn in its own style, but neither has been tried on a release yet.
