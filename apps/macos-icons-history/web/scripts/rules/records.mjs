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

// Until 10.9's sixth preview the app that Switch Control Panel Editor took over from was still
// there beside it, with its identifier: once both are, the newer one is the app.
const isOldPanelEditor = (record, version) =>
  /^10\.9-dp[3-5]$/.test(version.key) &&
  record.path.endsWith("/Switch Control Editor.app");

// A PDF on 10.6's disc, with the system's PDF icon.
const ABOUT_XCODE = "com.apple.AboutXcode";

export const keep = (record, version) =>
  record.bundleId !== ABOUT_XCODE &&
  !WIDGET_HOSTS.has(record.path) &&
  !isOldPanelEditor(record, version) &&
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

/** The same artwork, but placed or scaled a hair differently, which the comparison takes for a change. */
export const SAME_AS = {
  // The full installers' lack the sizes over 256 px that the updates' have.
  "com.apple.macOS-Utilities": {
    "10.13.5-beta4": "10.13",
    "10.13.5": "10.13",
    "10.13.6": "10.13",
  },
  "com.apple.launchpad.launcher": { "10.7-dp3": "10.7-dp1" }, // 2 px lower
};
