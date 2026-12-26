// The beta an icon began in. An app's history gives it a place of its own (showsIn), before the
// release or update that kept the icon, as it does a design only a beta had. Marked as `began`: the
// first of a release's betas with the icon it led to, where the last release to have the app (not
// every update's recoveryOS was read) had another.
//
// What counts as another icon is what counts for that release elsewhere: its design, all its
// appearances taken in, or for an update and for a release with "betasBy": "look" (default-look.mjs)
// the default one alone.
import { sameDefaultLook } from "./look-alike.mjs";

// Of the hidden builds (first-builds.mjs), one drawn on a newer system ("26-on-27") is the release
// before's icons; any other is how the release itself first came.
const isOlder = (v) => v.key.includes("-on-");

export const markFirstBetas = async (apps, versions) => {
  const releases = versions.filter((v) => !v.of && !v.hidden);
  for (const [n, release] of releases.entries()) {
    const betas = versions.filter((v) => v.of === release.key);
    if (!betas.length) continue;
    const byLook = release.betasBy === "look" || release.updates !== undefined;
    const same = async (x, y) =>
      !!x &&
      !!y &&
      (x.design === y.design || (byLook && sameDefaultLook(x, y)));
    const hidden = versions.filter((v) => v.release === release.key);
    const older = hidden.filter(isOlder);
    const earlier = releases.slice(0, n).filter((v) => !v.apart);
    const led = [...hidden.filter((v) => !isOlder(v)), release];
    const isIn = async (list, a, icon) => {
      for (const v of list) if (await same(a.icons[v.key], icon)) return true;
      return false;
    };
    for (const a of apps.values()) {
      const before = earlier.findLast((v) => a.icons[v.key]);
      const old = before ? [before, ...older] : older;
      for (const beta of betas) {
        const icon = a.icons[beta.key];
        if (!(await isIn(led, a, icon))) continue;
        if (!(await isIn(old, a, icon))) icon.began = true;
        break;
      }
    }
  }
};
