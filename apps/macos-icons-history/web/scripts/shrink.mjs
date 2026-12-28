// Turns the PNGs of a folder into WebP just as the site's thumbnails are made (icon-history's
// build/data/pictures.mjs), for tools/untagged.py: shrunk another way, the edges would differ.
//   node scripts/shrink.mjs <dir>
import { readdir, rm } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const SIDE = 512;
const dir = path.resolve(process.argv[2]);

await Promise.all(
  (await readdir(dir))
    .filter((name) => name.endsWith(".png"))
    .map(async (name) => {
      const png = path.join(dir, name);
      await sharp(png)
        .resize(SIDE, SIDE, { fit: "inside", withoutEnlargement: true })
        .webp({ alphaQuality: 100, quality: 90 })
        .toFile(png.replace(/png$/, "webp"));
      await rm(png);
    })
);
