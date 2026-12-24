// One app under several bundle identifiers over the years (com.apple.appstore became
// com.apple.AppStore, Disk Utility was com.apple.Disk-Utility in 10.11 only) would split into rows.
// Rows with the same name whose versions never overlap are one app: merge them, newest id first.

const paths = (a) => new Set(Object.values(a.icons).map((i) => i.path));

/** Merges `apps`' renamed rows in place, but those in `apart`; `shipped` lists the releases in order. */
export function mergeRenamedRows(apps, shipped, apart = []) {
  const order = new Map(shipped.map((v, i) => [v.key, i]));
  const span = (a) => Object.keys(a.icons).map((k) => order.get(k));
  const byName = new Map();
  // Group by any name a row has had (QuickTime 7 is "QuickTime Player" until 10.6's "QuickTime
  // Player 7"), joining groups that share a row.
  for (const a of apps.values()) {
    if (apart.includes(a.id)) continue;
    const keys = [...a.names].map((n) => `${a.kind ?? "app"}:${n}`);
    const group = new Set([a]);
    for (const k of keys) for (const b of byName.get(k) ?? []) group.add(b);
    for (const b of group)
      for (const n of b.names) byName.set(`${b.kind ?? "app"}:${n}`, group);
  }
  for (let group of new Set(byName.values())) {
    if (group.size < 2) continue;
    group = [...group];
    group.sort((a, b) => Math.max(...span(b)) - Math.max(...span(a))); // newest first
    const kept = [];
    for (const a of group) {
      // Of the rows it doesn't overlap, one that sat at the same path (10.1's Image Capture isn't
      // its extension), then the one closest in time (old QuickTime Player joins QuickTime 7, not
      // QuickTime Player X).
      const gap = (k) => Math.min(...span(k)) - Math.max(...span(a));
      const moved = (k) => Number(paths(a).isDisjointFrom(paths(k)));
      const into = kept
        .filter((k) => !Object.keys(a.icons).some((v) => v in k.icons))
        .sort(
          (x, y) => moved(x) - moved(y) || Math.abs(gap(x)) - Math.abs(gap(y))
        )[0];
      if (!into) {
        kept.push(a);
        continue;
      }
      for (const icon of Object.values(a.icons)) icon.bundleId = a.bundleId; // the id it had then
      Object.assign(into.icons, a.icons);
      into.aliases = [
        ...new Set([...(into.aliases ?? []), a.bundleId, ...(a.aliases ?? [])]),
      ];
      apps.delete(a.id);
      console.log(
        `  merged ${a.bundleId} [${Object.keys(a.icons).join(" ")}] into ${into.bundleId} (${into.name})`
      );
    }
  }
}
