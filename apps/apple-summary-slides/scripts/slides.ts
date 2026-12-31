// Rewrites src/data/slides.json from the images in public/slides, then says
// what is still missing: a thumbnail for every event and product
// ("<Name>.webp" in public/events or public/products), a description of every
// slide in src/data/alts.json and a summary of every event in
// src/data/summaries.json, both written by hand.
//
// Slides are named "[Event]-[Product]-[Title].webp".
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

import { slidesFromNames } from "./slide-names.ts";

const list = (folder: string) =>
  readdirSync(`public/${folder}`).filter((name) => !name.startsWith("."));

const written = (file: string) => {
  const text: unknown = JSON.parse(readFileSync(`src/data/${file}`, "utf-8"));
  return Object.keys(text ?? {});
};

const slides = slidesFromNames(list("slides"));
writeFileSync("src/data/slides.json", `${JSON.stringify(slides, null, 2)}\n`);
console.log(`Wrote ${slides.length} slides to src/data/slides.json`);

// Both ways round, so text or a thumbnail left behind by a rename shows up too.
const compare = (place: string, have: string[], want: string[]) => {
  const haveSet = new Set(have);
  const wantSet = new Set(want);
  return [
    ...[...wantSet]
      .filter((name) => !haveSet.has(name))
      .map((name) => `${place} is missing "${name}"`),
    ...[...haveSet]
      .filter((name) => !wantSet.has(name))
      .map((name) => `${place} has "${name}", which no slide uses`),
  ];
};

const events = slides.map((slide) => slide.event);
const problems = [
  ...compare(
    "public/events",
    list("events"),
    events.map((name) => `${name}.webp`)
  ),
  ...compare(
    "public/products",
    list("products"),
    slides.map((slide) => `${slide.product}.webp`)
  ),
  ...compare(
    "src/data/alts.json",
    written("alts.json"),
    slides.map((slide) => `${slide.event}/${slide.title}`)
  ),
  ...compare("src/data/summaries.json", written("summaries.json"), events),
];
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
