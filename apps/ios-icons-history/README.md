# iOS Icon History

The icons of Apple's iPhone apps across the releases of iOS, as they shipped: the tools that extract them, and the site that shows them.

## Browsing

```sh
pnpm dev:ios-icons   # from the repository root, then open http://localhost:5190
```

After extracting a release, put it on the site:

```sh
pnpm --filter ios-icons-history data
```

The site is `packages/icon-history`, shared with the macOS archive. What is about the iPhone is in `web/`: `src/site.ts`, `icon-history.config.mjs` and the rules it gathers from `scripts/rules/` (names, sidebar sections, the releases and their years, what its static pages say).

## Deploying

```sh
pnpm --filter ios-icons-history build        # the site into web/dist, a static page per app and release
pnpm --filter ios-icons-history run deploy   # build, then upload to Cloudflare Pages
```

Both need the pictures `data` makes, which are not in git, so they only work on a machine that has the archive. The site's address, which its pages and link previews carry, is `url` in `web/icon-history.config.mjs`; `SITE_URL` overrides it for one build.

## Extracting a release

```sh
tools/extract-version.sh 9.0                   # download, extract, check
tools/extract-version.sh --from-skeleton 9.0   # again from skeletons/9.0, if it is still there
tools/extract-version.sh 27.0-beta1            # a beta: its line comes before its release's
tools/extract-version.sh 27.2-rc               # an update's release candidate
```

It needs Xcode's command line tools, `ipsw` (`brew install ipsw`) and the workspace installed (`pnpm install`), and borrows `ipsw-fetch.py`, `extract-layers` and `to-webp.mjs` from `apps/macos-icons-history`.

To add a release, look it up and put the line it prints in `tools/firmware.tsv`:

```sh
tools/find-firmware.py 9.0 13A344 iPhone4,1
```

Take the newest iPhone of the day, as its icons are the largest. Up to iOS 9 it has to be one whose key is public, which leaves out the 64-bit ones (iPhone 5s on).

| Release | How its system is read | Tried on |
| --- | --- | --- |
| iOS 1 to 9 | just the files the icons need, by HTTP range, decrypted with the key The Apple Wiki publishes; the whole firmware where that fails | every release found and its betas |
| iOS 10 to 17 | the system's disk image only | every release found and its betas |
| iOS 18 on | just the files the icons need, by HTTP range; layered icons are drawn by this Mac | the same, up to 27.3.1 |

Reading iOS 1 to 9 by range (`tools/ranged-apps.py`) takes 10 to 85 MB of a firmware of up to 1.8 GB. It gave the same files as the whole firmware for all of iOS 5's updates and their betas, and the same icons for 15 others from 1.0 to 9.3.5; those to iOS 1 to 4 were only read so. A firmware's own checksum cannot be checked that way, only those of the pieces read; `WHOLE=1` downloads and checks all of it.

Some betas have no firmware for an iPhone left on Apple's servers without a developer login. `tools/firmware.tsv` has another source for them, which `extract-version.sh` tells by its address:

- A `.zip` is a whole system sent as an over-the-air update, still open there (beta 1 of iOS 10, 11, 12, 14 and 16, and 12 beta 6). `ota-apps.py` keeps the files the icons need, and checks every part against the package's own checksums.
- One on `archive.org` is a copy of Apple's firmware: 15 beta 1, and 13 beta 1 for an iPad Pro, as no iPhone's was found. The Internet Archive's SHA-1 of each is the one Apple's had.

- A `.rar` there holds the firmware of a beta of iOS 2 to 9, from the collection `Apple_iPhone_Firmware`, whose SHA-1 of the firmware itself is checked when it is downloaded whole. No firmware was found of iPhone OS 2.0's betas 1, 5, 6 and 7, nor of any beta of 2.1 and 2.2, nor of 4.1's betas 2 and 3.

iOS 4's betas are an iPhone 3GS's, whose icons are at 59 px. 4.0 is an iPhone 4's, but has the small icons as well, and they are beta 4's to the pixel (`SAME_AS` in `web/scripts/rules/releases.ts`).

An iPad lacks some of an iPhone's apps. For 13 beta 1 the site gives those the icon they had both in iOS 12 and in 13 beta 2, where that is the same one: Calculator, Compass, Fitness, Health, Phone, Wallet and Watch. The iPad's icons are smaller, so they are compared with 12 beta 5's, of the same size (`SIZED_AS`), and by hand where those do not help (`SAME_AS` in `web/scripts/rules/records.ts`). Photo Booth, which no iPhone had, is left out.

Of iOS 27 every build AppleDB lists firmware of is here, up to 27.3.1: its updates (27.0.1, 27.2...), their betas and release candidates. An update's icon is shown only where it looks different from the one before, with the beta that had it first in its popover (`packages/icon-history/build/data/updates.mjs`). So it is with every version. 5.0.1 came twice, the second time (9A406) for the iPhone 4s alone, with the same app files; only the first is here. 7.0.1 was the iPhone 5s's and 5c's alone, and 7.0.5 was not for the iPhone 4s; neither is here. Nor are 4.2.6 to 4.2.10, which were the Verizon iPhone 4's alone: their icons are 4.2.1's, all five compared. 1.1 and 1.1.5 were the iPod touch's, and 3.2 the iPad's. 4.2 was withdrawn just before its release and came out as 4.2.1, which its betas led to (`CAME_OUT_AS` in `web/scripts/rules/releases.ts`). 27.1 was the iPhone Duo's alone.

A few apps go with the hardware, so one iPhone's firmware does not have them all. The app lists of all 31 firmwares of 27.3.1 were compared: two apps with an icon were missing, DockKit and Pencil Pairing. `tools/other-models.sh` adds them from an iPhone that has them, listed in `tools/other-models.tsv`. Compass and Nike + iPod needed an iPhone 3GS, so 3.0 and its updates are read from one; 3.0's betas, before there was one, are the first iPhone's and lack both. iOS 5.0 to 9 are read from an iPhone 4s, which works with no Apple Watch, so from 8.2 it lacks Watch and Activity; they come from an iPhone 5 (9.0 beta 1 is an iPhone 5's altogether). The app lists of 6.1.4 (an iPhone 5's, for which alone it was), 7.1.2 (an iPhone 5s's), 8.4.1 (four iPhones) and 9.3.5 (five) showed no other app with an icon missing. 8.3 beta 2 had neither on any iPhone. 5.0's betas are an iPhone 4's, as there were none for the iPhone 4s; the iPhone 4's 5.0 and 6.0 have the same icons as its. The other versions were not compared so.

Two folders are kept in the archive but not on the site, as their icons look the same: a beta's second build (`27.3-beta2-24C5049f`) and the iPhone Duo's own builds (`27.2-duo`, `27.2.1-duo`).

The site shows a beta's icon only where its release and the beta before it had another. iOS 27 also changed the glass every icon is drawn in, so its betas are compared with iOS 26's icons in the new glass, too, which are never shown. Make those again after any change to how icons are drawn:

```sh
tools/extract-version.sh --from-skeleton 26.0-on-27
```

Drawing the icons of iOS 26 and 27 takes macOS 26 or later, and was only tried on macOS 27.

## What it makes

- `skeletons/<version>/`: each app's `Info.plist`, icon files and asset catalog, until the icons are checked.
- `icons/<version>/`: the icons as lossless WebP, the layers of those since iOS 26 in `layers/`, `manifest.jsonl` with a record per app, `check.txt`, and `sheet.png` with every home screen icon. Look at the sheet after each new release: the check cannot tell a wrong picture of the right size.
- `icons/versions.json`: the releases, written by `data`.
- `installers/` and `work/`: downloads, unfinished runs, and the site's pictures (`work/pictures/`, a cache).
- `web/public/`: what the site shows, made by `data`.

Of all this only `web/public/data/` can go in git: the icons are Apple's.

In the manifest, `home` marks the apps a person sees, `optional` those that decide for themselves whether to show, and `square` the icons (iOS 7 to 18) whose corners the system rounds. Otherwise its fields are those of the macOS archive.

## Known gaps

- A few icons since iOS 26 have a layer that only colours what is under it (Playground, Fitness, Siri). On its own it is drawn plainly, so their layers do not add up to the whole icon.
- Calendar's date was drawn by the system until iOS 14, on an empty page. `tools/calendar-date.h` draws it on the icons here, always as Friday 29 (June 29, 2007, the first iPhone's release), in the fonts, sizes and places measured on icons as they were on screen. iOS 14 abbreviated the day from beta 2; that iOS 9 and 11 had their new lettering from their first beta is assumed. From iOS 15 on it is the month Apple shows in its place, at 120 px until iOS 17.
- Clock is only stored at 80 px in iOS 7 and 8 and until 9 beta 3, and Mail for an iPad, at 144 px, from 8.0 until 9 beta 4; the check notes both.
- Of 12 beta 5 only an iPhone 6s's firmware is left, whose icons are at 120 px. They are taken for beta 4's, which are also beta 6's (`SAME_AS` in `web/scripts/rules/releases.ts`).
- Phone and FaceTime are a yellowish green in 11 beta 3 alone: Apple's files have them so.
- iOS 18's tinted icons are left grey, as stored: iOS colours them as the person chose. Where a dark or tinted one has no ground, the one iOS puts there is drawn in.
- iOS 27's glass is drawn as macOS 27 does by default, not as in the flat pictures Apple ships beside the layers, which still show iOS 26's; the check compares them with a drawing in that style. The ragged highlights on Compass's dial are that glass's own, at any size.
- A beta's icons are drawn by this Mac's glass, not by that beta's own: what is told apart is the artwork, not how each beta rendered it.
- The flat pictures in iOS 26's betas 1 to 5 are iOS 18's, or half drawn, so for a beta the check only notes where they differ from the drawing. It only notes a missing icon, too: Playground had none in 18 beta 1.
- App Store in 18 beta 1 is at 120 px, and Contacts and Translate at 180: their tinted icons were stored in place of the large light ones.
- The wallpapers that are apps since iOS 27 are not counted among the home screen's, nor are those Apple tags as internal (Siri until iOS 18).
