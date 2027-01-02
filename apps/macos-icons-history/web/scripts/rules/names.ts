// The Mac archive's display names: the data build writes each app's into icons.json.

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
  "LiveType",
  "MakeRefMovie",
  "RuleEditor",
  "MONster",
  "MRJAppBuilder",
  "MacOS",
  "MainStage",
  "MallocDebug",
  "NetProbe",
  "ObjectAlloc",
  "PEFViewer",
  "PackageMaker",
  "PacketLogger",
  "SimpleText",
  "TestFlight",
  "TextEdit",
  "VoiceOver",
  "WaveBurner",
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
  "com.apple.IncompatibleAppDisplay": "Incompatible App Display",
  iCloudUserNotificationsd: "iCloud User Notifications",
  NetAuthAgent: "NetAuth Agent",
  SSAssistanceCursor: "Screen Sharing Assistance Cursor",
  SSDragHelper: "Screen Sharing Drag Helper",
  SSInvitationAgent: "Screen Sharing Invitation Agent",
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
  "com.apple.screensharing.ScreenSharingLiveActivityAgent":
    "Screen Sharing Live Activity",
  "com.apple.Recovery-Springboard": "Recovery",
  "com.apple.inputmethod.Tamil": "Tamil Input Method",
  "com.apple.Automator.Application-Stub": "Automator Application Stub (old)",
  "com.apple.chud.reggie": "Reggie",
  "com.apple.prerelease.SimpleText": "SimpleText (Carbon)",
  "com.apple.prerelease.MultipleUsers": "Multiple Users (DP4)",
  "com.apple.server.SystemImageUtility": "System Image Utility (Server)",
  "com.apple.iPhotoLibraryUpgrader": "iPhoto Library Upgrader",
  "com.apple.airport.diskagent": "AirPort Disk Agent",
  "com.apple.dt.Xcode-beta": "Xcode beta",
  "com.apple.Server.v4": "macOS Server",
  "com.apple.SFSymbols-beta": "SF Symbols beta",
  "com.apple.spotlightlauncher": "Spotlight (Applications)",
  "com.apple.TransferNow": "Setup Assistant (Transfer)",
};

// The name an app is shown under: a hand-written one, or its bundle name made readable.
export const displayName = (id: string, raw: string) =>
  TITLE[id] ?? readable(raw);
