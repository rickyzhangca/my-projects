// Which records of the manifests go on the site, and how.
import { NOT_FROM_BETAS } from "./not-from-betas.mjs";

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

export const keep = (record, version) =>
  !WIDGET_HOSTS.has(record.path) &&
  !NOT_FROM_BETAS[version.of]?.includes(record.bundleId);

/** Files under /System/Library/Templates/Data are copied to / when macOS installs; that path is shown. */
export const recordOf = (record) => ({
  ...record,
  path: record.path.replace(/^\/System\/Library\/Templates\/Data(?=\/)/, ""),
});

/** Mac OS X Server 1.x: "Server 1.0", where its key is "server-1.0". */
export const titleOf = (version) =>
  version.brand === "Mac OS X Server"
    ? { label: version.key.replace(/^server-/, ""), shortBrand: "Server" }
    : {};

// 10.12's updates carry these with the very same pixels, only tagged sRGB, not Generic RGB, at the
// Retina sizes, which draws them a little darker. 10.13 went back to the first files of some.
const RETAGGED = ["AddressBook", "Maps", "trash", "trash.full"];
const RETAGGED_UNTIL_10_13 = [
  "ARDForcedViewer",
  "DirectoryUtility",
  "PhotoBooth",
  "RemoteDesktopAgent",
  "ScriptEditor2",
  "Terminal",
  "TextEdit",
];
const updates = ["2", "3", "4", "5", "6"].map((n) => `10.12.${n}`);
const as10_12 = (ids, keys) =>
  ids.map((id) => [
    `com.apple.${id}`,
    Object.fromEntries(keys.map((key) => [key, "10.12"])),
  ]);

/** The same artwork, but placed or scaled a hair differently, which the comparison takes for a change. */
export const SAME_AS = {
  ...Object.fromEntries([
    ...as10_12(RETAGGED, updates),
    ...as10_12(RETAGGED_UNTIL_10_13, [...updates, "10.13-beta9"]),
  ]),
  // The full installers' lack the sizes over 256 px that the updates' have.
  "com.apple.macOS-Utilities": {
    "10.13.5-beta4": "10.13",
    "10.13.5": "10.13",
    "10.13.6": "10.13",
  },
  "com.apple.launchpad.launcher": { "10.7-dp3": "10.7-dp1" }, // 2 px lower
};
