// Background helpers left off the site: their icon only ever repeats their app's, in every release
// both shipped in (a few lagged behind it in a beta). A helper whose icon differed from its app's
// in a release stays: Calendar / Reminders kept a "17" of its own, Automator Installer the old robot.
const REPEATS = [
  // PTP Camera's drivers
  "com.apple.Type1Scanner",
  "com.apple.Type2Camera",
  "com.apple.Type3Camera",
  "com.apple.Type4Camera",
  "com.apple.Type5Camera",
  "com.apple.Type6Camera",
  "com.apple.Type7Camera",
  "com.apple.Type8Camera",
  "com.apple.BluetoothCamera",
  "com.apple.PTPIPCamera",
  "com.apple.TWAINBridge",
  "com.apple.VirtualScanner",
  // App Store
  "com.apple.appstore.AppDownloadLauncher",
  "com.apple.storehelper",
  // Automator
  "com.apple.AutomatorRunner",
  // Clock
  "com.apple.windowclock",
  // Contacts
  "com.apple.AddressBook.abd",
  "com.apple.AddressBook.sync",
  // Dashboard
  "com.apple.dashboard.widgetadvisory",
  // Dock
  "com.apple.dock.syncclient",
  // Folder Actions Setup
  "com.apple.FolderActionsDispatcher",
  // Image Capture
  "com.apple.ImageCaptureService",
  // Installer
  "com.apple.InstallHelper",
  // iTunes
  "com.apple.iTunesHelper @ /Applications/iTunes.app/Contents/MacOS/iTunesHelper.app",
  // Java Web Start
  "com.apple.java.DownloadComponents",
  "com.apple.JavaLauncher",
  // Keychain Access
  "com.apple.prerelease.SecuritySettings",
  // Messages
  "com.apple.iChatAgent",
  // Migration Assistant
  "com.apple.mbproximityhelper",
  // Podcasts
  "com.apple.podcasts.PodcastsAuthAgent",
  // Problem Reporter
  "com.apple.CrashReporter",
  "com.apple.DiagnosticsReporter",
  "com.apple.ReportPanic",
  // Quick Look Helper
  "com.apple.quicklook.qlmanage",
  // QuickTime Player
  "com.apple.DefaultQuickTimePlayer",
  // Screen Sharing
  "com.apple.SSMenuAgent",
  // Screenshot
  "com.apple.screencaptureui",
  // System Settings
  "com.apple.Settings",
  // VoiceOver
  "com.apple.ScreenReaderUIServer",
  "com.apple.VoiceOverUtilityCacheBuilder",
  // Weather
  "com.apple.weather.menu",
];

export const dropRepeats = (apps) => {
  for (const id of REPEATS)
    if (!apps.delete(id)) console.warn(`repeats.mjs: no ${id} in the archive`);
};
