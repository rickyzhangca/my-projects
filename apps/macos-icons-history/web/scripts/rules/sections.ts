// What an app is placed as. First every app still in the newest release; the rest, gone from macOS,
// by where the app lived in its last release (or what it is). Under the release filter these are the
// sidebar's sections: every app of that release by where it lived or what it is, from "Apps" on.
export const GROUPS = [
  "Current apps",
  "More from Apple",
  "Current others",
  "Apps",
  "Utilities",
  "System",
  "Installer & Recovery",
  "Developer",
  "Demos",
  "Dashboard Widgets",
  "System Icons",
  "Other",
] as const;
export type Group = (typeof GROUPS)[number];
// The sidebar's sections over all releases: the apps people open, then what runs behind them and what
// developers had, there or gone. The widgets go under Dashboard.
export const SECTIONS: {
  name: string;
  groups: Group[];
  under?: Partial<Record<Group, string>>;
}[] = [
  { name: "Built-in Apps", groups: ["Current apps"] },
  { name: "More from Apple", groups: ["More from Apple"] },
  {
    name: "Past Built-in Apps",
    groups: ["Apps", "Utilities", "Dashboard Widgets"],
    under: { "Dashboard Widgets": "com.apple.dashboardlauncher" },
  },
  {
    name: "System",
    groups: [
      "Current others",
      "System",
      "Installer & Recovery",
      "System Icons",
      "Other",
    ],
  },
  { name: "Developer", groups: ["Developer", "Demos"] },
];

// Curated by hand, by how people see these apps rather than where they are installed.
// PLACE: the section an app belongs in, where its path says otherwise.
const DEV: Group = "Developer";
const PLACE: Record<string, Group> = {
  // Still shipping, and opened as apps (from CoreServices or the Finder, not /Applications).
  "com.apple.gamecenter": "Current apps",
  "com.apple.ScreenTimeWidgetApplication": "Current apps",
  "com.apple.Spotlight": "Current apps",
  "com.apple.VoiceOver": "Current apps",
  "com.apple.controlcenter": "Current apps",
  "com.apple.dock": "Current apps",
  "com.apple.installer": "Current apps",
  "com.apple.SetupAssistant": "Current apps",
  "com.apple.InstallAssistant.macOSGoldenGate": "Installer & Recovery",
  // Hidden in CoreServices or Recovery: no one opens these as apps.
  "com.apple.Ticket-Viewer": "Current others",
  "com.apple.ExpansionSlotUtility": "Current others",
  "com.apple.IPAInstaller": "Current others",
  "com.apple.FolderActionsSetup": "Current others",
  "com.apple.DirectoryUtility": "Current others",
  "com.apple.wifi.diagnostics": "Current others",
  "com.apple.RecoveryBrowser": "Current others",
  "com.apple.RepairAssistant": "Current others",
  // Developer tools that the developer install put in /Applications.
  "com.apple.audio.aulab": DEV,
  "com.apple.DashcodeBrowserSimulator": DEV,
  "com.apple.CoreImageFunHouse.app": DEV,
  "com.apple.Dashcode": DEV,
  "com.apple.audio.HALLab": DEV,
  "com.apple.Instruments": DEV,
  "com.apple.InterfaceBuilder3": DEV,
  "com.apple.MallocDebug": DEV,
  "com.apple.OpenGLDriverMonitor": DEV,
  "com.apple.OpenGLProfiler3": DEV,
  "com.apple.ShaderBuilder": DEV,
  "com.apple.Pixie": DEV,
  "com.apple.QuartzComposer.editor": DEV,
  "com.apple.QuartzComposer.visualizer": DEV,
  "com.apple.QuartzDebug": DEV,
  "com.apple.spincontrol": DEV,
  "com.apple.ThreadViewer": DEV,
  "com.apple.Xcode": DEV,
  "com.apple.AccessibilityInspector": DEV,
  "com.apple.AccessibilityVerifier": DEV,
  "com.apple.BluetoothDiagnosticsUtility": DEV,
  "com.apple.BluetoothExplorer": DEV,
  "com.apple.PacketLogger": DEV,
  "com.apple.examples.ClipboardViewer": DEV,
  "com.apple.FileMerge": DEV,
  "com.apple.helpindexer": DEV,
  "com.apple.IconComposer": DEV,
  "com.apple.isyncpluginmaker": DEV,
  "com.apple.PackageMaker": DEV,
  "com.apple.PropertyListEditor": DEV,
  "com.apple.syncrospector": DEV,
  "com.apple.USBProber": DEV,
  "com.apple.CrashReporterPrefs": DEV,
  "com.apple.speech.RepeatAfterMe": DEV,
  "com.apple.PreviewShell": DEV,
  "com.apple.notificationcenter.widgetsimulator": DEV,
  // Apps people opened, kept in CoreServices.
  "com.apple.NetworkUtility": "Utilities",
  "com.apple.RAIDUtility": "Utilities",
  "com.apple.SystemImageUtility": "Utilities",
  "com.apple.StorageManagementLauncher": "Utilities",
  "com.apple.StartupDisk": "Utilities",
  "com.apple.SoftwareUpdate": "Apps",
  "com.apple.rhapsody.Workspace": "Apps",
  "com.apple.rhapsody.Viewer": "Apps",
  "com.apple.mail.TimeMachineHelper": "System",
  // Notes that came with the system.
  "com.apple.License": "Installer & Recovery",
  "com.apple.Welcome to Panther": "Installer & Recovery",
  "com.apple.Welcome to Tiger": "Installer & Recovery",
};

type Found = { path: string; origin?: string };
type Placed = {
  id: string;
  path: string;
  kind?: string;
  icons: Partial<Record<string, Found>>;
};
type Where = {
  latest: string; // the newest release's key
  newest?: Found; // the newest icon the app has
  release?: string; // the release to place it in, else the whole archive
};

// The newest release's apps first (its betas don't count), as such; with a `release` (the release filter's), every app by
// what it was in that release, where it lived then, the ones people open (Finder included) as "Apps".
export const groupOf = (
  a: Placed,
  { latest, newest, release }: Where
): Group => {
  const current = !release;
  const then = release ? a.icons[release] : undefined;
  const placed = PLACE[a.id];
  if (placed && (current || !placed.startsWith("Current"))) return placed;
  if (!current && placed === "Current apps") return "Apps";
  const now = a.icons[latest];
  // Still shipping: the apps people open (where macOS keeps its apps, and Finder), and the rest
  // (helpers, agents, the apps inside other apps), shut until asked for.
  if (current && now)
    return isApp(now.path) ? "Current apps" : "Current others";
  if (a.kind === "widget") return "Dashboard Widgets";
  if (a.kind === "system") return "System Icons";
  if ((then ?? newest)?.origin) return "Installer & Recovery";
  const path = then?.path ?? a.path;
  const p = path.replace(
    /^\/System\/Cryptexes\/App(?=\/)|^\/Library\/Apple(?=\/System\/)/,
    ""
  ); // Safari's cryptex; Apple's /Library copy of system files
  if (
    /^(\/System)?\/Applications\/Utilities\/|^\/System\/Administration\/|^\/NextAdmin\//.test(
      p
    )
  )
    return "Utilities";
  if (/^(\/System)?\/Applications\//.test(p) || (!current && isApp(path)))
    return "Apps";
  if (
    /^(\/System)?\/Developer\/|^\/Library\/Application Support\/Shark\/|^\/usr\//.test(
      p
    )
  )
    return "Developer";
  if (/^\/System\/Library\//.test(p)) return "System";
  if (/^\/System\/Demos\/|^\/NextDeveloper\/Demos\//.test(p)) return "Demos";
  return "Other";
};

// An app someone opens: in /Applications or /System/Applications (Utilities included), among the
// utilities macOS keeps in CoreServices/Applications (Keychain Access, Archive Utility), or Finder;
// never one inside another app's bundle (Weather's menu bar extra, Finder's AirDrop).
const isApp = (path: string) => {
  const p = path.replace(/^\/System\/Cryptexes\/App(?=\/)/, "");
  if (/\.app\/.+\.app$/.test(p)) return false;
  return (
    /^(\/System)?\/Applications\/|^\/System\/Library\/CoreServices\/Applications\//.test(
      p
    ) || p === "/System/Library/CoreServices/Finder.app"
  );
};
