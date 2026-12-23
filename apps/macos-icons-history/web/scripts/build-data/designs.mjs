// Numbers each app's designs: every icon gets `design`, shared by the icons that look alike
// (look-alike.mjs), so the site can tell which releases changed an icon and which betas had one
// of their own. An icon is checked first against the icon just before it, then against each
// earlier design (its newest icon), newest first; if none looks alike, it is a new design.
import { looksSame } from "./look-alike.mjs";

// The same artwork, but placed a hair differently, which look-alike.mjs takes for a change:
// app -> version -> the earlier version whose design it is.
const SAME_AS = {
  "com.apple.launchpad.launcher": { "10.7-dp3": "10.7-dp1" }, // 2 px lower
};

// The designs to check a new icon against, in order: the one just before it, then the rest.
const candidates = (count, last) => {
  const rest = [];
  for (let n = count - 1; n >= 0; n--) if (n !== last) rest.push(n);
  return last === undefined ? rest : [last, ...rest];
};

export async function numberDesigns(apps, versions) {
  let changes = 0;
  for (const a of apps.values()) {
    const designs = []; // each design's newest icon, by number
    let prev;
    for (const v of versions) {
      const icon = a.icons[v.key];
      if (!icon) {
        prev = undefined;
        continue;
      }
      let found = a.icons[SAME_AS[a.id]?.[v.key]]?.design;
      for (const n of candidates(designs.length, prev?.design)) {
        if (found !== undefined) break;
        if (await looksSame(designs[n], icon)) found = n;
      }
      icon.design = found ?? designs.length;
      designs[icon.design] = icon;
      if (prev && icon.design !== prev.design) changes++;
      prev = icon;
    }
  }
  return changes;
}
