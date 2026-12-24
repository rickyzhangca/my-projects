// What is the iPhone's own in this site; the rest is packages/icon-history. It has no `pages`: it only
// runs locally, so nothing is prerendered.
import { displayName } from "./scripts/rules/names.ts";
import { APART, recordOf } from "./scripts/rules/records.ts";
import { titleOf } from "./scripts/rules/releases.ts";
import { groupOf, GROUPS } from "./scripts/rules/sections.ts";

export { site } from "./src/site.ts";

export const data = {
  apart: APART,
  displayName,
  groupOf,
  groups: GROUPS,
  keep: () => true,
  parents: {},
  recordOf,
  repeats: [],
  sameAs: {},
  titleOf,
};
