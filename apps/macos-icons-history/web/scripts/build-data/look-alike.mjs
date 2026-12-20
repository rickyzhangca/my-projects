// Whether two icons look the same. Compared on 64 px renders of the thumbnails: re-exports at
// another size or with a slightly different encoder still count as the same; a small edit (Mail
// 10.1 dropping the "1.0" from its stamp) does not, thanks to the per-block check.
import path from "node:path";

import sharp from "sharp";

import { pub } from "./paths.mjs";

const FP = 64,
  BLOCK = 8;
const fingerprints = new Map();
const fingerprint = (thumb) => {
  if (!fingerprints.has(thumb))
    fingerprints.set(
      thumb,
      sharp(path.join(pub, thumb))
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
export const looksSame = async (x, y) => {
  const images = [[x.thumb, y.thumb]];
  const xv = Object.keys(x.variants ?? {}).sort(),
    yv = Object.keys(y.variants ?? {}).sort();
  if (xv.join() !== yv.join()) return false;
  for (const k of xv) images.push([x.variants[k].thumb, y.variants[k].thumb]);
  for (const [p, q] of images) {
    const { mean, block } = difference(
      await fingerprint(p),
      await fingerprint(q)
    );
    if (mean >= 1.25 || block >= 5) return false;
  }
  return true;
};
