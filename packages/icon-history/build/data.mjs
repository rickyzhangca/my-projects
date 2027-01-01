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
//   sections                 the sidebar over all releases, where not one section a group
//   ownApps                  apps that go by their own versions (own-apps.mjs)
// Paths are from the site's folder.
//   ../icons/versions.json            [{ key, brand, name, version, build, year, of? }], oldest
//                                     first; a beta's `of` is the key of the release it led to,
//                                     a release's `first` its first build, or several builds
//                                     only compared with (first-builds.mjs),
//                                     an update's (and its betas') `updates` the key of the
//                                     release it is to (updates.mjs),
//                                     and any `sameAs` or `sizedAs` the release its icons are, or
//                                     are as small as (designs.mjs); `gaps` for one that
//                                     lacks some of the apps (fill-gaps.mjs); `also` the builds of
//                                     it for one device alone, [{ key, device }], whose own apps
//                                     are added to it, and `devices` those already in its folder
//                                     ({ "<app>.app": device }): their icons say so (`device`), in
//                                     the data alone
//   ../icons/<key>/manifest.jsonl     one record per app, written by tools/extract-icons
//   ../icons/<key>/*.webp             full-resolution lossless originals
//   ../icons/<key>/untagged/*.webp    thumbnails without their color profile, of those that have
//                                     one other than sRGB: only to compare (look-alike.mjs)
// Writes public/data/icons.json, public/thumbs (512 px, for the grid) and public/mini (64 px, for
// the sidebar's 24–32 px icons at 2×), each picture once (publish-images.mjs), from a cache in
// ../work/pictures (pictures.mjs, memo.mjs): only what is new in the archive is read and drawn.
// The lossless originals stay in ../icons, the archive: the site is built from its thumbnails.
// Each app gets its display name and URL slug here (displayName, and slugsFor in src/lib/names.ts), as the site shows them.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { releaseTitle, slugsFor } from "../src/lib/names.ts";
import { data as rules } from "./config.mjs";
import { dropDuplicateRows } from "./data/dedupe.mjs";
import { markDefaultLooks } from "./data/default-look.mjs";
import { numberDesigns } from "./data/designs.mjs";
import { fillGaps } from "./data/fill-gaps.mjs";
import { markFirstBetas } from "./data/first-betas.mjs";
import { settleFirstBuilds, withFirstBuilds } from "./data/first-builds.mjs";
import { checkSections, placeApps } from "./data/groups.mjs";
import { layerSources, publishLayers } from "./data/layers.mjs";
import { saveMemo } from "./data/memo.mjs";
import { mergeRenamedRows } from "./data/merge.mjs";
import { addOwnApp, ownVersions } from "./data/own-apps.mjs";
import { iconsDir, pub } from "./data/paths.mjs";
import { publishImages } from "./data/publish-images.mjs";
import { readArchive } from "./data/read.mjs";
import { changesBetween } from "./data/report.mjs";
import { markUpdates } from "./data/updates.mjs";

const versions = withFirstBuilds(
  JSON.parse(await readFile(path.join(iconsDir, "versions.json"), "utf8"))
);
const { apps, own, shipped } = await readArchive(
  versions,
  await ownVersions(rules.ownApps)
);

mergeRenamedRows(apps, shipped, rules.apart);
await dropDuplicateRows(apps);
for (const id of rules.repeats)
  if (!apps.delete(id)) console.warn(`repeats: no ${id} in the archive`);

// Number each app's designs, so the site can merge the releases that kept one and show only the
// betas whose icon was a design of its own.
const settle = async (some, list, { apart } = {}) => {
  const changes = await numberDesigns(some, list);
  console.log(`${changes} icons changed from the one just before`);
  console.log(`${fillGaps(some, list)} icons taken from their neighbours`);
  await markDefaultLooks(some, list);
  const updated = await markUpdates(some, list, (v) =>
    releaseTitle({ ...v, ...rules.titleOf(v) })
  );
  // With its betas an app of their own, an icon begins in the release.
  if (!apart) await markFirstBetas(some, list);
  if (updated.length)
    console.log(`changed by an update: ${updated.join(", ")}`);
  return settleFirstBuilds(some, list).map((v) => ({
    ...v,
    ...rules.titleOf(v),
  }));
};
const shown = await settle(apps, shipped);
placeApps(apps, shown, rules);
for (const o of own) {
  const list = await settle(new Map([[o.id, o.app]]), o.versions, o);
  addOwnApp(apps, { ...o, versions: list }, rules.groups);
}

for (const a of apps.values()) {
  delete a.names;
  a.raw = a.name; // the bundle's own name, still searchable
  a.name = rules.displayName(a.id, a.raw);
}
const sorted = [...apps.values()].sort((a, b) => a.name.localeCompare(b.name));
const slugs = slugsFor(sorted);
for (const a of sorted) a.slug = slugs.get(a.id);
const layered = layerSources(sorted, [
  ...shown,
  ...sorted.flatMap((a) => a.versions ?? []),
]); // read before the pictures get their addresses
await publishImages(sorted);
await mkdir(path.join(pub, "data"), { recursive: true });
await publishLayers(layered);
const file = path.join(pub, "data", "icons.json");
const was = await readFile(file, "utf8").catch(() => undefined);
const now = JSON.stringify({
  versions: shown,
  groups: rules.groups,
  sections: checkSections(rules),
  apps: sorted,
});
await writeFile(file, now);
await saveMemo();
console.log(`${sorted.length} apps across ${shown.length} versions`);
if (was) {
  const differences = changesBetween(JSON.parse(was), JSON.parse(now));
  console.log(
    differences.length
      ? `since the last build:\n${differences.join("\n")}`
      : "the same as the last build's"
  );
}
