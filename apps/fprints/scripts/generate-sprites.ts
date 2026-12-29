// Lists where the renderer's sprite sheets hold the icons that cdn.json lacks.
// The sheets stay on the CDN; only positions are written here. Run it after
// changing FPSR_ASSET_VERSION: `pnpm sprites`.
import fs from "node:fs";

import {
  FPSR_ASSET_VERSION,
  FPSR_CDN_ASSETS_BASE,
} from "../src/components/fpsr-viewer/cdn-version.ts";

interface Frame {
  a: number;
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  sw: number;
  sh: number;
}
interface RenderDb {
  atlases: { file: string; width: number; height: number }[];
  frames: Frame[];
  icons: Record<string, number>;
}
interface Manifest {
  tiers: Record<string, { renderDb: { file: string } }>;
}

// Where two kinds share a name, the first one listed wins.
const KINDS = [
  "virtual-signal",
  "item",
  "fluid",
  "quality",
  "entity",
  "tile",
  "space-location",
  "asteroid-chunk",
  "recipe",
];

const load = async (file: string): Promise<unknown> => {
  const response = await fetch(`${FPSR_CDN_ASSETS_BASE}/${file}`, {
    headers: { Origin: "https://fprints.xyz" },
  });
  if (!response.ok) {
    throw new Error(`${response.status} for ${file}`);
  }
  return await response.json();
};

const cdn = JSON.parse(fs.readFileSync("src/data/cdn.json", "utf-8")) as Record<
  string,
  string[]
>;
const known = new Set(Object.values(cdn).flat());

const manifest = (await load("manifest.json")) as Manifest;
const db = (await load(manifest.tiers["1x"].renderDb.file)) as RenderDb;

const sheets: (string | number)[][] = [];
const sheetOf = new Map<number, number>();
const icons: Record<string, number[]> = {};

for (const kind of KINDS) {
  for (const [key, frameId] of Object.entries(db.icons)) {
    const name = key.slice(kind.length + 1);
    const isWanted =
      key.startsWith(`${kind}/`) &&
      !known.has(name) &&
      !(name in icons) &&
      // Hundreds of these, and no blueprint can point at them but scrap's.
      (!name.endsWith("-recycling") || name === "scrap-recycling");
    if (isWanted) {
      const { a, x, y, w, h, ox, oy, sw, sh } = db.frames[frameId];
      if (!sheetOf.has(a)) {
        const { file, width, height } = db.atlases[a];
        sheetOf.set(a, sheets.length);
        sheets.push([file, width, height]);
      }
      icons[name] = [sheetOf.get(a) ?? 0, x, y, w, h, ox, oy, sw, sh];
    }
  }
}

fs.writeFileSync(
  "src/data/sprites.json",
  `${JSON.stringify({ version: FPSR_ASSET_VERSION, sheets, icons })}\n`
);
console.log(`${Object.keys(icons).length} icons on ${sheets.length} sheets`);
