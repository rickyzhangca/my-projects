// Numbers each app's designs: every icon gets `design`, shared by the icons that look alike
// (look-alike.mjs), so the site can tell which releases changed an icon and which betas had one
// of their own (`sameAs`, by hand: app -> version -> the earlier version whose design it is). A release in
// versions.json can have a `sameAs` too, for one whose every icon is that earlier release's, only at
// another size: a small picture of a fine drawing does not look alike, so later ones are compared
// with the larger. One
// whose icons are small, but not all as before, names in `sizedAs` an earlier release with icons of
// its size, to compare them with first. An icon is checked first against the icon just before it, then against each
// earlier design (its newest icon), newest first; if none looks alike, it is a new design.
import { data } from "../config.mjs";
import { looksSame } from "./look-alike.mjs";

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
      let found = a.icons[data.sameAs[a.id]?.[v.key] ?? v.sameAs]?.design;
      const twin = a.icons[v.sizedAs];
      if (found === undefined && twin && (await looksSame(twin, icon)))
        found = twin.design;
      for (const n of candidates(designs.length, prev?.design)) {
        if (found !== undefined) break;
        if (await looksSame(designs[n], icon)) found = n;
      }
      icon.design = found ?? designs.length;
      const small = v.sameAs ?? v.sizedAs;
      const newest = designs[icon.design];
      if (!small || !newest || icon.px > newest.px) designs[icon.design] = icon;
      if (prev && icon.design !== prev.design) changes++;
      prev = icon;
    }
  }
  return changes;
}
