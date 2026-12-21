// Release pages: one for each release, at /<slug>/, with every app that shipped in it. Plain
// TypeScript importing only names.ts, like it, so the prerender (Node, which strips the types)
// writes the same addresses, titles and notes the site shows.
import { releaseNote, releaseTitle, short } from "./names.ts";

type Release = {
  key: string;
  brand: string;
  name: string;
  year: number;
  label?: string;
};
type Shipped = { icons: Record<string, { same?: boolean }> };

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
 * What an app's icon did in the release at `i`: "new", not in the release before (first shipped, or
 * back after a gap); "updated", unlike its icon in the release before; or nothing. The first
 * release has nothing before it to differ from.
 */
export type Change = "new" | "updated" | undefined;
export const changeIn = (
  a: Shipped,
  versions: Release[],
  i: number
): Change => {
  const icon = a.icons[versions[i].key];
  if (!icon || i === 0) return undefined;
  if (!a.icons[versions[i - 1].key]) return "new";
  return icon.same ? undefined : "updated";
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
