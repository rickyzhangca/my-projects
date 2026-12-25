import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { LIVE_DATA, OUT_ROOT, SITE } from "./config-paths.ts";

// The map builds the developer toolbar can switch between (src/lib/dev-registry.ts).

interface DevSource {
  id: string;
  label: string;
  detail: string;
  kind: "local" | "r2";
  base: string;
}

interface BuildMeta {
  build?: string;
  levels?: number;
}

const describe = (name: string, indexFile: string) => {
  const parts = [`out/${name}/site`];
  try {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- our own build's index; a wrong one only shows a wrong label
    const meta = JSON.parse(readFileSync(indexFile, "utf-8")) as BuildMeta;
    if (meta.levels !== undefined) {
      parts.push(`L${meta.levels}`);
    }
    if (meta.build !== undefined) {
      parts.push(meta.build.slice(0, 8));
    }
  } catch {
    // An unreadable index: its path alone.
  }
  return parts.join(" · ");
};

/** Every built map: out/<name>/site. */
const localSources = (): DevSource[] => {
  if (!existsSync(OUT_ROOT)) {
    return [];
  }
  const sources: DevSource[] = [];
  for (const entry of readdirSync(OUT_ROOT, { withFileTypes: true })) {
    const site = path.join(OUT_ROOT, entry.name, "site");
    const indexFile = path.join(site, "tiles/index.json");
    if (entry.isDirectory() && existsSync(indexFile)) {
      sources.push({
        id: `local-${entry.name}`,
        label: `Local · ${entry.name}`,
        detail: describe(entry.name, indexFile),
        kind: "local",
        base: site === SITE ? "/" : `/__dev/sites/${entry.name}/`,
      });
    }
  }
  return sources;
};

/** DEV_R2_SOURCES="Label=https://...,https://...": more hosts to choose from. */
const extraSources = (): DevSource[] =>
  (process.env.DEV_R2_SOURCES ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item, i) => {
      const eq = item.indexOf("=");
      const raw = item.slice(eq + 1).trim();
      return {
        id: `r2-extra-${i}`,
        label: eq > 0 ? item.slice(0, eq).trim() : `R2 · Extra ${i + 1}`,
        detail: raw,
        kind: "r2",
        base: raw.endsWith("/") ? raw : `${raw}/`,
      };
    });

export const devSources = (): DevSource[] => [
  ...localSources(),
  {
    id: "r2-live",
    label: "R2 · Live",
    detail: new URL(LIVE_DATA).host,
    kind: "r2",
    base: LIVE_DATA,
  },
  ...extraSources(),
];
