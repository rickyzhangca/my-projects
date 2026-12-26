// Static pages for search engines and link previews, written after `vp build` into dist:
//   dist/index.html            the home page
//   dist/<slug>/index.html     one page per app, so each has its own address, title and description,
//                              and one per release (/macos-26/), with every app that shipped in it
//   dist/404.html              what the host serves for an unknown address (not indexed)
//   dist/og/<slug>.png         1200 × 630 link-preview images: the app's icon designs in order
//   dist/sitemap.xml, dist/robots.txt, dist/_headers, the PNG favicons and
//                              dist/site.webmanifest
// Each page is the built app shell with its own <head> (title, description, canonical, Open Graph,
// Twitter, JSON-LD) and, inside #root, the page's content as plain HTML: the name, a summary and
// every release with its icon. The app replaces it once it runs; crawlers that don't run scripts
// and link previews read it as it is.
//
// Run in the site's folder. `pages` in its icon-history.config.mjs says what is the archive's own:
//   url             the address it will be served at, where SITE_URL sets no other
//   os, device      what the apps ran on ("macOS", "Mac")
//   homeAppName     what the home app is called in a picture's description
//   famous          the apps a release's link preview shows first, by bundle ID
//   eras            [from year, name] of its icons' design eras, which an app's preview samples
import path from "node:path";

import { homeTitle, releaseTitle, yearSpan } from "../src/lib/names.ts";
import { BETA_ONLY, releaseSlug } from "../src/lib/releases.ts";
import { pages, site } from "./config.mjs";
import { writeAppPage } from "./prerender/app-page.mjs";
import { writeBetaOnlyPage } from "./prerender/beta-only-page.mjs";
import { apps, historyOf, span, versions } from "./prerender/history.mjs";
import { head, page } from "./prerender/html.mjs";
import { ogImage } from "./prerender/og-image.mjs";
import { pick } from "./prerender/og-pick.mjs";
import {
  esc,
  exists,
  home,
  NAME,
  pub,
  SITE,
  website,
  write,
} from "./prerender/paths.mjs";
import { writeReleasePage } from "./prerender/release-page.mjs";
import { writeSiteFiles } from "./prerender/site-files.mjs";

// The icons are Apple's and not in git, so a build from a fresh clone (a host's Git build) has none.
if (
  !(await exists(path.join(pub, "thumbs"))) ||
  !(await exists(path.join(pub, "layers")))
) {
  console.error(
    "public/thumbs or public/layers is missing: the icons are not in git. Run `pnpm data` first, and build and deploy from a machine that has them."
  );
  process.exit(1);
}

// To the last release out, not the beta of the next.
const newest = versions.findLast((v) => v.of === undefined);
const releases = `${releaseTitle(versions[0])} (${versions[0].year}) to ${releaseTitle(newest)} (${newest.year})`;
const sitemap = [];

const sorted = [...apps].sort((a, b) => a.name.localeCompare(b.name));
for (const [i, a] of sorted.entries())
  sitemap.push(await writeAppPage(a, sorted[i - 1], sorted[i + 1]));
for (const i of versions.keys()) sitemap.push(await writeReleasePage(i));
const hasBetas = versions.some((v) => v.of !== undefined);
if (hasBetas) sitemap.push(await writeBetaOnlyPage());

// The home page: the whole archive, linked.
{
  const homeApp = apps.find((a) => a.bundleId === site.homeApp);
  const strip = (
    await pick(historyOf(homeApp).designs, 7, historyOf(homeApp).shipped)
  ).map(({ v, icon }) => ({
    thumb: icon.thumb,
    label: `${v.year}`,
  }));
  await ogImage("home.png", {
    title: NAME,
    subtitle: yearSpan(versions[0].year, versions.at(-1).year),
    strip,
  });
  const title = homeTitle(NAME, versions[0].year);
  const description = `An unofficial archive of the icons of ${apps.length} Apple apps across ${versions.length} releases, from ${releases}, extracted from the original system software.`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [{ ...website, description, inLanguage: "en" }],
  };
  const content = [
    `<main><h1>${NAME}</h1><p>${esc(description)}</p><ul>`,
    ...sorted.map((a) => {
      const h = historyOf(a);
      return `<li><a href="/${a.slug}/">${esc(a.name)}</a> (${span(h)})</li>`;
    }),
    `</ul><h2>Releases</h2><ul>`,
    hasBetas
      ? `<li><a href="/${BETA_ONLY.slug}/">${BETA_ONLY.title}</a></li>`
      : "",
    ...versions.map(
      (v) =>
        `<li><a href="/${releaseSlug(v)}/">${esc(releaseTitle(v))}</a> (${v.year})</li>`
    ),
    `</ul></main>`,
  ].join("");
  await write(
    "index.html",
    page(
      head({
        title,
        description,
        url: home,
        image: `${SITE}/og/home.png`,
        imageAlt: `${NAME}: the ${pages.homeAppName} icon through the years`,
        ld,
      }),
      content
    )
  );
  sitemap.unshift({ url: home, images: [] });
}

// What the host serves for an address that names nothing: the app, which shows the home page.
await write(
  "404.html",
  page(
    head({
      title: `Page not found, ${NAME}`,
      description: "This page is not in the archive.",
      url: home,
      image: `${SITE}/og/home.png`,
      imageAlt: NAME,
      robots: "noindex",
    }),
    `<main><h1>Page not found</h1><p><a href="/">${NAME}</a></p></main>`
  )
);

await writeSiteFiles(sitemap);

console.log(
  `prerendered ${sorted.length} app pages, ${versions.length} release pages, the home page and 404.html for ${SITE}`
);
