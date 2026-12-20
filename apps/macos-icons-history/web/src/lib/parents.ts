import { GONE } from "@/lib/parents-gone";

// PARENT: the third level, by hand: an app's helpers, extensions, guides and earlier copies go
// under it (a kid takes its parent's section). Names that start with another app's name nest
// on their own (familiesOf).
// (Apps gone from macOS are in parents-gone.ts.)
export type Family = readonly [parent: string, kids: string[]];

const CURRENT: Family[] = [
  [
    "com.apple.finder",
    [
      "com.apple.finder.Open-AirDrop",
      "com.apple.finder.Open-AllMyFiles",
      "com.apple.finder.Open-Computer",
      "com.apple.finder.Open-Network",
      "com.apple.finder.Open-Recents",
      "com.apple.finder.Open-iCloudDrive",
    ],
  ],
  ["com.apple.dock", ["com.apple.trash", "com.apple.trash.full"]],
  ["com.apple.weather", ["com.apple.weather.menu"]],
  ["com.apple.Passwords", ["com.apple.Passwords.MenuBarExtra"]],
  ["com.apple.siri.launcher", ["com.apple.Siri"]],
  [
    "com.apple.ScreenTimeWidgetApplication",
    ["com.apple.familycontrols.useragent"],
  ],
  [
    "com.apple.VoiceOver",
    [
      "com.apple.VoiceOverUtility",
      "com.apple.VoiceOverQuickstart",
      "com.apple.ScreenReaderUIServer",
      "com.apple.VoiceOverUtilityCacheBuilder",
    ],
  ],
  ["com.apple.iCal", ["com.apple.CalendarFileHandler"]],
  [
    "com.apple.stocks",
    [
      "com.apple.stocks @ /System/Library/CoreServices/Stocks.app",
      "com.apple.stocks-widget-container",
    ],
  ],
  [
    "com.apple.Image_Capture",
    ["com.apple.AirScanScanner", "com.apple.BuildWebPage", "com.apple.MakePDF"],
  ],
  [
    "com.apple.Recovery-Springboard",
    [
      "com.apple.KeyRecoveryAssistant",
      "com.apple.Time-Machine-System-Restore",
      "com.apple.RecoveryBrowser",
      "com.apple.RepairAssistant",
    ],
  ],
  [
    "com.apple.ProblemReporter",
    [
      "com.apple.DiagnosticsReporter",
      "com.apple.EnhancedLogging",
      "com.apple.FileProvider-Feedback",
      "com.apple.DiagnosticsModeAssistant",
    ],
  ],
  ["com.apple.games", ["com.apple.GameTrampoline"]],
  [
    "com.apple.ImageCaptureService",
    [
      "com.apple.ImageCaptureExtension",
      "com.apple.ImageCaptureScripting",
      "com.apple.AutoImporter",
      "com.apple.BuildSlideShow",
    ],
  ],
  ["com.apple.AddressBook.abd", ["com.apple.AddressBook.sync"]],
  ["com.apple.PodcastCapture", ["com.apple.PodcastPublisher"]],
  ["com.apple.FirmwarePasswordUtility", ["com.apple.OpenFirmwarePassword"]],
  [
    "com.apple.macOS-Utilities",
    ["com.apple.OS-X-Utilities", "com.apple.Mac-OS-X-Utilities"],
  ],
  ["com.apple.macOS-Installer", ["com.apple.OS-X-Installer"]],
  [
    "com.apple.installassistant",
    [
      "com.apple.InstallAssistant.Lion",
      "com.apple.InstallAssistant.MountainLion",
      "com.apple.InstallAssistant.Mavericks",
      "com.apple.InstallAssistant.Yosemite",
      "com.apple.InstallAssistant.ElCapitan",
      "com.apple.InstallAssistant.Sierra",
      "com.apple.InstallAssistant.HighSierra",
      "com.apple.InstallAssistant.Mojave",
      "com.apple.InstallAssistant.Catalina",
      "com.apple.InstallAssistant.macOSBigSur",
      "com.apple.InstallAssistant.macOSMonterey",
      "com.apple.InstallAssistant.macOSVentura",
      "com.apple.InstallAssistant.macOSSonoma",
      "com.apple.InstallAssistant.macOSSequoia",
      "com.apple.InstallAssistant.macOSTahoe",
      "com.apple.InstallAssistant.macOSGoldenGate",
    ],
  ],
  [
    "com.apple.Welcome to Panther",
    [
      "com.apple.Welcome to Tiger",
      "com.apple.WelcometoLeopard",
      "com.apple.WelcometoSnowLeopard",
    ],
  ],
  ["com.apple.helpviewer", ["com.apple.tips"]],
  ["com.apple.printcenter", ["com.apple.print.add"]],
  ["com.apple.keychainaccess", ["com.apple.CertificateAssistant"]],
  ["com.apple.installer", ["com.apple.PackageUIKit.Install-in-Progress"]],
  [
    "com.apple.RemoteDesktopAgent",
    ["com.apple.ARDForcedViewer", "com.apple.RemoteDesktopMessageAgent"],
  ],
  [
    "com.apple.screensharing.ScreenSharingLiveActivityAgent",
    ["com.apple.VNCGuestRequest", "com.apple.LockScreen"],
  ],
  [
    "com.apple.AppleScriptUtility",
    [
      "com.apple.ScriptMenuApp",
      "com.apple.FolderActionsDispatcher",
      "com.apple.ScriptEditor.id.cocoa-applet-template",
      "com.apple.ScriptEditor.id.droplet-with-settable-properties-template",
      "com.apple.ScriptEditor.id.file-processing-droplet-template",
      "com.apple.ScriptEditor.id.image-file-processing-droplet-template",
    ],
  ],
  [
    "com.apple.Automator.Automator-Application-Stub",
    ["com.apple.AutomatorInstaller", "com.apple.Automator.Application-Stub"],
  ],
  [
    "com.apple.ColorSyncCalibrator",
    [
      "com.apple.displaycalibrator",
      "com.apple.MedicalImagingCalibrator",
      "com.apple.Calibration-Assistant",
    ],
  ],
  ["com.apple.QuickLookDaemon", ["com.apple.quicklook.qlmanage"]],
  [
    "com.apple.syncserver",
    [
      "com.apple.syncservices.ConflictResolver",
      "com.apple.SyncServices.AppleMobileSync",
    ],
  ],
  [
    "com.apple.AccessibilityUIServer",
    [
      "com.apple.accessibility.LiveTranscriptionAgent",
      "com.apple.accessibility.LiveSpeech",
      "com.apple.AssistiveControl.editor",
    ],
  ],
];

export const PARENT: Record<string, string> = Object.fromEntries(
  [...CURRENT, ...GONE].flatMap(([parent, kids]) =>
    kids.map((id) => [id, parent] as const)
  )
);
