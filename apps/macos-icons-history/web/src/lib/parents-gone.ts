import type { Family } from "@/lib/parents";

// The PARENT families (parents.ts) of apps gone from macOS.
export const GONE: Family[] = [
  ["com.apple.iTunes", ["com.apple.iTunesHelper"]],
  [
    "com.apple.dashboardlauncher",
    ["com.apple.dashboard.client", "com.apple.dashboard.installer"],
  ],
  ["com.apple.garageband", ["com.apple.GarageBand Getting Started"]],
  ["com.apple.iDVD", ["com.apple.iDVD Getting Started"]],
  ["com.apple.iMovie3", ["com.apple.iMovie Getting Started"]],
  ["com.apple.iPhoto", ["com.apple.iPhoto Getting Started"]],
  ["com.apple.iWeb", ["com.apple.iWeb Getting Started"]],
  [
    "com.apple.iWork.Keynote",
    ["com.apple.Keynote User Guide", "com.apple.iWork Tour"],
  ],
  ["com.apple.iWork.Pages", ["com.apple.Pages User Guide"]],
  ["com.apple.Xcode", ["com.apple.AboutXcode"]],
  ["com.apple.Dashcode", ["com.apple.DashcodeBrowserSimulator"]],
  [
    "com.apple.InterfaceBuilder3",
    ["com.apple.IBCarbonSimulator", "com.apple.IBCocoaSimulator"],
  ],
  [
    "com.apple.java.JavaPreferences",
    [
      "com.apple.java.PluginSettings",
      "com.apple.java.PluginSettings.142",
      "com.apple.JavaCacheViewer",
    ],
  ],
  [
    "com.apple.airport.adminutility",
    ["com.apple.airport.assistant", "com.apple.setup.airport"],
  ],
  ["com.apple.MultipleUsers", ["com.apple.prerelease.MultipleUsers"]],
  ["com.apple.SimpleText", ["com.apple.prerelease.SimpleText"]],
  ["com.apple.chud.ReggieSE", ["com.apple.chud.reggie"]],
  [
    "com.apple.chud.modularshark",
    [
      "com.apple.chud.armhelp",
      "com.apple.chud.em64thelp",
      "com.apple.chud.ia32help",
      "com.apple.chud.ppchelp",
      "com.apple.chud.CHUDRemover",
      "com.apple.chud.CHUDUpdater",
    ],
  ],
  [
    "com.apple.prerelease.EOModeler",
    [
      "com.apple.prerelease.AssociationsApp",
      "com.apple.prerelease.CustomersInheritance",
      "com.apple.prerelease.InventoryInheritance",
      "com.apple.prerelease.Movie",
      "com.apple.prerelease.PointOfSaleInheritance",
      "com.apple.prerelease.SetupWizard",
    ],
  ],
  ["com.apple.AirPortBaseStationAgent", ["com.apple.airport.diskagent"]],
  ["com.apple.MobileSMS", ["com.apple.imagent"]],
  [
    "com.apple.PTPCamera",
    [
      "com.apple.Type1Camera",
      "com.apple.MassStorage",
      "com.apple.MassStorageCamera",
    ],
  ],
];
