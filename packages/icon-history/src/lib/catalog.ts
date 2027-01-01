// source: where the installer came from when not Apple's own servers. "verified": a copy whose apps
// all carry Apple's intact code signature; "unverified": a copy from before code signing (10.0–10.4),
// or one whose apps can't all be checked (10.5, from an installed system).
export type Version = {
  key: string;
  brand: string;
  shortBrand?: string; // where the full one is too long ("Server")
  name?: string; // its codename; a beta has one only when it had its own (Kodiak)
  version: string;
  build: string;
  year: number;
  source?: "verified" | "unverified";
  label?: string; // short name where the key isn't one ("DP3", "Public Beta")
  // A beta (a developer release or preview, a seed, a public beta): the key of the release it led
  // to. An app's history shows a beta only where its icon was a design of its own (releases.ts).
  of?: string;
  // An update to a release (27.2), or a beta of one: that release's key. An app's history shows it
  // only where it changed the icon (build/data/updates.mjs).
  updates?: string;
  // For one device alone (its identifier), so later releases are not measured against it.
  apart?: string;
};
type Image = { thumb: string };
export type Icon = Image & {
  mini: string; // 64 px, for the sidebar
  px: number;
  source: string;
  path: string;
  appVersion: string;
  variants: Record<string, Image>;
  from?: { version: string; build: string }; // set in columns merged from several builds
  device?: string; // the only kind of device that had it, by identifier; the pages do not say so
  origin?: string; // where it was found, when not on the installed system (Site.origins)
  group?: number; // its section in that release, where not its app's `groupThen`
  note?: string; // what its card adds about it
  whole?: true; // an Icon Composer icon whose layers the archive does not have
  bundleId?: string; // when it differs from its row's: the id the app had in that version
  design: number; // which of the app's designs it is; icons that look alike share one
  shipped?: true; // a beta's icon that its release first came with, though the latest update may not
  // (or an update's, where it is still the icon from before)
  began?: true; // a beta's icon that its release kept, and the first beta to have it
  since?: string; // the beta an update's icon was first in ("iOS 27.2 beta 4")
};
export type App = {
  id: string;
  bundleId: string;
  name: string; // as people read it (readable)
  raw?: string; // the bundle's own name
  slug: string; // its address on the site: /<slug>/
  path: string;
  icons: Record<string, Icon>;
  kind?: string; // what it is, when not an .app bundle (Site.kinds)
  // Its sections (indexes into Data.groups): in the whole archive, and among a release's apps.
  group: number;
  groupThen: number;
  parent?: string; // the app it goes under, by id: set by hand (a helper, a guide)
  versions?: Version[]; // its own, where its history goes by them and not by the releases (Xcode)
  aliases?: string[]; // earlier bundle identifiers of the same app (merged rows)
};
export type Data = {
  versions: Version[];
  apps: App[];
  groups: string[]; // the sidebar's sections, in order
  // Those over all releases, where they are not the groups: of which groups each is, and the app (id)
  // that heads a whole group in it.
  sections?: {
    name: string;
    groups: string[];
    under?: Record<string, string>;
  }[];
};

// Appearance styles, offered in an icon's detail view. The first six are the ones the system's Appearance
// settings offer; dark-v1 and the v4 pair are further variants IconServices renders whose role we
// could not pin down.
export const STYLES: { value: string; label: string; dark: boolean }[] = [
  { value: "light", label: "Light", dark: false },
  { value: "dark", label: "Dark", dark: true },
  { value: "clear-light", label: "Clear", dark: false },
  { value: "clear-dark", label: "Clear dark", dark: true },
  { value: "tinted-light", label: "Tinted", dark: false },
  { value: "tinted-dark", label: "Tinted dark", dark: true },
  { value: "tinted", label: "Tinted", dark: true }, // iOS 18's only one
  { value: "dark-v1", label: "Dark (variant 1)", dark: true },
  { value: "light-v4", label: "Light (variant 4)", dark: false },
  { value: "dark-v4", label: "Dark (variant 4)", dark: true },
];
export const styleOf = (v: string) =>
  STYLES.find((s) => s.value === v) ?? STYLES[0];
// The image for a style; icons without that variant (anything before Icon Composer) have one design.
export const imageFor = (icon: Icon, style: string): Image =>
  icon.variants?.[style] ?? icon;

export const SOURCE_LABEL: Record<string, string> = {
  iconservices: "Icon Composer",
  "assets.car": "Asset catalog",
  icns: ".icns",
  "app-store": "App Store picture",
};
