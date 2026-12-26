// Release pages: one for each release and beta, at /<slug>/, with every app that shipped in it, and
// which of them an app's history shows. Plain TypeScript importing only names.ts, like it, so the
// prerender (Node, which strips the types) writes the addresses, titles and notes the site shows.
import { releaseNote, releaseTitle, short } from "./names.ts";

type Release = {
  key: string;
  brand: string;
  name?: string;
  year: number;
  label?: string;
  of?: string;
  updates?: string;
  apart?: string;
};
type Shown = {
  design: number;
  thumb?: string;
  shipped?: boolean;
  began?: boolean;
};
type Shipped = { icons: Record<string, Shown> };

const slugPart = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/** Its address, by its full brand: "macos-26", "mac-os-x-10-5", "mac-os-x-server-1-0". */
export const releaseSlug = (v: Release) => slugPart(`${v.brand} ${short(v)}`);

export const releaseFor = <V extends Release>(versions: V[], slug: string) =>
  versions.find((v) => releaseSlug(v) === slug);

/** "macOS 26 app icons (Tahoe, 2025)": the page's title, in the static page and once the app runs. */
export const releasePageTitle = (v: Release) =>
  `${releaseTitle(v)} app icons (${releaseNote(v)})`;

/**
 * What the release or beta at `i` is measured against: for a beta, the one before it of the same
 * release; for a release, or its first beta, the release before, betas skipped, and
 * any for one device alone (`apart`), which may lack some of the apps.
 */
export const releaseBefore = <V extends Release>(versions: V[], i: number) => {
  const { of } = versions[i],
    earlier = versions.slice(0, i),
    release = earlier.findLast((v) => v.of === undefined && !v.apart);
  if (of === undefined) return release;
  return earlier.findLast((v) => v.of === of) ?? release;
};
/** The newest release, betas left out. */
export const latestRelease = <V extends Release>(versions: V[]) =>
  versions.findLast((v) => v.of === undefined);

/**
 * Whether an app's history shows the release at `i`. Every release has its place, shipped or not;
 * a beta only where the app's icon was new: the first with the icon it led to (`began`,
 * build/data/first-betas.mjs), or with a design tried out and dropped, unlike the one it led to
 * (`of`) and any before it. Not an old design a beta still had after an update to the release before
 * replaced it (Remote Desktop Message in 27 beta 1). An update to a release, and its betas, show only
 * where they changed the icon (build/data/updates.mjs).
 */
export const showsIn = (a: Shipped, versions: Release[], i: number) => {
  const v = versions[i];
  const icon = a.icons[v.key];
  if (icon?.began) return true;
  if (v.updates !== undefined) return !!icon && !icon.shipped;
  if (v.of === undefined) return true;
  if (!icon || icon.shipped) return false;
  const same = (k: string) => a.icons[k]?.design === icon.design;
  return !same(v.of) && !versions.slice(0, i).some((b) => same(b.key));
};
/**
 * Whether the release at `i` is a beta whose icon no release ever had: neither the one it led to (which
 * has come out), nor one before or since, by design or default picture (News in iOS 18.2 beta 1 went
 * back to 18's, but for the tinted one). What the page of such icons (BETA_ONLY) collects.
 */
export const isBetaOnly = (a: Shipped, versions: Release[], i: number) =>
  versions.some((v) => v.key === versions[i].of) &&
  !a.icons[versions[i].key]?.began &&
  showsIn(a, versions, i) &&
  !versions.some((v) => {
    const { design, thumb } = a.icons[versions[i].key];
    const icon = v.of === undefined ? a.icons[v.key] : undefined;
    return !!icon && (icon.design === design || icon.thumb === thumb);
  });
/** That page: its address (and its value in the release filter) and its name. */
export const BETA_ONLY = {
  slug: "only-in-betas",
  title: "Only in betas",
};
type InBeta<A, V> = { app: A; version: V };
/** Its icons, by the release their betas led to, the newest first; in one, by app, then by beta. */
export const betaOnlyIcons = <
  A extends Shipped & { name: string },
  V extends Release,
>(
  apps: A[],
  versions: V[]
) =>
  versions
    .filter((v) => v.of === undefined)
    .toReversed()
    .map((release) => ({
      release,
      icons: [...apps]
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap((app): InBeta<A, V>[] =>
          versions
            .filter(
              (v, i) => v.of === release.key && isBetaOnly(app, versions, i)
            )
            .map((version) => ({ app, version }))
        ),
    }))
    .filter((g) => g.icons.length);
/** "macOS 27 updates": what came after a release, together. */
export const updatesTitle = (v: Release) => `${releaseTitle(v)} updates`;
/** "macOS 27 betas": a release's betas together. */
export const betasTitle = (v: Release) => `${releaseTitle(v)} betas`;

/** The releases an app's history shows, oldest first. */
export const columnsOf = <V extends Release>(a: Shipped, versions: V[]) =>
  versions.filter((_, i) => showsIn(a, versions, i));

/**
 * Where an app's history shows its icon of the release `key`: there, or for a beta left out of it,
 * at the nearest release before with that design, else the one after, else the one it led to; for
 * an update that changed nothing, at the last one before.
 */
export const shownAt = (a: Shipped, versions: Release[], key: string) => {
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

/**
 * What an app's icon did in the release (or beta) at `i`, against the one before it
 * (releaseBefore): "new", not in it (first shipped, or back after a gap); "updated", unlike its icon
 * there; or nothing. The very first has nothing before it to differ from. A release's first beta that
 * still had an older design, which a later update to that release replaced, changed nothing; nor did
 * an update, or its beta, whose icon differs in its other styles alone.
 */
export type Change = "new" | "updated" | undefined;
export const changeIn = (
  a: Shipped,
  versions: Release[],
  i: number
): Change => {
  const icon = a.icons[versions[i].key],
    before = releaseBefore(versions, i);
  if (!icon || !before) return undefined;
  const { of = "", updates } = versions[i];
  // An app one device alone had by then (`apart`) is not new either, nor in an update one the release
  // had, or an update since: not every update's recoveryOS was read.
  const had = [
    before,
    ...versions
      .slice(0, i)
      .filter(
        (v, n) =>
          (v.apart && n >= versions.indexOf(before)) ||
          (updates !== undefined &&
            v.of === undefined &&
            [v.key, v.updates].includes(updates))
      )
      .toReversed(),
  ].find((v) => a.icons[v.key]);
  if (!had) return "new";
  const looks = [icon, a.icons[of]].some((o) => o && !o.shipped);
  if (updates !== undefined && !looks) return undefined;
  const same = (v: Release) => a.icons[v.key]?.design === icon.design;
  const kept =
    versions[i].of !== undefined &&
    before.of === undefined &&
    versions.slice(0, versions.indexOf(before)).some(same);
  return kept || same(had) ? undefined : "updated";
};

/** A release's icons in words: "157 icons, 12 new and 11 updated". */
export const releaseSummary = (
  count: number,
  fresh: number,
  redrawn: number
) => {
  const icons = `${count} ${count === 1 ? "icon" : "icons"}`;
  const parts = [
    fresh && `${fresh} new`,
    redrawn && `${redrawn} updated`,
  ].filter(Boolean);
  return parts.length ? `${icons}, ${parts.join(" and ")}` : icons;
};
