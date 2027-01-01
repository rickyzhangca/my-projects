// One app's page: its head, hidden content and link-preview image.
import { appTitle, releaseNote, releaseTitle } from "../../src/lib/names.ts";
import { releaseSlug } from "../../src/lib/releases.ts";
import { pages } from "../config.mjs";
import { describe, historyOf, kept, span } from "./history.mjs";
import { head, page } from "./html.mjs";
import { ogImage } from "./og-image.mjs";
import { pick } from "./og-pick.mjs";
import { esc, home, NAME, SITE, website, write } from "./paths.mjs";

/** Writes app `a`'s page, linked to its neighbours; returns its sitemap entry. */
export async function writeAppPage(a, prev, next) {
  const h = historyOf(a);
  const url = `${SITE}/${a.slug}/`;
  const title = appTitle(a.name, h.first.year, h.last.year);
  const description = describe(a, h);
  const strip = (await pick(h.designs, 7, h.shipped)).map(({ v, icon }) => ({
    thumb: icon.thumb,
    label: `${v.year}`,
  }));
  await ogImage(`${a.slug}.png`, {
    title: a.name,
    subtitle: span(h),
    strip,
  });
  const latest = h.shipped.at(-1).icon;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      website,
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: `${a.name} icon history`,
        description,
        isPartOf: { "@id": `${home}#website` },
        primaryImageOfPage: {
          "@type": "ImageObject",
          contentUrl: `${SITE}/${latest.thumb}`,
        },
        about: {
          "@type": "SoftwareApplication",
          name: a.name,
          operatingSystem: pages.os,
          ...(a.kind ? {} : { identifier: a.bundleId }),
          author: { "@type": "Organization", name: "Apple" },
        },
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: NAME, item: home },
            { "@type": "ListItem", position: 2, name: a.name, item: url },
          ],
        },
      },
    ],
  };
  const content = [
    `<main><h1>${esc(a.name)} icon history</h1>`,
    `<p>${esc(description)}</p>`,
    a.kind
      ? ""
      : `<p>Bundle ID: ${esc([a.bundleId, ...(a.aliases ?? [])].join(", "))}</p>`,
    `<ol>`,
    ...h.shipped.map(({ v, icon }, j) => {
      const name = esc(releaseTitle(v));
      // An app's own version has no page.
      const label = `${a.versions ? name : `<a href="/${releaseSlug(v)}/">${name}</a>`} (${esc(releaseNote(v))})`;
      return !kept(h.shipped, j)
        ? `<li><img src="/${icon.thumb}" alt="${esc(`${a.name} icon in ${releaseTitle(v)}`)}" width="96" height="96" loading="lazy" /> ${label}</li>`
        : `<li>${label}: unchanged</li>`;
    }),
    `</ol>`,
    `<nav><a href="/">All apps</a>`,
    prev ? `, <a href="/${prev.slug}/">${esc(prev.name)}</a>` : "",
    next ? `, <a href="/${next.slug}/">${esc(next.name)}</a>` : "",
    `</nav></main>`,
  ].join("");
  await write(
    `${a.slug}/index.html`,
    page(
      head({
        title,
        description,
        url,
        image: `${SITE}/og/${a.slug}.png`,
        imageAlt: `${a.name} icons, ${span(h)}`,
        ld,
      }),
      content
    )
  );
  return {
    url,
    images: h.designs.map(({ icon }) => `${SITE}/${icon.thumb}`),
  };
}
