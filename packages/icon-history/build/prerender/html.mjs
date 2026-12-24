// Each page: the built app shell with the page's own <head> and hidden content.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { web } from "../config.mjs";
import { dist, esc, exists, json, NAME } from "./paths.mjs";

// The built shell; kept aside, as the home page is written over it (so this can be run again).
const shellCopy = path.join(web, "node_modules", ".cache", "shell.html");
let shell = await readFile(path.join(dist, "index.html"), "utf8");
const marked = (h) => h.includes("<!--seo-->") && h.includes("<!--content-->");
if (marked(shell)) {
  await mkdir(path.dirname(shellCopy), { recursive: true });
  await writeFile(shellCopy, shell);
} else if (await exists(shellCopy)) shell = await readFile(shellCopy, "utf8");
if (!marked(shell))
  throw new Error(
    "dist/index.html has no <!--seo--> or <!--content--> marker (see index.html)"
  );

export const head = ({
  title,
  description,
  url,
  image,
  imageAlt,
  ld,
  robots,
}) =>
  [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    robots
      ? `<meta name="robots" content="${robots}" />`
      : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:site_name" content="${NAME}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    ld ? `<script type="application/ld+json">${json(ld)}</script>` : "",
  ]
    .filter(Boolean)
    .join("\n    ");

// Shown until the app runs (and to crawlers that don't run it): visually hidden, as the app draws
// the same content once it starts, so it never flashes up as an unstyled page.
export const HIDDEN =
  "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
export const page = (seo, content) =>
  shell
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, seo)
    .replace("<!--content-->", `<div style="${HIDDEN}">${content}</div>`);
