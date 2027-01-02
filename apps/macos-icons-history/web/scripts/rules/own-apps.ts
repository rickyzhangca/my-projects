import { MORE_APPS } from "./more-apps.ts";
import type { Group } from "./sections.ts";

// Apps that macOS does not come with: their history goes by their own versions, from
// ../icons/<folder>/versions.json (packages/icon-history/build/data/own-apps.mjs). `id` is the row of
// the releases that did come with it, if any: they keep it on their pages. `betas` is the row of its
// betas, where they are an app beside it; `was`, the rows of other identifiers the releases had it under.
export type OwnApp = {
  folder: string;
  group: Group;
  id: string;
  betas?: string;
  was?: string[];
};
export const OWN_APPS: OwnApp[] = [
  // On the developer discs of 10.3 to 10.6.
  {
    folder: "xcode",
    group: "More from Apple",
    id: "com.apple.Xcode",
    betas: "com.apple.dt.Xcode-beta", // Xcode-beta.app; its identifier is Xcode's
  },
  {
    folder: "sf-symbols",
    group: "More from Apple",
    id: "com.apple.SFSymbols",
    betas: "com.apple.SFSymbols-beta",
  },
  // Trials of iWork '06 came with the Macs of 10.4.6 on.
  {
    folder: "keynote",
    group: "More from Apple",
    id: "com.apple.iWork.Keynote",
  },
  { folder: "pages", group: "More from Apple", id: "com.apple.iWork.Pages" },
  {
    folder: "numbers",
    group: "More from Apple",
    id: "com.apple.iWork.Numbers",
  },
  // iLife came with new Macs, and so with some of 10.1 to 10.4.
  {
    folder: "garageband",
    group: "More from Apple",
    id: "com.apple.garageband",
  },
  {
    folder: "imovie",
    group: "More from Apple",
    id: "com.apple.iMovie3", // 3 and 4
    was: ["com.apple.iMovie"], // 2, and 5 and 6, which were iMovie HD
  },
  { folder: "iphoto", group: "More from Apple", id: "com.apple.iPhoto" },
  { folder: "idvd", group: "More from Apple", id: "com.apple.iDVD" },
  { folder: "iweb", group: "More from Apple", id: "com.apple.iWeb" },
  // Most were given another identifier when they were rewritten or went to the App Store: theirs of today.
  {
    folder: "final-cut-pro",
    group: "More from Apple",
    id: "com.apple.FinalCut",
  },
  { folder: "logic-pro", group: "More from Apple", id: "com.apple.logic10" },
  { folder: "aperture", group: "More from Apple", id: "com.apple.Aperture" },
  { folder: "motion", group: "More from Apple", id: "com.apple.motionapp" },
  {
    folder: "compressor",
    group: "More from Apple",
    id: "com.apple.Compressor",
  },
  {
    folder: "mainstage",
    group: "More from Apple",
    id: "com.apple.mainstage3",
  },
  {
    folder: "apple-configurator",
    group: "More from Apple",
    id: "com.apple.configurator.ui",
    betas: "com.apple.configurator.ui-beta", // 2.10's; its identifier is the release's
  },
  {
    folder: "remote-desktop",
    group: "More from Apple",
    id: "com.apple.RemoteDesktop",
  },
  {
    folder: "transporter",
    group: "More from Apple",
    id: "com.apple.TransporterApp",
  },
  {
    folder: "testflight",
    group: "More from Apple",
    id: "com.apple.TestFlight",
  },
  {
    folder: "swift-playground",
    group: "More from Apple",
    id: "com.apple.PlaygroundsMac",
  },
  ...MORE_APPS,
];
