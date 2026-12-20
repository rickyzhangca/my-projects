// Display names and URL slugs for the archive's apps. Plain TypeScript with no imports, so both
// the site and the data build (Node, which strips the types) use it: the build writes each app's
// name and slug into icons.json.

// Names as people read them. A bundle's name is often its developer's identifier run together
// ("FolderActionsDispatcher"); those are spaced at their word breaks ("Folder Actions Dispatcher"),
// keeping Apple's own run-together names whole, as words ("TextEdit Java") or as the whole name
// (FaceTime, GarageBand, the developer tools that were sold under one word). Names already written
// with spaces are left as they are. The bundle's own name stays searchable.
const ONE_WORD = new Set([
  "AirDrop",
  "AppleWorks",
  "BackSpace",
  "BigTop",
  "BoinkOut",
  "CacheBasher",
  "ColorWhirled",
  "EOModeler",
  "FaceTime",
  "FileMerge",
  "GarageBand",
  "HALLab",
  "HTMLEdit",
  "HackTV",
  "IORegistryExplorer",
  "InstallerX",
  "MONster",
  "MRJAppBuilder",
  "MacOS",
  "MallocDebug",
  "NetProbe",
  "ObjectAlloc",
  "PEFViewer",
  "PackageMaker",
  "PacketLogger",
  "SimpleText",
  "TextEdit",
  "VoiceOver",
  "WrapIt",
]);
const WORDS = [
  "AirPlay",
  "AirPort",
  "AirScan",
  "AppleScript",
  "ColorSync",
  "FaceTime",
  "MacOS",
  "OpenGL",
  "QuickTime",
  "TextEdit",
  "VoiceOver",
  "WidgetKit",
  "iChat",
  "iCloud",
  "iTunes",
];
const RENAMED: Record<string, string> = {
  AMSEngagementViewService: "Apple Media Services Engagement",
  FindMy: "Find My",
  "FileProvider-Feedback": "File Provider Feedback",
  MusicRecognitionMac: "Music Recognition",
  PTPIPCamera: "PTP/IP Camera",
  "com.apple.IncompatibleAppDisplay": "Incompatible App Display",
  iCloudUserNotificationsd: "iCloud User Notifications",
  SSAssistanceCursor: "Screen Sharing Assistance Cursor",
  SSDragHelper: "Screen Sharing Drag Helper",
  SSInvitationAgent: "Screen Sharing Invitation Agent",
  SSMenuAgent: "Screen Sharing Menu Agent",
};
export const readable = (name: string) => {
  if (RENAMED[name]) return RENAMED[name];
  if (/\s/.test(name) || ONE_WORD.has(name)) return name;
  // Apple's own words are held aside (as \uE000n\uE000) while the rest is spaced, then put back.
  const kept: string[] = [];
  let s = name;
  for (const w of WORDS)
    s = s.replaceAll(w, () => `\uE000${kept.push(w) - 1}\uE000`);
  s = s
    .replace(/(?<!^)([a-z])(?=[A-Z\uE000])/g, "$1 ") // fooBar (not iMovie)
    .replace(/([A-Z])(?=[A-Z][a-z])/g, "$1 ") // HTMLEdit → HTML Edit
    .replace(/(\uE000)(?=[A-Za-z])/g, "$1 ") // a kept word, then more
    .replace(/([a-z])(?=\d)/g, "$1 ") // Decoder2, Type1 (not X11)
    .replace(/(\d)(?=[A-Z])/g, "$1 "); // 1Camera
  return s.replace(/\uE000(\d+)\uE000/g, (_, i) => kept[+i]).trim();
};

// Names that would read wrong beside their parent or namesake (two Siris, two Installers).
const TITLE: Record<string, string> = {
  "com.apple.Siri": "Siri (system)",
  "com.apple.familycontrols.useragent": "Parental Controls",
  "com.apple.VoiceOverUtilityCacheBuilder": "VoiceOver Utility Cache Builder",
  "com.apple.screensharing.ScreenSharingLiveActivityAgent":
    "Screen Sharing Live Activity",
  "com.apple.Recovery-Springboard": "Recovery",
  "com.apple.InstallHelper": "Install Helper",
  "com.apple.stocks @ /System/Library/CoreServices/Stocks.app":
    "Stocks (Mojave)",
  "com.apple.iTunesHelper @ /Applications/iTunes.app/Contents/MacOS/iTunesHelper.app":
    "iTunes Helper (Leopard)",
  "com.apple.inputmethod.Tamil": "Tamil Input Method",
  "com.apple.Automator.Application-Stub": "Automator Application Stub (old)",
  "com.apple.chud.reggie": "Reggie",
  "com.apple.prerelease.SimpleText": "SimpleText (Carbon)",
  "com.apple.prerelease.MultipleUsers": "Multiple Users (DP4)",
  "com.apple.airport.diskagent": "AirPort Disk Agent",
  "com.apple.TransferNow": "Setup Assistant (Transfer)",
};

// Releases. A version's short label: its key, without the "server-" prefix of Mac OS X Server 1.x.
type Release = {
  key: string;
  brand: string;
  name: string;
  year: number;
  label?: string;
};
export const short = (v: Release) => v.label ?? v.key.replace(/^server-/, "");
export const brandOf = (v: Release) =>
  v.brand.replace(/^Mac OS X Server$/, "Server");
// "Mac OS X 10.3", "Rhapsody DR1", "macOS 27".
export const releaseTitle = (v: Release) => `${brandOf(v)} ${short(v)}`;
// A release's codename and year ("Cheetah, 2001"); the stage names early builds carry instead of a
// codename ("Developer Preview") say nothing their version doesn't, so those show the year alone.
const STAGE_NAMES = new Set(["Developer Release", "Developer Preview"]);
export const releaseNote = (v: Release) =>
  STAGE_NAMES.has(v.name) ? `${v.year}` : `${v.name}, ${v.year}`;

// A page's title, the same in the static page and once the app runs.
export const SITE_NAME = "macOS Icon History";
export const yearSpan = (first: number, last: number) =>
  first === last ? `${first}` : `${first}–${last}`;
export const appTitle = (name: string, first: number, last: number) =>
  `${name} icon history, ${yearSpan(first, last)}`;
export const homeTitle = (first: number) =>
  `${SITE_NAME}: every Apple app icon since ${first}`;

// The name an app is shown under: a hand-written one, or its bundle name made readable.
export const displayName = (id: string, raw: string) =>
  TITLE[id] ?? readable(raw);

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
