// Where the prerender reads and writes, the site's address, and small helpers.
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { pages, site, web } from "../config.mjs";

export const dist = path.join(web, "dist");
export const pub = path.join(web, "public");
export const cache = path.join(web, "node_modules", ".cache", "og");
export const SITE = (process.env.SITE_URL ?? pages.url).replace(/\/$/, "");
export const NAME = site.name;

export const exists = (p) =>
  access(p).then(
    () => true,
    () => false
  );
/** The file behind an image's address. */
export const imageFile = (address) => path.join(pub, address);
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
