// What is the iPhone's own in this site; the rest is packages/icon-history.
import { displayName } from "./scripts/rules/names.ts";
import { ERAS, FAMOUS } from "./scripts/rules/pages.ts";
import { APART, keep, recordOf, SAME_AS } from "./scripts/rules/records.ts";
import { titleOf } from "./scripts/rules/releases.ts";
import { groupOf, GROUPS } from "./scripts/rules/sections.ts";

export { site } from "./src/site.ts";

export const pages = {
  device: "iPhone",
  eras: ERAS,
  famous: FAMOUS,
  homeAppName: "Messages",
  os: "iOS",
  url: "https://ios-icon-history.rickyzhang.me",
};

export const data = {
  apart: APART,
  displayName,
  groupOf,
  groups: GROUPS,
  keep,
  parents: {},
  recordOf,
  repeats: [],
  sameAs: SAME_AS,
  titleOf,
};
