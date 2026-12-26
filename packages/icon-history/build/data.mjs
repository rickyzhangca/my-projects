// Builds a site's data from the extracted icons; run in the site's folder. Its own rules are `data`
// in its icon-history.config.mjs:
//   keep(record, version)    whether a manifest's record goes on the site
//   recordOf(record)         the record as the site shows it. It can add a `note` for the icon's card,
//                            and a `place` for groupOf to go by, which the site does not get
//   displayName(id, name)    the name it is shown under
//   sameAs                   designs to take as one (designs.mjs)
//   repeats                  ids left out: their icon only repeats their app's
//   titleOf(version)         a release's `label` and `shortBrand`, where it needs them
//   apart                    ids never taken for an app of the same name (merge.mjs)
//   groups, groupOf, parents the sidebar (groups.mjs)
// Paths are from the site's folder.
//   ../icons/versions.json            [{ key, brand, name, version, build, year, of? }], oldest
//                                     first; a beta's `of` is the key of the release it led to,
//                                     a release's `first` its first build, or several builds
//                                     only compared with (first-builds.mjs),
//                                     an update's (and its betas') `updates` the key of the
//                                     release it is to (updates.mjs),
//                                     and any `sameAs` or `sizedAs` the release its icons are, or
//                                     are as small as (designs.mjs); `gaps` for one that
//                                     lacks some of the apps (fill-gaps.mjs)
//   ../icons/<key>/manifest.jsonl     one record per app, written by tools/extract-icons
//   ../icons/<key>/*.webp             full-resolution lossless originals
// Writes public/data/icons.json, public/thumbs (512 px, for the grid) and public/mini (64 px, for
// the sidebar's 24–32 px icons at 2×), each picture once (publish-images.mjs), from a cache of every
// release's in ../work/images/<thumbs|mini>/<key>/<file>.webp.
// The lossless originals stay in ../icons, the archive: the site is built from its thumbnails.
// Each app gets its display name and URL slug here (displayName, and slugsFor in src/lib/names.ts), as the site shows them.
import { readFile, mkdir, writeFile, access, rm } from "node:fs/promises";
import path from "node:path";

import { releaseTitle, slugsFor } from "../src/lib/names.ts";
import { data as rules } from "./config.mjs";
import { dropDuplicateRows } from "./data/dedupe.mjs";
import { markDefaultLooks } from "./data/default-look.mjs";
import { numberDesigns } from "./data/designs.mjs";
import { fillGaps } from "./data/fill-gaps.mjs";
import { settleFirstBuilds, withFirstBuilds } from "./data/first-builds.mjs";
import { placeApps } from "./data/groups.mjs";
import { layerSources, publishLayers } from "./data/layers.mjs";
import { mergeRenamedRows } from "./data/merge.mjs";
import { iconsDir, pub } from "./data/paths.mjs";
import { picturesOf } from "./data/pictures.mjs";
import { publishImages } from "./data/publish-images.mjs";
import { markUpdates } from "./data/updates.mjs";

const exists = (p) =>
  access(p).then(
    () => true,
    () => false
  );

const versions = withFirstBuilds(
  JSON.parse(await readFile(path.join(iconsDir, "versions.json"), "utf8"))
);
const apps = new Map(); // bundleId -> { bundleId, name, icons: { [versionKey]: {...} } }
const shipped = [];

for (const v of versions) {
  const manifest = path.join(iconsDir, v.key, "manifest.jsonl");
  if (!(await exists(manifest))) continue;
  shipped.push(v);
  const records = (await readFile(manifest, "utf8"))
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((r) => rules.keep(r, v))
    .map((r) => rules.recordOf(r));
  // A bundle id normally names one app, but a few appear twice in one release (e.g. two
  // "iCloud Drive" bundles); those rows are told apart by path.
  const idCount = new Map();
  for (const r of records)
    if (r.icon) idCount.set(r.bundleId, (idCount.get(r.bundleId) ?? 0) + 1);
  const pictures = picturesOf(v.key);
  for (const r of records) {
    if (!r.icon) continue;
    const variants = {};
    for (const [name, file] of Object.entries(r.variants ?? {}))
      variants[name] = { thumb: await pictures.thumbFor(file, r) };
    const key =
      idCount.get(r.bundleId) > 1 ? `${r.bundleId} @ ${r.path}` : r.bundleId;
    const app = apps.get(key) ?? {
      id: key,
      bundleId: r.bundleId,
      name: r.name,
      icons: {},
    };
    app.name = r.name; // newest name and location win (versions are listed oldest first)
    (app.names ??= new Set()).add(r.name.toLowerCase());
    app.path = r.path;
    // Not an .app: "system" (the Trash) or "widget" (Dashboard); the newest release tells, as
    // Launchpad was a part of the Dock before it was an app.
    if (r.special) app.kind = r.kind ?? "system";
    else delete app.kind;
    app.icons[v.key] = {
      thumb: await pictures.thumbFor(r.icon, r),
      mini: await pictures.miniFor(r.icon, r),
      variants,
      px: r.px,
      source: r.source,
      path: r.path,
      appVersion: r.version,
      ...(r.origin && { origin: r.origin }), // only on the installer's own system: "recovery" or "installer"
      ...(r.note && { note: r.note }),
      ...(r.place && { place: r.place }), // until its app is in its section (groups.mjs)
      ...(r.from && { from: r.from }), // merged columns: the build this icon came from
    };
    apps.set(key, app);
  }
  console.log(
    `${v.key}: ${records.filter((r) => r.icon).length} icons (${pictures.made} new thumbnails)`
  );
}

// The site used to link the originals in as public/full; a build would copy all of them.
await rm(path.join(pub, "full"), { force: true });

mergeRenamedRows(apps, shipped, rules.apart);
await dropDuplicateRows(apps);
for (const id of rules.repeats)
  if (!apps.delete(id)) console.warn(`repeats: no ${id} in the archive`);

// Number each app's designs, so the site can merge the releases that kept one and show only the
// betas whose icon was a design of its own.
const changes = await numberDesigns(apps, shipped);
console.log(`${changes} icons changed from the one just before`);
console.log(`${fillGaps(apps, shipped)} icons taken from their neighbours`);
await markDefaultLooks(apps, shipped);
const updated = await markUpdates(apps, shipped, (v) =>
  releaseTitle({ ...v, ...rules.titleOf(v) })
);
if (updated.length) console.log(`changed by an update: ${updated.join(", ")}`);
const shown = settleFirstBuilds(apps, shipped).map((v) => ({
  ...v,
  ...rules.titleOf(v),
}));
placeApps(apps, shown, rules);

for (const a of apps.values()) {
  delete a.names;
  a.raw = a.name; // the bundle's own name, still searchable
  a.name = rules.displayName(a.id, a.raw);
}
const sorted = [...apps.values()].sort((a, b) => a.name.localeCompare(b.name));
const slugs = slugsFor(sorted);
for (const a of sorted) a.slug = slugs.get(a.id);
const layered = layerSources(sorted, shown); // read before the pictures get their addresses
await publishImages(sorted);
await mkdir(path.join(pub, "data"), { recursive: true });
await publishLayers(layered);
await writeFile(
  path.join(pub, "data", "icons.json"),
  JSON.stringify({ versions: shown, groups: rules.groups, apps: sorted })
);
console.log(`${sorted.length} apps across ${shown.length} versions`);
