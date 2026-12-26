// Puts the pictures on the site, each named after its own contents: public/thumbs/3f0c2a9b7d.webp.
// Most apps keep an icon for several releases, so a picture many of them share is one file: the site
// grows with the designs, not with the releases (Cloudflare Pages' free plan takes 20,000 files).
// And as a picture that changes gets another address, browsers and the CDN can keep each for good.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";

import { picturesDir, pub } from "./paths.mjs";

const FOLDERS = ["thumbs", "mini"];

/** Copies the apps' pictures to public/, puts their addresses in place, and clears out the rest. */
export const publishImages = async (apps) => {
  const present = new Set();
  for (const folder of FOLDERS) {
    await mkdir(path.join(pub, folder), { recursive: true });
    for (const name of await readdir(path.join(pub, folder)))
      present.add(`${folder}/${name}`);
  }
  const addresses = new Map(); // a picture in work/pictures -> its address
  const used = new Set();
  const publish = async (file) => {
    if (!addresses.has(file)) {
      const hash = createHash("sha256")
        .update(await readFile(path.join(picturesDir, file)))
        .digest("hex");
      const address = `${file.split("/")[0]}/${hash.slice(0, 10)}.webp`;
      if (!present.has(address) && !used.has(address))
        await copyFile(path.join(picturesDir, file), path.join(pub, address));
      used.add(address);
      addresses.set(file, address);
    }
    return addresses.get(file);
  };
  for (const a of apps)
    for (const icon of Object.values(a.icons)) {
      icon.thumb = await publish(icon.thumb);
      icon.mini = await publish(icon.mini);
      for (const variant of Object.values(icon.variants ?? {}))
        variant.thumb = await publish(variant.thumb);
    }
  for (const old of present)
    if (!used.has(old))
      await rm(path.join(pub, old), { recursive: true, force: true });
  console.log(`${used.size} different pictures for ${addresses.size} icons`);
};
