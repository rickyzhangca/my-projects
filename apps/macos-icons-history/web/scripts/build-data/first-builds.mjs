// A release's column holds its latest update, whose icons can differ from the ones it first shipped
// with: Freeform kept its beta 3 icon in macOS 26.0 and changed it later. So that such an icon does
// not pass for a design only the beta had, a release in versions.json can name its first build,
//   "first": "26.0"      the key of an extracted icons/<key>
// which is numbered along with the others (designs.mjs) and then left out of the site's data.
import path from "node:path";

import { iconsDir, pub } from "./paths.mjs";

// Its thumbnails are only compared, never served: they stay in work/, outside the site.
const compareDir = path.relative(pub, path.join(iconsDir, "../work/compare"));
/** Where a version's thumbnails go, relative to public/. */
export const imageDirs = (v) =>
  v.hidden
    ? {
        thumbs: path.join(compareDir, "thumbs", v.key),
        mini: path.join(compareDir, "mini", v.key),
      }
    : { thumbs: `thumbs/${v.key}`, mini: `mini/${v.key}` };

/** The versions to read, each first build just before its release. */
export const withFirstBuilds = (versions) =>
  versions.flatMap(({ first, ...v }) =>
    first ? [{ key: first, hidden: true, release: v.key }, v] : [v]
  );

/**
 * Marks the beta icons their release first shipped with, and drops the first builds. An app the
 * latest update no longer has (Poster Board) keeps its beta icons unmarked, or no page would show it.
 */
export const settleFirstBuilds = (apps, versions) => {
  for (const first of versions.filter((v) => v.hidden))
    for (const [id, a] of apps) {
      const icon = a.icons[first.key];
      if (!icon) continue;
      for (const beta of versions.filter((v) => v.of === first.release))
        if (a.icons[first.release] && a.icons[beta.key]?.design === icon.design)
          a.icons[beta.key].shipped = true;
      const { [first.key]: _, ...icons } = a.icons;
      a.icons = icons;
      if (!Object.keys(icons).length) apps.delete(id);
    }
  return versions.filter((v) => !v.hidden);
};
