// The pictures the site shows of a release's icons, made from the originals in ../icons into
// ../work/images. They are named after their original and reused if present; delete
// ../work/images/*/<key> after re-extracting a version so none is stale.
import { access, mkdir } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { roundCorners } from "./corners.mjs";
import { iconsDir, imagesDir } from "./paths.mjs";

// The grid's, and the sidebar's: small enough that all of them load at once (a few KB each).
const SIZES = { thumbs: 512, mini: 64 };

const exists = (p) =>
  access(p).then(
    () => true,
    () => false
  );

/** A release's `thumbFor(file, record)` and `miniFor`, and how many thumbnails were `made`. */
export const picturesOf = (key) => {
  const make = async (folder, file, { square }) => {
    const name = `${folder}/${key}/${file.replace(/\.(png|webp)$/, ".webp")}`;
    const to = path.join(imagesDir, name);
    if (await exists(to)) return [name, false];
    await mkdir(path.dirname(to), { recursive: true });
    const side = SIZES[folder];
    const original = sharp(path.join(iconsDir, key, file));
    // Never enlarged: a 48 px Rhapsody or 128 px Jaguar icon stays at its native size.
    const fitted = original.resize(side, side, {
      fit: "inside",
      withoutEnlargement: true,
    });
    await (square ? await roundCorners(original, fitted, side) : fitted)
      .webp({ quality: 90, alphaQuality: 100 })
      .toFile(to);
    return [name, true];
  };
  const pictures = {
    made: 0,
    thumbFor: async (file, record) => {
      const [name, fresh] = await make("thumbs", file, record);
      if (fresh) pictures.made++;
      return name;
    },
    miniFor: async (file, record) => (await make("mini", file, record))[0],
  };
  return pictures;
};
