// Puts each app in its section of the sidebar and under the app it belongs to, by the archive's own
// rules, so the site only has to list them (src/lib/tree.ts).

/** The app at the top of a kid's chain of parents, when it is in the archive. */
const topOf = (a, apps, parents) => {
  let top = apps.get(parents[a.id]);
  for (let i = 0; top && parents[top.id] && i < 4; i++)
    top = apps.get(parents[top.id]) ?? top;
  return top;
};

const mostCommon = (list) => {
  const counts = Map.groupBy(list, (x) => x);
  return [...counts].reduce((a, b) => (b[1].length > a[1].length ? b : a))[0];
};

/** Sets `group`, `groupThen`, `parent` and the icons' `group` (see src/lib/catalog.ts). */
export const placeApps = (apps, versions, { groups, groupOf, parents }) => {
  const latest = versions.findLast((v) => v.of === undefined)?.key ?? "";
  const place = (a, release) => {
    const newest = versions.findLast((v) => a.icons[v.key]);
    const name = groupOf(a, {
      latest,
      newest: a.icons[newest?.key],
      release,
    });
    const at = groups.indexOf(name);
    if (at < 0) throw new Error(`${a.id}: no section "${name}"`);
    return at;
  };
  for (const a of apps.values()) {
    const top = topOf(a, apps, parents);
    // A kid is in its parent's section.
    const then = Object.keys(a.icons).map((key) => [key, place(top ?? a, key)]);
    a.group = place(top ?? a);
    a.groupThen = mostCommon(then.map(([, group]) => group));
    for (const [key, group] of then)
      if (group !== a.groupThen) a.icons[key].group = group;
    if (top) a.parent = top.id;
  }
  for (const a of apps.values())
    for (const icon of Object.values(a.icons)) delete icon.place;
};

/** The archive's `sections`, if it has any: every group must be in one, or its apps would be nowhere. */
export const checkSections = ({ groups, sections }) => {
  const placed = sections?.flatMap((s) => s.groups).toSorted();
  if (placed && placed.join() !== groups.toSorted().join())
    throw new Error("the sidebar's sections must have every group once");
  return sections;
};
