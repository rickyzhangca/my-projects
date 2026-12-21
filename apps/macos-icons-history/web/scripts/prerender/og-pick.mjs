// Which of an app's designs its link-preview image shows.
import path from "node:path";

import sharp from "sharp";

import { kept } from "./history.mjs";
import { pub } from "./paths.mjs";

// Up to `n` of the designs, evenly picked, always with the first and the last.
// The design eras of the Mac's icons, by the year a release came out.
const ERAS = [
  [0, "pre-Aqua"], // Rhapsody, Server 1, the Developer Previews
  [2000, "Aqua"], // Mac OS X, photo-real
  [2014, "flat"], // Yosemite
  [2020, "Big Sur"], // the rounded square
  [2025, "glass"], // Liquid Glass
];
const eraOf = (year) => ERAS.findLast(([from]) => year >= from)[1];

// An icon as 24 × 24 pixels on the card's background, to tell how alike two designs look.
const looks = new Map();
const lookOf = async (thumb) => {
  if (!looks.has(thumb))
    looks.set(
      thumb,
      await sharp(path.join(pub, thumb))
        .resize(24, 24, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .flatten({ background: "#f4f5f8" })
        .removeAlpha()
        .raw()
        .toBuffer()
    );
  return looks.get(thumb);
};
const apart = (a, b) => {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length;
};

// Up to `n` of an app's designs, in order: all of them if they fit. Otherwise one per year (the
// labels are years), the first and the last always; every era gets a place, the rest go to the
// eras by how many designs each has, and within an era to the designs that look least like the
// ones already picked there (so near-identical neighbours don't both take a place).
export async function pick(list, n, shipped) {
  if (list.length <= n) return list;
  const last = list.length - 1;
  // How many releases each design shipped in: a year's candidate is its longest-lived design.
  const life = list.map((d) => {
    let j = shipped.findIndex((r) => r.v === d.v) + 1;
    const from = j;
    while (j < shipped.length && kept(shipped, j)) j++;
    return j - from + 1;
  });
  const byYear = new Map();
  list.forEach((d, i) => {
    const b = byYear.get(d.v.year);
    if (b === undefined || life[i] > life[b]) byYear.set(d.v.year, i);
  });
  byYear.set(list[0].v.year, 0);
  byYear.set(list[last].v.year, last);
  const candidates = [...byYear.values()].sort((a, b) => a - b);
  if (candidates.length <= n) return candidates.map((i) => list[i]);

  const eras = ERAS.map(([, era]) =>
    candidates.filter((i) => eraOf(list[i].v.year) === era)
  ).filter((e) => e.length);
  // One place each, then the rest by largest remainder, in proportion to the designs beyond one.
  const places = eras.map(() => 1);
  const spare = n - eras.length;
  const weight = eras.reduce((t, e) => t + e.length - 1, 0);
  const share = eras.map((e) =>
    weight ? (spare * (e.length - 1)) / weight : 0
  );
  eras.forEach(
    (e, k) => (places[k] += Math.min(e.length - 1, Math.floor(share[k])))
  );
  for (const k of eras
    .map((_, k) => k)
    .sort((a, b) => (share[b] % 1) - (share[a] % 1)))
    if (places.reduce((t, p) => t + p, 0) < n && places[k] < eras[k].length)
      places[k]++;

  const look = new Map();
  for (const i of candidates) look.set(i, await lookOf(list[i].icon.thumb));
  const chosen = [];
  eras.forEach((era, k) => {
    // Seeded with the app's first or last design when the era has it, else its longest-lived one.
    const mine = [
      era.includes(0)
        ? 0
        : era.includes(last)
          ? last
          : era.reduce((a, b) => (life[b] > life[a] ? b : a)),
    ];
    if (era.includes(0) && era.includes(last) && places[k] > 1) mine.push(last);
    while (mine.length < places[k]) {
      const rest = era.filter((i) => !mine.includes(i));
      const d = (i) =>
        Math.min(...mine.map((j) => apart(look.get(i), look.get(j))));
      mine.push(rest.reduce((a, b) => (d(b) > d(a) ? b : a)));
    }
    chosen.push(...mine);
  });
  return chosen.sort((a, b) => a - b).map((i) => list[i]);
}
