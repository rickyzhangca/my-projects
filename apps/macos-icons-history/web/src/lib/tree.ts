import type { Version, App, Data } from "@/lib/catalog";
import { short } from "@/lib/names";
import { PARENT } from "@/lib/parents";
import { BETA_ONLY, isBetaOnly, latestRelease } from "@/lib/releases";
import { GROUPS, type Group, KINDS, PLACE } from "@/lib/sections";

// The app at the top of a kid's chain, when it is in the archive.
let BY_ID = new Map<string, App>();
const parentOf = (a: App): App | undefined => {
  let p = BY_ID.get(PARENT[a.id] ?? "");
  for (let i = 0; p && PARENT[p.id] && i < 4; i++)
    p = BY_ID.get(PARENT[p.id]) ?? p;
  return p;
};

// The newest release's apps first (its betas don't count), as such; with a `release` (the release filter's), every app by
// what it was in that release, where it lived then, the ones people open (Finder included) as "Apps".
const groupOf = (a: App, versions: Version[], release?: string): Group => {
  const up = parentOf(a);
  if (up) return groupOf(up, versions, release);
  const current = !release;
  const then = release ? a.icons[release] : undefined;
  const placed = PLACE[a.id];
  if (placed && (current || !placed.startsWith("Current"))) return placed;
  if (!current && placed === "Current apps") return "Apps";
  const now = a.icons[latestRelease(versions)?.key ?? ""];
  // Still shipping: the apps people open (where macOS keeps its apps, and Finder), and the rest
  // (helpers, agents, the apps inside other apps), shut until asked for.
  if (current && now)
    return isApp(now.path) ? "Current apps" : "Current others";
  if (a.kind === "widget") return "Dashboard Widgets";
  if (a.kind === "system") return "System Icons";
  if ((then ?? latestIcon(a, versions))?.origin) return "Installer & Recovery";
  const path = then?.path ?? a.path;
  const p = path.replace(
    /^\/System\/Cryptexes\/App(?=\/)|^\/Library\/Apple(?=\/System\/)/,
    ""
  ); // Safari's cryptex; Apple's /Library copy of system files
  if (
    /^(\/System)?\/Applications\/Utilities\/|^\/System\/Administration\/|^\/NextAdmin\//.test(
      p
    )
  )
    return "Utilities";
  if (/^(\/System)?\/Applications\//.test(p) || (!current && isApp(path)))
    return "Apps";
  if (
    /^(\/System)?\/Developer\/|^\/Library\/Application Support\/Shark\/|^\/usr\//.test(
      p
    )
  )
    return "Developer";
  if (/^\/System\/Library\//.test(p)) return "System";
  if (/^\/System\/Demos\/|^\/NextDeveloper\/Demos\//.test(p)) return "Demos";
  return "Other";
};

// An app someone opens: in /Applications or /System/Applications (Utilities included), among the
// utilities macOS keeps in CoreServices/Applications (Keychain Access, Archive Utility), or Finder;
// never one inside another app's bundle (Weather's menu bar extra, Finder's AirDrop).
const isApp = (path: string) => {
  const p = path.replace(/^\/System\/Cryptexes\/App(?=\/)/, "");
  if (/\.app\/.+\.app$/.test(p)) return false;
  return (
    /^(\/System)?\/Applications\/|^\/System\/Library\/CoreServices\/Applications\//.test(
      p
    ) || p === "/System/Library/CoreServices/Finder.app"
  );
};

// The newest icon an app has: what the sidebar shows for it.
export const latestIcon = (a: App, versions: Version[]) => {
  for (let i = versions.length - 1; i >= 0; i--)
    if (a.icons[versions[i].key]) return a.icons[versions[i].key];
  return undefined;
};
export const spanLabel = (a: App, versions: Version[]) => {
  const have = versions.filter((v) => a.icons[v.key]);
  if (!have.length) return "";
  const first = short(have[0]),
    last = short(have.at(-1)!);
  return first === last ? first : `${first} – ${last}`;
};

// An app with others named after it heads them: "iCloud" heads "iCloud Drive", "iCloud+" and
// "iCloudUserNotificationsd" (what follows the name is not a lowercase letter, so "Mail" would
// not head "Mailbox"). The shortest such name heads the family; the order stays the list's.
type Node = { app: App; kids: App[] };
function familiesOf(list: App[]): Node[] {
  const byLength = [...list].sort((a, b) => a.name.length - b.name.length);
  const head = new Map<App, App>();
  const inList = new Set(list);
  for (const a of list) {
    const p = parentOf(a);
    if (p && inList.has(p)) head.set(a, p);
  }
  for (const a of byLength) {
    if (head.has(a) || BY_ID.get(PARENT[a.id] ?? "")) continue;
    const p = byLength.find(
      (b) =>
        b !== a &&
        b.name.length >= 3 &&
        b.name.length < a.name.length &&
        a.name.startsWith(b.name) &&
        !/^[a-z]/.test(a.name.slice(b.name.length))
    );
    if (p) head.set(a, parentOf(p) ?? head.get(p) ?? p);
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

export type Section = { name: string; nodes: Node[] };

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
  return GROUPS.map((name) => ({
    name,
    nodes: familiesOf(
      data.apps.filter((a) => groupOf(a, data.versions) === name)
    ),
  })).filter((g) => g.nodes.length);
};

/**
 * The apps that shipped in one release (`key`), in sections by what they are (KINDS): what the
 * sidebar lists while its release filter is on.
 */
export const releaseTree = (data: Data, key: string): Section[] => {
  const apps = data.apps.filter((a) => a.icons[key]);
  return KINDS.map((name) => ({
    name,
    nodes: familiesOf(
      apps.filter((a) => groupOf(a, data.versions, key) === name)
    ),
  })).filter((g) => g.nodes.length);
};

// A match under an app keeps that app in sight, so it is seen where it belongs.
const keep = (tree: Section[], match: (a: App) => boolean) =>
  tree
    .map((g) => ({
      name: g.name,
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
