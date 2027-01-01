// The apps the system does not come with, whose history goes by their own versions (Xcode 27), not by
// the system's: `ownApps` in icon-history.config.mjs, [{ folder, id, group }]. Of each the archive has
//   ../icons/<folder>/versions.json      its versions, as the archive's own versions.json has releases
//   ../icons/<folder>/<key>/             a version's icon, as a release's folder has its apps'
// On the site a version's key is "<folder>-<key>" ("xcode-27"), as an app can have a version called
// as a release is. One that some releases did come with (Xcode, on the discs of 10.3 to 10.6) is one
// app: `id` is that row's, which keeps its icons of those releases for their pages.
// Rows of other identifiers that are it too (iMovie HD) are in `was`.
// Where its betas are an app beside it, with an icon of their own (Xcode-beta.app), the rule names that
// one's id as `betas`, and versions.json has `beta` on the versions that are it. They go by the same
// majors: the first beta the archive has of each, and the later ones that changed the icon.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { iconsDir } from "./paths.mjs";

/** The betas as an app's own versions: each major's first as its release, the rest as updates to it. */
const asApp = (betas) => {
  const firsts = new Map();
  return betas.map(({ of, updates, ...v }) => {
    const major = updates ?? of;
    const first = firsts.get(major);
    if (!first) firsts.set(major, v.key);
    return first ? { ...v, updates: first } : v;
  });
};

/** An own app's rule as one app, or as two with its `betas`. */
const split = ({ betas, versions, ...rule }) => {
  const all = Map.groupBy(versions, (v) => !!v.beta);
  const listOf = (isBeta) =>
    (all.get(isBeta) ?? []).map(({ beta: _, ...v }) => v);
  if (!betas) return [{ ...rule, versions }];
  return [
    // A beta that is left here (a release candidate) is the release's own icon, or shows if it is not.
    { ...rule, apart: true, versions: listOf(false) },
    { ...rule, apart: true, id: betas, versions: asApp(listOf(true)) },
  ];
};

/** Each own app's rule, with its `versions`, keyed as the site has them. */
export const ownVersions = async (rules = []) => {
  const read = await Promise.all(
    rules.map(async (rule) => {
      const file = path.join(iconsDir, rule.folder, "versions.json");
      const versions = JSON.parse(await readFile(file, "utf8"));
      const keyed = (key) => key && `${rule.folder}-${key}`;
      return {
        ...rule,
        versions: versions.map((v) => ({
          ...v,
          folder: `${rule.folder}/${v.key}`,
          key: keyed(v.key),
          label: v.label ?? v.key,
          ...(v.of && { of: keyed(v.of) }),
          ...(v.updates && { updates: keyed(v.updates) }),
        })),
      };
    })
  );
  return read.flatMap(split);
};

/** One row of all the identifiers the app had: the newest version's is its own, an icon keeps the one it had. */
export const joinRows = (rows, id, newest) => {
  const last = rows.find((row) => row.icons[newest]) ?? rows.at(-1);
  const app = { ...last, id, icons: {} };
  for (const row of rows)
    for (const [key, icon] of Object.entries(row.icons))
      app.icons[key] =
        row.bundleId === app.bundleId
          ? icon
          : { ...icon, bundleId: row.bundleId };
  const aliases = rows.map((r) => r.bundleId).toReversed();
  app.aliases = [...new Set(aliases)].filter((b) => b !== app.bundleId);
  return app;
};

/** The `apps`' row of `id`, with the icons of the rows it was `was`, which go: the releases had it under other names. */
const withRows = (apps, id, was) => {
  const row = apps.get(id);
  for (const other of was.map((o) => apps.get(o))) {
    for (const [key, icon] of Object.entries(other.icons))
      row.icons[key] ??= { bundleId: other.bundleId, ...icon };
    row.aliases = [...new Set([...(row.aliases ?? []), other.bundleId])];
    for (const kid of apps.values())
      if (kid.parent === other.id) kid.parent = id;
    apps.delete(other.id);
  }
  return row;
};

/** Puts an own app among the `apps`, once those are in their sections (groups.mjs), in its own. */
export const addOwnApp = (apps, { app, group, was = [], versions }, groups) => {
  const at = groups.indexOf(group);
  if (at < 0) throw new Error(`${app.id}: no section "${group}"`);
  const row = withRows(apps, app.id, was);
  const icons = { ...app.icons };
  const aliases = new Set([...(app.aliases ?? []), ...(row?.aliases ?? [])]);
  if (row && row.bundleId !== app.bundleId) aliases.add(row.bundleId);
  for (const [key, icon] of Object.entries(row?.icons ?? {}))
    icons[key] = { bundleId: row.bundleId, ...icon };
  apps.set(app.id, {
    ...app,
    group: at,
    groupThen: row?.groupThen ?? at,
    icons,
    versions,
    ...(aliases.size ? { aliases: [...aliases] } : { aliases: undefined }),
  });
  for (const kid of apps.values()) if (kid.parent === app.id) kid.group = at;
};
