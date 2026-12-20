// A bundle id that appears more than once in one release was split into rows by path above. Most
// such copies are the same app installed twice (10.3 ships AppleWorks 6 once per language, 10.14
// has two Stocks.app): when a split row's icons look the same as another row's of the same id in
// the same releases, drop it, keeping the main row, else the English copy, else the shortest path.
import { looksSame } from "./look-alike.mjs";

const rank = (a) =>
  !a.id.includes(" @ ") ? 0 : /English/.test(a.path) ? 1 : 2;

/** Drops `apps`' duplicate rows in place, and aliases an app has as its own id. */
export async function dropDuplicateRows(apps) {
  const byId = new Map();
  for (const a of apps.values())
    byId.set(a.bundleId, [...(byId.get(a.bundleId) ?? []), a]);
  for (const [id, rows] of byId) {
    if (rows.length < 2) continue;
    rows.sort((x, y) => rank(x) - rank(y) || x.path.length - y.path.length);
    const kept = [];
    for (const a of rows) {
      let twin;
      for (const k of kept) {
        const shared = Object.keys(a.icons).filter((v) => v in k.icons);
        if (shared.length !== Object.keys(a.icons).length) continue;
        let same = true;
        for (const v of shared)
          if (!(await looksSame(a.icons[v], k.icons[v]))) {
            same = false;
            break;
          }
        if (same) {
          twin = k;
          break;
        }
      }
      if (twin) {
        apps.delete(a.id);
        console.log(
          `  dropped duplicate ${a.id} [${Object.keys(a.icons).join(" ")}]`
        );
      } else kept.push(a);
    }
    // A lone survivor no longer needs its path in its id.
    if (kept.length === 1 && kept[0].id !== id) {
      apps.delete(kept[0].id);
      kept[0].id = id;
      apps.set(id, kept[0]);
    }
  }
  for (const a of apps.values()) {
    if (a.aliases) a.aliases = a.aliases.filter((b) => b !== a.bundleId);
    if (!a.aliases?.length) delete a.aliases;
  }
}
