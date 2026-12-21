// Sidebar sections. First every app still in the newest release; the rest, gone from macOS, by
// where the app lived in its last release (or what it is). Under the release filter, every app of
// that release by where it lived or what it is, from "Apps" on (KINDS).
export const GROUPS = [
  "Current apps",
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
export const KINDS = GROUPS.filter((g) => !g.startsWith("Current"));

// Curated by hand, by how people see these apps rather than where they are installed.
// PLACE: the section an app belongs in, where its path says otherwise.
const DEV: Group = "Developer";
export const PLACE: Record<string, Group> = {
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
