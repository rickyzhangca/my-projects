// Converts an extracted version's icons from PNG to lossless WebP at full native size
// (pixel-identical, including alpha), deletes the PNGs and rewrites manifest.jsonl to match.
//
// usage: node scripts/to-webp.mjs ../icons/<key> [...more dirs]
import { readdir, readFile, writeFile, unlink, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import sharp from "sharp";

sharp.concurrency(1); // one thread per image; parallelism comes from converting several at once

const exists = (p) =>
  access(p).then(
    () => true,
    () => false
  );

for (const dir of process.argv.slice(2)) {
  const manifest = path.join(dir, "manifest.jsonl");
  const records = (await readFile(manifest, "utf8"))
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  let converted = 0;
  // Convert one file; returns its new name.
  const convert = async (name, effort = 6) => {
    if (!name || !name.endsWith(".png")) return name;
    const png = path.join(dir, name);
    const webpName = name.replace(/\.png$/, ".webp");
    const webp = path.join(dir, webpName);
    if (await exists(png)) {
      await sharp(png)
        .webp({ lossless: true, exact: true, effort })
        .toFile(webp);
      // Verify the round trip before deleting the source.
      const [a, b] = await Promise.all([
        sharp(png).ensureAlpha().raw().toBuffer(),
        sharp(webp).ensureAlpha().raw().toBuffer(),
      ]);
      if (!a.equals(b)) throw new Error(`lossless check failed for ${png}`);
      await unlink(png);
      converted++;
    }
    return webpName;
  };
  // Convert several files at once: lossless WebP at effort 6 is CPU-bound and single-threaded.
  const jobs = [];
  for (const r of records) {
    jobs.push(async () => (r.icon = await convert(r.icon)));
    for (const k of Object.keys(r.variants ?? {}))
      jobs.push(async () => (r.variants[k] = await convert(r.variants[k])));
  }
  // The layers extract-layers wrote, which the manifest does not list.
  for (const f of await readdir(path.join(dir, "layers"), {
    recursive: true,
  }).catch(() => []))
    jobs.push(() => convert(path.join("layers", f), 1)); // many, and drawn again at will
  const workers = Array.from(
    { length: Math.max(1, os.availableParallelism() - 2) },
    async () => {
      while (jobs.length) await jobs.shift()();
    }
  );
  await Promise.all(workers);
  await writeFile(
    manifest,
    records.map((r) => JSON.stringify(r)).join("\n") + "\n"
  );
  console.log(
    `${dir}: ${converted} images (icons and variants) converted to lossless WebP`
  );
}
