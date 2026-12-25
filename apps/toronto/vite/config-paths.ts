import { existsSync } from "node:fs";
import path from "node:path";

// The map's data is made in a project of its own (tiny-toronto), not in this repository. With a checkout of it at
// MAP_ROOT (by default next to this repository), dev and preview serve its built map; without one they use the live
// map's data.
export const MAP_ROOT = path.resolve(
  import.meta.dirname,
  process.env.MAP_ROOT ?? "../../../../toronto"
);
export const OUT_ROOT = path.join(MAP_ROOT, "out");
export const REGISTRY_FILE = path.join(MAP_ROOT, "data/next-registry.json");
/** The built map served under / (MAP_SITE overrides it). */
export const SITE = path.resolve(
  MAP_ROOT,
  process.env.MAP_SITE ?? "out/next/site"
);
export const LIVE_DATA = "https://tiles.rickyzhang.me/";

export const hasLocalMap = () =>
  existsSync(path.join(SITE, "tiles/index.json"));
