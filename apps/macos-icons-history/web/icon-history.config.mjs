// What is the Mac's own in this site; the rest is packages/icon-history.
import { displayName } from "./scripts/rules/names.ts";
import { OWN_APPS } from "./scripts/rules/own-apps.ts";
import { ERAS, FAMOUS } from "./scripts/rules/pages.mjs";
import { PARENT } from "./scripts/rules/parents.ts";
import { keep, recordOf, SAME_AS, titleOf } from "./scripts/rules/records.mjs";
import { REPEATS } from "./scripts/rules/repeats.mjs";
import { groupOf, GROUPS, SECTIONS } from "./scripts/rules/sections.ts";

export { site } from "./src/site.ts";

export const pages = {
  url: "https://macos-icon-history.rickyzhang.me",
  os: "macOS",
  device: "Mac",
  homeAppName: "Finder",
  famous: FAMOUS,
  eras: ERAS,
};

export const data = {
  keep,
  recordOf,
  displayName,
  titleOf,
  sameAs: SAME_AS,
  repeats: REPEATS,
  groups: GROUPS,
  groupOf,
  sections: SECTIONS,
  ownApps: OWN_APPS,
  parents: PARENT,
};
