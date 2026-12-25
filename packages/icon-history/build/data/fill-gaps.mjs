// A release read from a device that lacks some of the apps (iOS 13 beta 1, from an iPad, which has no
// Phone) has `gaps` in versions.json. An app it lacks is taken to have had the icon it has in the
// releases just before and after it, where those are the same design; any other is left out, as
// there is no telling when it changed, came or went.
export const fillGaps = (apps, versions) => {
  let filled = 0;
  versions.forEach((v, i) => {
    if (!v.gaps) return;
    for (const a of apps.values()) {
      const before = a.icons[versions[i - 1]?.key];
      const after = a.icons[versions[i + 1]?.key];
      if (a.icons[v.key] || !before || before.design !== after?.design)
        continue;
      // In the order of the releases, like every app's.
      a.icons = Object.fromEntries(
        versions
          .filter((x) => x === v || a.icons[x.key])
          .map((x) => [x.key, x === v ? { ...after } : a.icons[x.key]])
      );
      filled++;
    }
  });
  return filled;
};
