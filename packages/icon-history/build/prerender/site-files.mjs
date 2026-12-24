// The response headers, sitemap, robots.txt, PNG favicons and web manifest.
import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { dist, esc, NAME, pub, SITE } from "./paths.mjs";

/** Writes them, the sitemap listing the pages in `sitemap`. */
export async function writeSiteFiles(sitemap) {
  await copyFile(
    new URL("_headers", import.meta.url),
    path.join(dist, "_headers")
  );
  const today = new Date().toISOString().slice(0, 10);
  await writeFile(
    path.join(dist, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      sitemap
        .map(
          ({ url, images }) =>
            `  <url><loc>${url}</loc><lastmod>${today}</lastmod>${images.map((i) => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join("")}</url>`
        )
        .join("\n") +
      `\n</urlset>\n`
  );
  await writeFile(
    path.join(dist, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`
  );

  const svg = await readFile(path.join(pub, "favicon.svg"));
  await sharp(svg, { density: 384 })
    .resize(32, 32)
    .png()
    .toFile(path.join(dist, "favicon-32.png"));
  // Touch icons sit on an opaque plate: iOS fills transparency with black.
  for (const [file, px] of [
    ["apple-touch-icon.png", 180],
    ["icon-192.png", 192],
    ["icon-512.png", 512],
  ])
    await sharp(svg, { density: 1024 })
      .resize(px, px)
      .flatten({ background: "#ffffff" })
      .png()
      .toFile(path.join(dist, file));
  await writeFile(
    path.join(dist, "site.webmanifest"),
    JSON.stringify({
      name: NAME,
      short_name: "Icon History",
      start_url: "/",
      display: "standalone",
      background_color: "#f4f5f8",
      theme_color: "#f4f5f8",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    })
  );
}
