import type { Version, App, Data } from "./catalog.ts";
import { versionsOf } from "./columns.ts";
import { short } from "./names.ts";
import { BETA_ONLY, isBetaOnly } from "./releases.ts";

let BY_ID = new Map<string, App>();

// The sections are worked out by the data build (build/data/groups.mjs).
const groupOf = (a: App, release?: string) =>
  release ? (a.icons[release].group ?? a.groupThen) : a.group;

// The newest icon an app has: what the sidebar shows for it.
export const latestIcon = (a: App, releases: Version[]) => {
  const versions = versionsOf(a, releases);
  for (let i = versions.length - 1; i >= 0; i--)
    if (a.icons[versions[i].key]) return a.icons[versions[i].key];
  return undefined;
};
export const spanLabel = (a: App, releases: Version[]) => {
  const have = versionsOf(a, releases).filter((v) => a.icons[v.key]);
  if (!have.length) return "";
  const first = short(have[0]),
    last = short(have.at(-1)!);
  return first === last ? first : `${first} – ${last}`;
};

// An app with others named after it heads them: "iCloud" heads "iCloud Drive", "iCloud+" and
// "iCloudUserNotificationsd" (what follows the name is not a lowercase letter, so "Mail" would
// not head "Mailbox"). The shortest such name heads the family; the order stays the list's.
type Node = { app: App; kids: App[] };
function familiesOf(
  list: App[],
  parentOf = (a: App) => BY_ID.get(a.parent ?? "")
): Node[] {
  const byLength = [...list].sort((a, b) => a.name.length - b.name.length);
  const head = new Map<App, App>();
  const inList = new Set(list);
  for (const a of list) {
    const p = parentOf(a);
    if (p && inList.has(p)) head.set(a, p);
  }
  for (const a of byLength) {
    if (head.has(a) || parentOf(a)) continue;
    const p = byLength.find(
      (b) =>
        b !== a &&
        b.group === a.group &&
        b.name.length >= 3 &&
        b.name.length < a.name.length &&
        a.name.startsWith(b.name) &&
        !/^[a-z]/.test(a.name.slice(b.name.length))
    );
    const top = p && (parentOf(p) ?? head.get(p) ?? p);
    if (top && top !== a) head.set(a, top); // Reggie is under Reggie SE by hand
  }
  return list
    .filter((a) => !head.has(a))
    .map((a) => ({
      app: a,
      // In the order they first shipped: an app's history reads down its kids (the installers by
      // release, an app's guide after the app).
      kids: list
        .filter((k) => head.get(k) === a)
        .sort((x, y) => firstAt(x) - firstAt(y)),
    }));
}
// The release an app first shipped in, as an index into the versions (the order they are listed).
let ORDER = new Map<string, number>();
const firstAt = (a: App) =>
  Math.min(...Object.keys(a.icons).map((k) => ORDER.get(k) ?? Infinity));

export type Section = {
  name: string; // what it is folded by
  title?: string; // what its heading says, where not its name
  still?: number[]; // the groups of apps that still ship, among its own
  nodes: Node[];
};

/** Indexes a loaded archive for parentOf and firstAt. */
const indexArchive = (data: Data) => {
  BY_ID = new Map(data.apps.map((a) => [a.id, a]));
  ORDER = new Map(data.versions.map((v, i) => [v.key, i]));
};

/**
 * The sidebar's tree: sections, apps, and under an app the ones named after
 * it (iCloud Drive, iCloud+ under iCloud), always shown.
 */
export const buildTree = (data: Data): Section[] => {
  indexArchive(data);
  const still = data.groups.flatMap((g, i) =>
    g.startsWith("Current") ? i : []
  );
  const sections: NonNullable<Data["sections"]> =
    data.sections ?? data.groups.map((name) => ({ name, groups: [name] }));
  return sections
    .map(({ name, groups, under }) => ({
      // A release's section can be called the same, and is folded on its own.
      name: data.sections ? `all/${name}` : name,
      title: data.sections && name,
      still,
      nodes: familiesOf(
        data.apps.filter((a) => groups.includes(data.groups[a.group])),
        (a) => BY_ID.get(a.parent ?? under?.[data.groups[a.group]] ?? "")
      ),
    }))
    .filter((g) => g.nodes.length);
};

/**
 * The apps that shipped in one release (`key`), in sections by what they were then: what the
 * sidebar lists while its release filter is on.
 */
export const releaseTree = (data: Data, key: string): Section[] => {
  const apps = data.apps.filter((a) => a.icons[key]);
  return data.groups
    .map((name, i) => ({
      name,
      nodes: familiesOf(apps.filter((a) => groupOf(a, key) === i)),
    }))
    .filter((g) => g.nodes.length);
};

// A match under an app keeps that app in sight, so it is seen where it belongs.
const keep = (tree: Section[], match: (a: App) => boolean) =>
  tree
    .map((g) => ({
      ...g,
      nodes: g.nodes
        .map((n) => ({
          app: n.app,
          kids: n.kids.filter(match),
          hit: match(n.app),
        }))
        .filter((n) => n.hit || n.kids.length),
    }))
    .filter((g) => g.nodes.length);

/** The tree with only the apps a search matches (none filtered when empty). */
export const filterTree = (tree: Section[], query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return tree;
  const match = (a: App) =>
    a.name.toLowerCase().includes(q) ||
    (a.raw ?? "").toLowerCase().includes(q) ||
    a.bundleId.toLowerCase().includes(q) ||
    (a.aliases ?? []).some((b) => b.toLowerCase().includes(q)) ||
    a.path.toLowerCase().includes(q);
  return keep(tree, match);
};

/** What the sidebar lists under a release filter: that release's apps, those with an icon only betas had, or all. */
export const treeUnder = (data: Data, tree: Section[], filter: string) => {
  const { versions } = data;
  if (filter === BETA_ONLY.slug)
    return keep(tree, (a) =>
      versions.some((_, k) => isBetaOnly(a, versions, k))
    );
  return versions.some((v) => v.key === filter)
    ? releaseTree(data, filter)
    : tree;
};
