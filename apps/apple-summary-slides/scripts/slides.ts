// The slide images live only on Bunny Storage, which the CDN serves. This
// uploads new ones with the `bunny` CLI (logged in with `bunny login`), then
// rewrites src/data/slides.json from what the zone holds, so the two always
// agree. Every event and product also needs a thumbnail in events/ or products/.
//
//   pnpm slides                              sync slides.json from the zone
//   pnpm slides <file.webp...>               upload slides, then sync
//   pnpm slides --to events <file.webp...>   upload thumbnails, then sync
//
// Slides are named "[Event]-[Product]-[Title].webp"; thumbnails "<Name>.webp".
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { slidesFromNames } from "./slide-names.ts";

const ZONE = "apple-summary-slides-images";
const FOLDERS = ["slides", "events", "products"] as const;
type Folder = (typeof FOLDERS)[number];

const bunny = (...args: string[]) =>
  execFileSync("bunny", [...args, "--zone", ZONE], { encoding: "utf-8" });

interface Entry {
  isDirectory: boolean;
  objectName: string;
}

const isEntry = (value: unknown): value is Entry =>
  typeof value === "object" &&
  value !== null &&
  "objectName" in value &&
  typeof value.objectName === "string" &&
  "isDirectory" in value &&
  typeof value.isDirectory === "boolean";

const list = (folder: Folder): string[] => {
  const entries: unknown = JSON.parse(
    bunny("storage", "files", "list", `${folder}/`, "-o", "json")
  );
  if (!Array.isArray(entries)) {
    throw new TypeError(
      `bunny listed ${folder}/ as something other than a list`
    );
  }
  return entries
    .filter((entry) => isEntry(entry) && !entry.isDirectory)
    .map((entry: Entry) => entry.objectName);
};

const { positionals: files, values } = parseArgs({
  allowPositionals: true,
  options: { to: { default: "slides", type: "string" } },
});
const to = FOLDERS.find((folder) => folder === values.to);
if (to === undefined) {
  throw new Error(`--to must be one of ${FOLDERS.join(", ")}`);
}

if (to === "slides") {
  // Check every name before uploading any.
  slidesFromNames(
    files.map((file) => path.basename(file)),
    { strict: true }
  );
}
for (const file of files) {
  bunny("storage", "files", "upload", file, "--to", `${to}/`, "--checksum");
  console.log(`Uploaded ${to}/${path.basename(file)}`);
}

const slides = slidesFromNames(list("slides"));
writeFileSync("src/data/slides.json", `${JSON.stringify(slides, null, 2)}\n`);
console.log(`Wrote ${slides.length} slides to src/data/slides.json`);

// The CDN ignores case, so mac.webp serves /products/Mac.webp.
const missing = (folder: Folder, names: string[]) => {
  const have = new Set(list(folder).map((name) => name.toLowerCase()));
  return [...new Set(names)]
    .filter((name) => !have.has(`${name}.webp`.toLowerCase()))
    .map((name) => `${folder}/${name}.webp`);
};
const gaps = [
  ...missing(
    "events",
    slides.map((slide) => slide.event)
  ),
  ...missing(
    "products",
    slides.map((slide) => slide.product)
  ),
];
if (gaps.length > 0) {
  console.error(
    `Missing thumbnails, upload with --to:\n  ${gaps.join("\n  ")}`
  );
  process.exitCode = 1;
}
