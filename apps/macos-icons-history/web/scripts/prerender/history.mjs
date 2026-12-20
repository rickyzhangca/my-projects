// The archive, and how a page describes an app's history.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { releaseTitle, yearSpan } from "../../src/lib/names.ts";
import { pub } from "./paths.mjs";

export const { versions, apps } = JSON.parse(
  await readFile(path.join(pub, "data", "icons.json"), "utf8")
);

// An app's releases, oldest first, and the ones where its icon changed (its designs).
export const historyOf = (a) => {
  const shipped = versions
    .filter((v) => a.icons[v.key])
    .map((v) => ({ v, icon: a.icons[v.key] }));
  const designs = shipped.filter((r, i) => i === 0 || !r.icon.same);
  return { shipped, designs, first: shipped[0].v, last: shipped.at(-1).v };
};
export const span = (h) => yearSpan(h.first.year, h.last.year);
export const plural = (n, one, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export const describe = (a, h) => {
  const what =
    a.kind === "widget"
      ? "Dashboard widget"
      : a.kind === "system"
        ? "system icon"
        : "app";
  if (h.shipped.length === 1)
    return `The ${a.name} icon from ${releaseTitle(h.first)} (${h.first.year}), as Apple shipped it. Part of an unofficial archive of every Apple ${what} icon in macOS.`;
  return `Every ${a.name} icon Apple shipped, from ${releaseTitle(h.first)} (${h.first.year}) to ${releaseTitle(h.last)} (${h.last.year}): ${plural(h.designs.length, "design")} across ${plural(h.shipped.length, "release")}.`;
};
