// Left out of a release's betas: placeholders never finished, a beta's own installer, others' apps,
// and Mac OS X Server's tools, whose releases of the time are not in the archive to compare with.
export const NOT_FROM_BETAS = {
  10.5: [
    "com.apple.CDSpringboard", // the disc's "Install Mac OS X"
    "com.apple.Read Before You Install",
    "com.apple.ReadBeforeYouInstall",
    "com.apple.iTunes", // each iTunes version of the time, not of the system
    "com.apple.iTunesHelper",
    "com.apple.widget.ServerWidget",
    "com.apple.widget.serverstatus",
  ],
  10.6: [
    "com.apple.ABNG", // Address Book's icon, under another identifier
    "com.apple.DeveloperPreviewInformation", // a PDF's icon
    "com.apple.installassistant", // the disc's "Install Mac OS X"
  ],
  10.7: [
    "com.apple.InstallAssistant.LionSeed3",
    "com.apple.installassistant.LionSeed",
    "com.apple.ZoomWindow.app",
    "com.apple.git-gui",
    "com.apple.familycontrols.useragent", // 10.6's, but for its edges
    "com.apple.PodcastComposer",
    "com.apple.Server.LionSeed1",
    "com.apple.ServerAdmin",
    "com.apple.ServerAssistant",
    "com.apple.server.SystemImageUtility",
    "com.apple.WorkgroupManager",
    "com.apple.XsanAdmin",
    "com.apple.server.AutoPartition",
    "com.apple.servermonitor",
    "com.apple.widget.ServerStatus",
    "com.apple.xgrid.admin",
  ],
  10.8: [
    "com.apple.InstallAssistant.OSX8DP1",
    "com.apple.AutoPartition",
    "com.apple.Mac-OS-X-Utilities", // OS X Utilities in 10.8, with the same icon
    "com.apple.RawCameraSupport", // Image Capture's icon
    "com.apple.MassStorageCamera", // the release's, but for its shading
    "com.apple.PTPCamera",
    "com.apple.familycontrols.useragent", // 10.6's, but for its edges
    "com.apple.frameworks.diskimages.diuiagent", // 10.7's icon under a new identifier
  ],
  10.9: ["com.apple.InstallAssistant.OSX9Seed1"],
  "10.10": [
    "com.apple.AmbientDisplayUI",
    "com.apple.InstallAssistant.OSX10Seed1",
    "com.apple.storeuid", // the App Store's icon, a file the release's installer came without
  ],
  10.12: [
    // recoveryOS's: beta 8 came without one, so its is the release's
    "com.apple.macOS-Installer",
    "com.apple.macOS-Utilities",
  ],
  10.15: [
    "com.apple.icloud.drive.StorageManagement", // its panel in Storage Management, not an app
    "com.apple.icloud.drive.app", // iCloud Drive's icon, under another identifier until beta 7
  ],
};
