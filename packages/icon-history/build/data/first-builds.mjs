// A release's column holds its latest update, whose icons can differ from the ones it first shipped
// with: Freeform kept its beta 3 icon in macOS 26.0 and changed it later. So that such an icon does
// not pass for a design only the beta had, a release in versions.json can name its first build,
//   "first": "26.0"      the key of an extracted icons/<key>
// which is numbered along with the others (designs.mjs) and then left out of the site's data.
// It can name several: 27 also lists 26-on-27, macOS 26's icons drawn on macOS 27, so that a beta
// whose artwork was still 26's, only under 27's new glass, does not pass for a design either.

// What versions.json says for the build alone.
const BUILD_ONLY = new Set([
  "also",
  "betasBy",
  "devices",
  "folder",
  "gaps",
  "sameAs",
  "sizedAs",
]);

/** The versions to read, each first build just before its release. */
export const withFirstBuilds = (versions) =>
  versions.flatMap(({ first, ...v }) => [
    ...[first ?? []].flat().map((key) => ({
      key,
      hidden: true,
      release: v.key,
    })),
    v,
  ]);

/**
 * Marks the beta icons their release first shipped with (or that were the release before's), and drops the first builds. An app no
 * listed release has (Poster Board) keeps its beta icons unmarked, or no page would show it.
 */
export const settleFirstBuilds = (apps, versions) => {
  const releases = versions.filter((v) => !v.of && !v.hidden);
  for (const first of versions.filter((v) => v.hidden))
    for (const [id, a] of apps) {
      const icon = a.icons[first.key];
      if (!icon) continue;
      for (const beta of versions.filter((v) => v.of === first.release))
        if (
          releases.some((v) => a.icons[v.key]) &&
          a.icons[beta.key]?.design === icon.design
        )
          a.icons[beta.key].shipped = true;
      const { [first.key]: _, ...icons } = a.icons;
      a.icons = icons;
      if (!Object.keys(icons).length) apps.delete(id);
    }
  return versions
    .filter((v) => !v.hidden)
    .map((v) =>
      Object.fromEntries(Object.entries(v).filter(([k]) => !BUILD_ONLY.has(k)))
    );
};
