// A release's updates (27.0.1, 27.2 and their betas: `updates` in versions.json, the key of the
// release) are there for the icons they changed: an app's history shows one only where its icon has
// another default look. The rest are marked as `shipped` with it, which leaves them out (showsIn).
// An update's beta shows if the update dropped its icon again, or as the first with one it kept
// (first-betas.mjs), but not one of an app only betas have that looks as in the last beta that had it
// (Install macOS Sequoia Beta); `since` names that beta on the update's own icon (by `titleFor`).
import { sameDefaultLook } from "./look-alike.mjs";

// One design is one look, also where only a rule by hand (sameAs, designs.mjs) says it is one.
const sameLook = async (a, b) =>
  a.design === b.design || (await sameDefaultLook(a, b));

export const markUpdates = async (apps, versions, titleFor) => {
  const changed = [];
  for (const a of apps.values()) {
    // The look the last release or update left it with, and the betas' since then.
    let base, tried, last;
    const among = async (list, icon) => {
      for (const o of list) if (await sameLook(o.icon, icon)) return o;
      return undefined;
    };
    for (const v of versions) {
      if (v.hidden) continue;
      const icon = a.icons[v.key];
      const before = last;
      last = icon ?? last;
      if (!v.updates) {
        if (v.of === undefined) [base, tried] = [icon, []];
        continue;
      }
      if (!icon) continue;
      const known = base && (await sameLook(base, icon));
      const first = known ? undefined : await among(tried, icon);
      if (v.of !== undefined) {
        const kept = a.icons[v.of] && (await sameLook(a.icons[v.of], icon));
        const again =
          !base && !a.icons[v.of] && before
            ? await sameLook(before, icon)
            : false;
        if (known || first || kept || again) icon.shipped = true;
        if (!known && !first) tried.push({ icon, title: titleFor(v) });
      } else if (known) icon.shipped = true;
      else {
        if (first) icon.since = first.title;
        base = icon;
        tried = [];
      }
      if (!icon.shipped)
        changed.push(
          `${a.name} (${v.key}${icon.since ? `, since ${icon.since}` : ""})`
        );
    }
  }
  return changed;
};
