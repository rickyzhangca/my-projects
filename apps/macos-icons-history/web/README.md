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

The updates to 10.0 to 10.7 are laid over the release's install disc one after another (`../tools/apply-update.sh`), as on a real Mac. Apple still serves them, at the addresses AppleDB lists; the oldest need `../tools/old-dmg.py` first, and 10.0.3 to 10.1.3, which are UFS, `../tools/ufs-read.py`. The discs are copies from archive.org, checked against the archive's own SHA-1. Missing are 10.0.1 and 10.0.2, which Apple serves no more, and 10.2.7, which was for new Macs alone. The last update of a release, and those of new Macs' own discs (10.3.7 and 10.4.6 on), also have the apps those Macs came with, such as iLife. Developer tools are those of one disc a release, shown in all its updates.

Apps that macOS does not come with (`scripts/rules/own-apps.ts`, "More from Apple" in the sidebar) go by their own versions: `../icons/<folder>/versions.json`, written as the releases' is, and `../icons/<folder>/<version>/`. The release filter leaves the section out; a release that did come with one (Xcode, on the developer discs of 10.3 to 10.6) still has it on its page. Xcode's betas are an app of their own, Xcode beta (`betas` in `own-apps.ts`): its versions have `"beta": true` in `versions.json`, which goes by the icon, so 12.2 RC 1 is one and 11.7 beta 1 and 27.1 beta 1, which had the release's, are not. To add a version, take its icon files with `../tools/xip-app.py`, which reads a `.xip` by HTTP range, so none of its gigabytes are stored, and checks them against Apple's signature; or copy them from its disk image. Then draw them with `../tools/extract-app.sh`. Xcode's come from Apple's own downloads, which need an account, and from archive.org where Apple no longer has them (8.0 beta 1 is an older kind of `.xip`, one gzip stream, which `xip-app.py` cannot read: unpack it from its start); 1.5, 2.0, 3.0 and 3.2 are the ones the system's discs had, and the others up to 4.2.1 are from Apple's own discs and disk images on archive.org, which has no 1.2, 2.1, 4.1 or others of that time. SF Symbols' are the packages it updates itself with, of which Apple serves only the newest: `../tools/sucatalog-pkg.py` takes the others from archive.org's record of Apple's Software Update. The two betas of 8, the name 27 had before its release, are from a copy of Apple's disk images on GitHub (`A-Randomm-User/macOS-save`), with Apple's signature checked. 1.0, 2.0 and the betas of 3 to 7 are Apple's disk images as the Wayback Machine kept them. Its betas of 3 to 6 are SF Symbols beta; those of 7 and 8 had the release's icon. iWork's (Keynote, Pages and Numbers, a folder each) are from its discs up to '09 and Apple's updates to them, as archive.org has them or Apple still serves them; an update without an icon has that of the version it updates. From 5.0.5, 4.0.5 and 2.0.5 on they are the App Store's packages (archive.org's `iwork-legacy`): `../tools/store-pkg.py` reads one only as far as its icon, and checks Apple's signature. Version 15, Creator Studio, is from archive.org's `iwork-creator-studio-15.*`. No copy of 16.0 for the Mac was found, so its icons are the pictures on its App Store pages (`"source": "app-store"`), with no dark or tinted looks; draw it again when there is one. iLife's (GarageBand, iMovie, iPhoto, iDVD and iWeb) are from its discs, '03 to '11, and Apple's updates to them, in the same way; from GarageBand 10, iMovie 10 and iPhoto 9.5 on they are the App Store's, from copies on archive.org whose signature was checked. iMovie 1 and 2 and iDVD 1 and 2 are older than iLife: iMovie 1.0, 1.0.1 and 2.1 are from their own CDs, iMovie 2.0.3, iDVD 1.0.1 and 2.0 from the restore discs of the Power Mac G4 of 2001, and iDVD 1.0.2 from a StuffIt archive. Those for Mac OS 9 (iMovie up to 2.0.3, iDVD 1) have only 32 px icons, in their resource forks, which macOS no longer draws right: they were decoded by hand (`"source": "icl8"`, in the Mac's 256 colours, where there was no fuller one). The few versions no disc had (iMovie 3.0.3, iPhoto 1.1.1) are those that came with the system. iMovie has had five identifiers, and was iMovie HD in 5 and 6: `was` in `own-apps.ts` makes the releases' two rows one. GarageBand 10.4.15 and iMovie 10.4.7 are App Store pictures, as Keynote 16.0 is. The professional apps (Final Cut Pro, Logic Pro, Aperture, Motion, Compressor and MainStage) are from Apple's updates, as Apple still serves them or archive.org keeps them (`sucatalog_*`, as the web archive's own files), from the discs of Final Cut Studio and Logic Studio, and from App Store packages and Apple's trials on archive.org, where signed with the signature checked. Final Cut Pro 1.2.1 is unpacked from its updater, whose archive is an Installer "Tome" (an LZ coder read from the installer's own code), and Logic Pro 6.4.3 from a StuffIt archive of Emagic's; both have 32 px icons only. The updates to Final Cut Pro 1.2.5 and 2.0.2 and to Motion 1.0.1 change the app in place and have no icon, and no disc of Final Cut Pro 2 or 3 or of Motion 1 was found. The newest of each but Aperture is its App Store picture. Copies of Final Cut Pro 12 and Logic Pro 12 on archive.org were not signed by Apple, Logic's with its program replaced: do not use them. The Creator Studio editions of these apps, which have icons of their own, are left out. Apple Configurator's are App Store copies on archive.org (`apple_configurator_collection`, `apple-configurator.app`), signed by Apple; 2.10 beta, the one beta found whose icon differs, is an app of its own, Apple Configurator beta. Remote Desktop's are from its discs (1.2, 2.0 and 3.0), Apple's updates (its 2.2 has no icon) and a copy of 3.9; its 3.10, and Transporter, TestFlight and Swift Playground, of which no older Mac copy was found, are App Store pictures. The years are AppleDB's, or the files' own where it has none. Run `../tools/share-copies.py` at the end, so that versions with the same icon store it once.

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
