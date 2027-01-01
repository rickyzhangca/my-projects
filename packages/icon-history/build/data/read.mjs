// Reads the archive's manifests and makes the pictures of their icons: the apps, by id, each with its
// icon in every release.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { data as rules } from "../config.mjs";
import { joinRows } from "./own-apps.mjs";
import { iconsDir } from "./paths.mjs";
import { makePictures } from "./pictures.mjs";

const manifestOf = async (key) => {
  const text = await readFile(
    path.join(iconsDir, key, "manifest.jsonl"),
    "utf8"
  ).catch((error) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });
  return text
    ?.split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
};

/**
 * A release's records, each with the folder (`key`) it is in. Those of a build for one device alone
 * (`also`: [{ key, device }]) are added where the release's own lacks the app.
 */
const recordsOf = async (v) => {
  const folder = v.folder ?? v.key;
  const own = await manifestOf(folder);
  if (!own) return undefined;
  const all = own.map((r) => ({ ...r, key: folder }));
  const has = new Set(own.filter((r) => r.icon).map((r) => r.bundleId));
  for (const { device, key } of v.also ?? []) {
    const more = await manifestOf(key);
    if (!more) throw new Error(`${v.key}: no icons/${key}, one of its builds`);
    for (const r of more)
      if (r.icon && !has.has(r.bundleId)) all.push({ ...r, device, key });
  }
  return all
    .filter((r) => rules.keep(r, v))
    .map(({ device, key, ...r }) => ({
      ...rules.recordOf(r),
      device: device ?? v.devices?.[path.basename(r.path)],
      key,
    }))
    .filter((r) => r.icon);
};

/** The icons of a build that have a copy without their color profile, to compare (look-alike.mjs). */
const untaggedIn = async (key) =>
  new Set(await readdir(path.join(iconsDir, key, "untagged")).catch(() => []));

const fileOf = (r, name) => `${r.key}/${name}`;

/** Every picture the records call for. */
const wantedBy = (records) =>
  records.flatMap((r) => [
    { file: fileOf(r, r.icon), folder: "thumbs", square: r.square },
    { file: fileOf(r, r.icon), folder: "mini", square: r.square },
    ...Object.values(r.variants ?? {}).map((name) => ({
      file: fileOf(r, name),
      folder: "thumbs",
      square: r.square,
    })),
  ]);

const iconOf = (r, pictureOf) => ({
  thumb: pictureOf("thumbs", fileOf(r, r.icon), r.square),
  mini: pictureOf("mini", fileOf(r, r.icon), r.square),
  variants: Object.fromEntries(
    Object.entries(r.variants ?? {}).map(([look, name]) => [
      look,
      { thumb: pictureOf("thumbs", fileOf(r, name), r.square) },
    ])
  ),
  px: r.px,
  source: r.source,
  path: r.path,
  appVersion: r.version,
  original: fileOf(r, r.icon), // until its layers are found (layers.mjs)
  ...(r.untagged && { untagged: r.untagged }), // likewise
  ...(r.device && { device: r.device }), // the only kind that has the app
  ...(r.origin && { origin: r.origin }), // only on the installer's own system: "recovery" or "installer"
  ...(r.note && { note: r.note }),
  ...(r.place && { place: r.place }), // until its app is in its section (groups.mjs)
  ...(r.from && { from: r.from }), // merged columns: the build this icon came from
});

const addRelease = (apps, v, records, pictureOf) => {
  // A bundle id normally names one app, but a few appear twice in one release (e.g. two
  // "iCloud Drive" bundles); those rows are told apart by path.
  const idCount = new Map();
  for (const r of records)
    idCount.set(r.bundleId, (idCount.get(r.bundleId) ?? 0) + 1);
  for (const r of records) {
    const id =
      idCount.get(r.bundleId) > 1 ? `${r.bundleId} @ ${r.path}` : r.bundleId;
    const app = apps.get(id) ?? {
      id,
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
    app.icons[v.key] = iconOf(r, pictureOf);
    apps.set(id, app);
  }
};

/** Extracted, but in no release: a second build kept for the record, or one versions.json forgot. */
const unlisted = async (versions, own) => {
  const listed = new Set([
    ...versions.flatMap((v) => [v.key, ...(v.also ?? []).map((b) => b.key)]),
    ...own.map((o) => o.folder),
  ]);
  const folders = await readdir(iconsDir, { withFileTypes: true });
  return folders
    .filter((f) => f.isDirectory() && !listed.has(f.name))
    .map((f) => f.name);
};

/** The versions the archive has, each with its records. */
const readVersions = async (versions) => {
  const read = [];
  for (const v of versions) {
    const folder = v.folder ?? v.key;
    const records = await recordsOf(v);
    if (records) {
      const untagged = await untaggedIn(folder);
      for (const r of records)
        if (r.key === folder && untagged.has(r.icon))
          r.untagged = path.join(iconsDir, r.key, "untagged", r.icon);
      read.push([v, records]);
    } else console.warn(`${v.key}: listed, but not extracted`);
  }
  return read;
};

/**
 * The `apps` of `versions`, and those of the versions the archive has (`shipped`); and `own`'s
 * (own-apps.mjs), each as its `app` and the `versions` of it the archive has.
 */
export const readArchive = async (versions, own = []) => {
  const read = await readVersions(versions);
  const ownRead = [];
  for (const o of own) ownRead.push(await readVersions(o.versions));
  const { made, pictureOf } = await makePictures(
    [...read, ...ownRead.flat()].flatMap(([, records]) => wantedBy(records))
  );
  const appsOf = (list) => {
    const apps = new Map(); // id -> { id, bundleId, name, icons: { [versionKey]: {...} } }
    for (const [v, records] of list) addRelease(apps, v, records, pictureOf);
    return apps;
  };
  const apps = appsOf(read);
  const others = await unlisted(versions, own);
  const icons = read.reduce((n, [, records]) => n + records.length, 0);
  console.log(
    `${icons} icons in ${read.length} releases (${made} new pictures)`
  );
  if (others.length)
    console.log(`extracted, but on no page: ${others.join(", ")}`);
  return {
    apps,
    shipped: read.map(([v]) => v),
    own: own.map((o, i) => ({
      ...o,
      app: joinRows(
        [...appsOf(ownRead[i]).values()],
        o.id,
        o.versions.at(-1).key
      ),
      versions: ownRead[i].map(([v]) => v),
    })),
  };
};
