// Titles and URL slugs. Plain TypeScript with no imports, so both the site and the build (Node, which
// strips the types) use it: the data build writes each app's slug into icons.json.

// Releases. A version's short label: its key, where it has no other.
type Release = {
  key: string;
  brand: string;
  shortBrand?: string;
  name?: string;
  year: number;
  label?: string;
};
export const short = (v: Release) => v.label ?? v.key;
export const brandOf = (v: Release) => v.shortBrand ?? v.brand;
// The same in two parts, for a beta: the release it led to and its stage. "27.2 beta 1" → 27.2 and
// Beta 1; "DP1" → the stage alone.
export function stageOf(v: Release): { release: string; stage: string } {
  const [, release = "", stage] = /^(?:(\d[\d.]*) )?(.*)$/.exec(short(v)) ?? [];
  return { release, stage: stage[0].toUpperCase() + stage.slice(1) };
}
// "Mac OS X 10.3", "Rhapsody DR1", "macOS 27".
export const releaseTitle = (v: Release) => `${brandOf(v)} ${short(v)}`;
// A release's codename and year ("Cheetah, 2001"); the year alone for a beta without a codename of
// its own (Public Beta had one, Kodiak; the others go by their release's, or a stage name).
export const releaseNote = (v: Release) =>
  v.name ? `${v.name}, ${v.year}` : `${v.year}`;

// A page's title, the same in the static page and once the app runs.
export const yearSpan = (first: number, last: number) =>
  first === last ? `${first}` : `${first}–${last}`;
export const appTitle = (name: string, first: number, last: number) =>
  `${name} icon history, ${yearSpan(first, last)}`;
export const homeTitle = (site: string, first: number) =>
  `${site}: every Apple app icon since ${first}`;

// The app's address on the site, from its name ("System Settings" → system-settings). Names that
// come out the same get the end of their bundle ID ("reset-password-keyrecoveryassistant").
const slugOf = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/\+/g, " plus ")
    .toLowerCase()
    .replace(/['’!]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function slugsFor(
  apps: { id: string; name: string }[]
): Map<string, string> {
  const byName = new Map<string, string[]>();
  for (const a of apps) {
    const s = slugOf(a.name) || slugOf(a.id);
    byName.set(s, [...(byName.get(s) ?? []), a.id]);
  }
  const out = new Map<string, string>();
  const used = new Set<string>();
  for (const [s, ids] of byName) {
    for (const id of ids) {
      let slug =
        ids.length === 1
          ? s
          : `${s}-${slugOf(id.split(" @ ")[0].split(".").pop() ?? id)}`;
      for (let n = 2; used.has(slug); n++) slug = `${s}-${n}`;
      used.add(slug);
      out.set(id, slug);
    }
  }
  return out;
}
