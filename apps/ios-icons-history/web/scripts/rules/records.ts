// The manifests' records (tools/extract-icons.m) as the site shows them.
interface Entry {
  dated?: boolean;
  home: boolean;
  source: string | null;
}

/** An icon in a file of its own goes by its format: its name differs with every release. */
const formatOf = (source: string | null) =>
  source?.endsWith(".png") === true ? "png" : source;

export const recordOf = <Record extends Entry>(record: Record) => ({
  ...record,
  note: record.dated === true ? "The date is drawn as iOS did" : undefined,
  place: record.home ? "home" : undefined,
  source: formatOf(record.source),
});

/** Photo Booth was only ever an iPad's; one beta was read from an iPad. */
export const keep = (record: { bundleId: string }) =>
  record.bundleId !== "com.apple.Photo-Booth";

/**
 * iOS 10 kept these as iOS 9 had them, pixel for pixel at 120 px: 9.0's icons are that size, 10's
 * are 180, and a fine drawing does not look alike at both.
 */
const KEPT_IN_10 = [
  "com.apple.Bridge",
  "com.apple.Diagnostics",
  "com.apple.Fitness",
  "com.apple.Music",
  "com.apple.Passbook",
  "com.apple.Preferences",
  "com.apple.ServerDocuments",
  "com.apple.VoiceMemos",
  "com.apple.calculator",
  "com.apple.camera",
  "com.apple.compass",
  "com.apple.facetime",
  "com.apple.iBooks",
  "com.apple.mobileme.fmip1",
  "com.apple.mobilenotes",
  "com.apple.mobilesafari",
  "com.apple.mobileslideshow",
  "com.apple.podcasts",
  "com.apple.stocks",
  "com.apple.tips",
  "com.apple.videos",
  "com.apple.weather",
];

/**
 * Icons that did not change, though the releases have them at different sizes (13 beta 1's are
 * small): an app -> the version -> the earlier version whose design it is.
 */
export const SAME_AS = {
  ...Object.fromEntries(KEPT_IN_10.map((id) => [id, { "10.0-beta1": "9.0" }])),
  // At 120 px, which both have, Maps is the same to the pixel and the two stores but for their edges.
  "com.apple.Maps": { "8.3-beta2": "8.0" },
  "com.apple.AppStore": { "10.0-beta1": "9.0", "8.3-beta2": "8.0" },
  "com.apple.MobileStore": { "8.3-beta2": "8.0" },
  "com.apple.BarcodeScanner": { "13.0-beta2": "13.0-beta1" },
  "com.apple.appleseed.FeedbackAssistant": { "13.0-beta2": "13.0-beta1" },
  "com.apple.findmy": { "13.0-beta2": "13.0-beta1" },
  // Drawn the same (tools/calendar-date.h), at 120 px and then at 180, as in one beta of 9.3.
  "com.apple.mobilecal": {
    "10.0-beta1": "9.0",
    "9.3-beta4": "9.0",
    "9.3-beta5": "9.0",
  },
  "com.apple.measure": { "13.0-beta1": "12.0" },
  // An iPad's until then, at 144 px; the smaller sizes both have are the same.
  "com.apple.mobilemail": {
    "10.0-beta1": "9.0",
    "9.0-beta5": "9.0-beta4",
  },
  "com.apple.news": { "13.0-beta2": "13.0-beta1" },
  "com.apple.reminders": { "13.0-beta2": "13.0-beta1" },
  "com.apple.siri": { "10.0-beta1": "9.0", "13.0-beta1": "12.0" },
};

/** Game Center's widgets, not the app, which had gone from the home screen by iOS 10. */
export const APART = ["com.apple.gamecenter.widgets"];
