// Where the prerender reads and writes, the site's address, and small helpers.
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SITE_NAME } from "../../src/lib/names.ts";

export const web = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);
export const dist = path.join(web, "dist");
export const pub = path.join(web, "public");
export const cache = path.join(web, "node_modules", ".cache", "og");
export const SITE = (
  process.env.SITE_URL ?? "https://macos-icon-history.rickyzhang.me"
).replace(/\/$/, "");
export const NAME = SITE_NAME;

export const exists = (p) =>
  access(p).then(
    () => true,
    () => false
  );
/** The file behind an image's address, which ends in a version ("?v=..."). */
export const imageFile = (address) => path.join(pub, address.split("?")[0]);
export const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
export const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

export const write = async (rel, html) => {
  const file = path.join(dist, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
};

export const home = `${SITE}/`;
export const website = {
  "@type": "WebSite",
  "@id": `${home}#website`,
  name: NAME,
  url: home,
};
