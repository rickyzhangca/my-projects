// Builds the site's data from the extracted icons.
//   ../icons/versions.json            [{ key, name, version, build, year }]
//   ../icons/<key>/manifest.jsonl     one record per app, written by tools/extract-icons
//   ../icons/<key>/*.webp             full-resolution lossless originals
// Writes public/data/icons.json, public/thumbs/<key>/<file>.webp (512 px, for the grid) and
// public/mini/<key>/<file>.webp (64 px, for the sidebar's 24–32 px icons at 2×).
// The lossless originals stay in ../icons, the archive: the site is built from its thumbnails.
// Each app gets its display name and URL slug here (src/lib/names.ts), as the site shows them.
import { readFile, mkdir, writeFile, access, rm } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { displayName, slugsFor } from "../src/lib/names.ts";
import { dropDuplicateRows } from "./build-data/dedupe.mjs";
import { looksSame } from "./build-data/look-alike.mjs";
import { mergeRenamedRows } from "./build-data/merge.mjs";
import { iconsDir, pub } from "./build-data/paths.mjs";

const THUMB = 512;
const MINI = 64;

const exists = (p) =>
  access(p).then(
    () => true,
    () => false
  );

// Hidden hosts of Notification Center widgets, not apps: their icons only label a widget, and
// some share an id with the real app (com.apple.stocks, com.apple.weather), whose row they'd join.
const WIDGET_HOSTS = new Set(
  [
    "Stocks", // 10.11–10.14
    "StocksWidget", // 10.15
    "NowPlayingWidgetContainer", // 10.13–10.15
    "Weather", // 10.11–10.15
    "ClimateProxy", // Weather's, 11–12
    "Clock", // 11–12
  ].map((n) => `/System/Library/CoreServices/${n}.app`)
);

const versions = JSON.parse(
  await readFile(path.join(iconsDir, "versions.json"), "utf8")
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
    .filter((r) => !WIDGET_HOSTS.has(r.path));
  await mkdir(path.join(pub, "thumbs", v.key), { recursive: true });
  await mkdir(path.join(pub, "mini", v.key), { recursive: true });
  let made = 0;
  // A bundle id normally names one app, but a few appear twice in one release (e.g. two
  // "iCloud Drive" bundles); those rows are told apart by path.
  const idCount = new Map();
  for (const r of records)
    if (r.icon) idCount.set(r.bundleId, (idCount.get(r.bundleId) ?? 0) + 1);
  // Files under /System/Library/Templates/Data are copied to / when macOS installs; show that path.
  for (const r of records)
    r.path = r.path.replace(/^\/System\/Library\/Templates\/Data(?=\/)/, "");
  // Thumbnails are named after their original and reused if present; delete public/thumbs after
  // re-extracting a version so none is stale.
  const thumbFor = async (file) => {
    const thumbName = file.replace(/\.(png|webp)$/, ".webp");
    const thumb = path.join(pub, "thumbs", v.key, thumbName);
    if (!(await exists(thumb))) {
      await sharp(path.join(iconsDir, v.key, file))
        // Never enlarged: a 48 px Rhapsody or 128 px Jaguar icon stays at its native size.
        .resize(THUMB, THUMB, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 90, alphaQuality: 100 })
        .toFile(thumb);
      made++;
    }
    return `thumbs/${v.key}/${thumbName}`;
  };
  // The sidebar's icon, small enough that all of them load at once (a few KB each); reused like thumbnails.
  const miniFor = async (file) => {
    const miniName = file.replace(/\.(png|webp)$/, ".webp");
    const mini = path.join(pub, "mini", v.key, miniName);
    if (!(await exists(mini))) {
      await sharp(path.join(iconsDir, v.key, file))
        .resize(MINI, MINI, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 90, alphaQuality: 100 })
        .toFile(mini);
    }
    return `mini/${v.key}/${miniName}`;
  };
  for (const r of records) {
    if (!r.icon) continue;
    const variants = {};
    for (const [name, file] of Object.entries(r.variants ?? {}))
      variants[name] = { thumb: await thumbFor(file) };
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
    if (r.special) app.kind = r.kind ?? "system"; // not an .app: "system" (the Trash) or "widget" (Dashboard)
    app.icons[v.key] = {
      thumb: await thumbFor(r.icon),
      mini: await miniFor(r.icon),
      variants,
      px: r.px,
      source: r.source,
      path: r.path,
      appVersion: r.version,
      ...(r.origin && { origin: r.origin }), // only on the installer's own system: "recovery" or "installer"
      ...(r.from && { from: r.from }), // merged columns: the build this icon came from
    };
    apps.set(key, app);
  }
  console.log(
    `${v.key}: ${records.filter((r) => r.icon).length} icons (${made} new thumbnails)`
  );
}

// The site used to link the originals in as public/full; a build would copy all of them.
await rm(path.join(pub, "full"), { force: true });

mergeRenamedRows(apps, shipped);
await dropDuplicateRows(apps);

// Mark icons that look the same as the app's icon in the release just before (`same: true`), so the
// grid can merge their cells (look-alike.mjs says what counts as the same).
let unchanged = 0;
for (const a of apps.values())
  for (let i = 1; i < shipped.length; i++) {
    const prev = a.icons[shipped[i - 1].key],
      icon = a.icons[shipped[i].key];
    if (prev && icon && (await looksSame(prev, icon))) {
      icon.same = true;
      unchanged++;
    }
  }
console.log(`${unchanged} icons unchanged from the release before`);

for (const a of apps.values()) {
  delete a.names;
  a.raw = a.name; // the bundle's own name, still searchable
  a.name = displayName(a.id, a.raw);
}
const sorted = [...apps.values()].sort((a, b) => a.name.localeCompare(b.name));
const slugs = slugsFor(sorted);
for (const a of sorted) a.slug = slugs.get(a.id);
await mkdir(path.join(pub, "data"), { recursive: true });
await writeFile(
  path.join(pub, "data", "icons.json"),
  JSON.stringify({ versions: shipped, apps: sorted })
);
console.log(`${sorted.length} apps across ${shipped.length} versions`);
