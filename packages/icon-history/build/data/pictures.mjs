// The pictures the site shows of the icons, made from the originals in ../icons into
// ../work/pictures. Each is named after what is in its original, so releases that share an icon share
// its picture, and one extracted again gets another by itself: nothing here is ever stale.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { atOnce } from "./at-once.mjs";
import { roundCorners } from "./corners.mjs";
import { remember } from "./memo.mjs";
import { iconsDir, picturesDir } from "./paths.mjs";

// The grid's, and the sidebar's: small enough that all of them load at once (a few KB each).
const SIZES = { mini: 64, thumbs: 512 };
const WEBP = { alphaQuality: 100, quality: 90 };
// Raise it when a picture would come out another way from the same original (corners.mjs, say).
const RECIPE = 1;

const hashOf = (file) =>
  remember(`original ${file}`, [path.join(iconsDir, file)], async () =>
    createHash("sha256")
      .update(await readFile(path.join(iconsDir, file)))
      .digest("hex")
      .slice(0, 16)
  );

const draw = async (file, square, side, to) => {
  const original = sharp(path.join(iconsDir, file));
  // Never enlarged: a 48 px Rhapsody or 128 px Jaguar icon stays at its native size.
  const fitted = original.resize(side, side, {
    fit: "inside",
    withoutEnlargement: true,
  });
  await (square ? await roundCorners(original, fitted, side) : fitted)
    .webp(WEBP)
    .toFile(`${to}.part`);
  await rename(`${to}.part`, to); // never half a picture, should the build be stopped
};

/**
 * Makes the pictures `wanted` ([{ folder, file, square }], `file` within ../icons) that are not there
 * yet, and drops those no longer wanted. Returns `pictureOf(folder, file, square)`, a picture's name,
 * and how many were `made`.
 */
export const makePictures = async (wanted) => {
  const present = new Set();
  for (const folder of Object.keys(SIZES)) {
    await mkdir(path.join(picturesDir, folder), { recursive: true });
    for (const name of await readdir(path.join(picturesDir, folder)))
      present.add(`${folder}/${name}`);
  }
  const names = new Map();
  const drawn = new Map(); // a picture's name -> its drawing, under way or done
  const keyOf = (folder, file, square) =>
    `${folder} ${file} ${square === true}`;
  await atOnce(wanted, async ({ folder, file, square }) => {
    const shape = `${RECIPE}${square ? "r" : ""}`;
    const name = `${folder}/${await hashOf(file)}-${shape}.webp`;
    names.set(keyOf(folder, file, square), name);
    if (!present.has(name) && !drawn.has(name))
      drawn.set(
        name,
        draw(file, square, SIZES[folder], path.join(picturesDir, name))
      );
    await drawn.get(name);
  });
  const used = new Set(names.values());
  for (const old of present)
    if (!used.has(old)) await rm(path.join(picturesDir, old));
  return {
    made: drawn.size,
    pictureOf: (folder, file, square) => names.get(keyOf(folder, file, square)),
  };
};
