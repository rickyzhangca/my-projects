// Whether two icons look the same. Compared on 64 px renders of the thumbnails: re-exports at
// another size or with a slightly different encoder still count as the same; a small edit (Mail
// 10.1 dropping the "1.0" from its stamp) does not, thanks to the per-block check.
import path from "node:path";

import sharp from "sharp";

import { picturesDir } from "./paths.mjs";

const FP = 64,
  BLOCK = 8;
const fingerprints = new Map();
const fingerprint = (thumb) => {
  if (!fingerprints.has(thumb))
    fingerprints.set(
      thumb,
      sharp(path.resolve(picturesDir, thumb))
        .resize(FP, FP, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .ensureAlpha()
        .raw()
        .toBuffer()
    );
  return fingerprints.get(thumb);
};
// Mean difference over the whole image, and the largest mean over any 8 × 8 block (0–255 scale).
const difference = (a, b) => {
  const n = FP / BLOCK,
    blocks = new Float64Array(n * n);
  let total = 0;
  for (let y = 0; y < FP; y++)
    for (let x = 0; x < FP; x++) {
      const i = (y * FP + x) * 4,
        aa = a[i + 3] / 255,
        ba = b[i + 3] / 255;
      let d = Math.abs(a[i + 3] - b[i + 3]);
      for (let c = 0; c < 3; c++) d += Math.abs(a[i + c] * aa - b[i + c] * ba);
      total += d;
      blocks[Math.floor(y / BLOCK) * n + Math.floor(x / BLOCK)] += d;
    }
  return {
    mean: total / (FP * FP * 4),
    block: Math.max(...blocks) / (BLOCK * BLOCK * 4),
  };
};
// The exporter leaves out an appearance that came out identical to another, but dark renders vary by
// a hair from run to run, so an app can have "dark-v1" in one build and not in the next. One that is
// missing is the look it repeats.
const REPEATS = { "dark-v1": "dark", "dark-v4": "dark" };
const lookOf = (icon, name) =>
  name === "light-v4"
    ? (icon.variants?.[name]?.thumb ?? icon.thumb)
    : (icon.variants?.[name] ?? icon.variants?.[REPEATS[name]])?.thumb;
const alike = async (p, q) => {
  if (p === q) return true; // one picture, of originals that are the same
  const { mean, block } = difference(
    await fingerprint(p),
    await fingerprint(q)
  );
  return mean < 1.25 && block < 5;
};
/**
 * Whether the icons' default appearances look the same, whatever the others do: as drawn, or with the
 * color profiles they are tagged with ignored (`untagged`), which Apple changed on the same pixels.
 */
export const sameDefaultLook = async (x, y) =>
  (await alike(x.thumb, y.thumb)) ||
  ((x.untagged ?? y.untagged) !== undefined &&
    (await alike(x.untagged ?? x.thumb, y.untagged ?? y.thumb)));
export const looksSame = async (x, y) => {
  const images = [];
  const names = new Set([
    ...Object.keys(x.variants ?? {}),
    ...Object.keys(y.variants ?? {}),
  ]);
  for (const k of names) {
    const pair = [lookOf(x, k), lookOf(y, k)];
    if (!pair[0] || !pair[1]) return false;
    images.push(pair);
  }
  for (const [p, q] of images) if (!(await alike(p, q))) return false;
  return sameDefaultLook(x, y);
};
