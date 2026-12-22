// Icons keep their file names when a release is re-extracted, and browsers and the CDN keep a
// picture for a week. So each address ends in a version, "thumbs/26/x.webp?v=1a2b3c4d5e", taken from
// the contents of all of its release's pictures (one per release, so the data still packs well).
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { pub } from "./paths.mjs";

const versionOf = async (dir) => {
  const hash = createHash("sha256");
  for (const name of (await readdir(path.join(pub, dir))).sort())
    hash.update(name).update(await readFile(path.join(pub, dir, name)));
  return hash.digest("hex").slice(0, 10);
};

/** Adds the version to every image address of the apps. */
export const versionImages = async (apps) => {
  const versions = new Map(); // folder -> its version
  const versioned = async (address) => {
    const dir = path.dirname(address);
    if (!versions.has(dir)) versions.set(dir, await versionOf(dir));
    return `${address}?v=${versions.get(dir)}`;
  };
  for (const a of apps)
    for (const icon of Object.values(a.icons)) {
      icon.thumb = await versioned(icon.thumb);
      icon.mini = await versioned(icon.mini);
      for (const variant of Object.values(icon.variants ?? {}))
        variant.thumb = await versioned(variant.thumb);
    }
};
