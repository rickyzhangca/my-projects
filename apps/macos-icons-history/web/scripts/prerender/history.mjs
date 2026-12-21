// The archive, and how a page describes an app's history.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { releaseTitle, yearSpan } from "../../src/lib/names.ts";
import { columnsOf } from "../../src/lib/releases.ts";
import { pub } from "./paths.mjs";

export const { versions, apps } = JSON.parse(
  await readFile(path.join(pub, "data", "icons.json"), "utf8")
);

// The releases (and betas) an app's history shows it in, oldest first, as its page lists them;
// and the ones where its icon changed (its designs).
export const historyOf = (a) => {
  const shipped = columnsOf(a, versions)
    .filter((v) => a.icons[v.key])
    .map((v) => ({ v, icon: a.icons[v.key] }));
  const designs = shipped.filter((r, i) => !kept(shipped, i));
  return { shipped, designs, first: shipped[0].v, last: shipped.at(-1).v };
};
/** Whether the icon at `i` of an app's history is the one just before it, unchanged. */
export const kept = (shipped, i) =>
  i > 0 && shipped[i].icon.design === shipped[i - 1].icon.design;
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
