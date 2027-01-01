// The columns of an app's history. Plain TypeScript, as releases.ts is, for the prerender too.
import { type Release, type Shipped, showsIn } from "./releases.ts";

/** What an app's history goes by: its own versions, or the releases it came with. */
export const versionsOf = <V extends Release>(
  a: { versions?: V[] },
  releases: V[]
) => a.versions ?? releases;

/** The releases an app's history shows, oldest first. */
export const columnsOf = <V extends Release>(a: Shipped, versions: V[]) =>
  versions.filter((_, i) => showsIn(a, versions, i));

/**
 * Where an app's history shows its icon of the release `key`: there, or for a beta left out of it,
 * at the nearest release before with that design, else the one after, else the one it led to; for
 * an update that changed nothing, at the last one before.
 */
export const shownAt = (
  a: Shipped & {
    icons: Record<string, { appVersion: string }>;
    versions?: (Release & { version: string })[];
  },
  releases: Release[],
  from: string
) => {
  // An app that goes by its own versions: the one that release came with.
  const versions: Release[] = versionsOf(a, releases);
  const came = a.icons[from]?.appVersion;
  const key = a.versions?.find((v) => v.version === came)?.key ?? from;
  const at = versions.findIndex((v) => v.key === key);
  if (at < 0 || showsIn(a, versions, at)) return versions[at]?.key;
  const same = (v: Release, i: number) =>
    showsIn(a, versions, i) && a.icons[v.key]?.design === a.icons[key]?.design;
  const before = versions.findLast((v, i) => i < at && same(v, i));
  const after = versions.find((v, i) => i > at && same(v, i));
  if (before ?? after) return (before ?? after)?.key;
  if (versions[at].updates === undefined) return versions[at].of;
  return versions.findLast(
    (v, i) => i < at && v.of === undefined && showsIn(a, versions, i)
  )?.key;
};
