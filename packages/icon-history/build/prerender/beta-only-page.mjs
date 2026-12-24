// The page of icons only betas had: its head, hidden content and link-preview image.
import { releaseTitle, yearSpan } from "../../src/lib/names.ts";
import {
  BETA_ONLY,
  betaOnlyIcons,
  betasTitle,
  releaseSlug,
} from "../../src/lib/releases.ts";
import { pages, site } from "../config.mjs";
import { apps, versions } from "./history.mjs";
import { head, page } from "./html.mjs";
import { ogImage } from "./og-image.mjs";
import { esc, home, NAME, SITE, website, write } from "./paths.mjs";

const item = ({ app, version }) => {
  const beta = esc(releaseTitle(version));
  const name = esc(app.name);
  return `<li><a href="/${app.slug}/"><img src="/${app.icons[version.key].thumb}" alt="${name} icon in ${beta}" width="96" height="96" loading="lazy" /> ${name}</a> (<a href="/${releaseSlug(version)}/">${beta}</a>)</li>`;
};

/** Writes it; returns its sitemap entry. */
export async function writeBetaOnlyPage() {
  const { slug, title } = BETA_ONLY;
  const pageTitle = site.betaOnlyTitle;
  if (apps.some((a) => a.slug === slug))
    throw new Error(`the page /${slug}/ would take an app's address`);
  const groups = betaOnlyIcons(apps, versions);
  const icons = groups.flatMap((g) => g.icons);
  const years = icons.map((s) => s.version.year);
  const span = yearSpan(Math.min(...years), Math.max(...years));
  const url = `${SITE}/${slug}/`;
  const description = `${icons.length} icons of Apple's ${pages.device} apps that were only in a beta or developer preview, and never in a release, ${span}.`;
  // The preview shows the home app's, oldest first.
  const strip = icons
    .filter((s) => s.app.bundleId === site.homeApp)
    .toSorted(
      (a, b) => versions.indexOf(a.version) - versions.indexOf(b.version)
    )
    .slice(-7)
    .map(({ app, version }) => ({
      thumb: app.icons[version.key].thumb,
      label: `${version.year}`,
    }));
  await ogImage(`${slug}.png`, { title, subtitle: span, strip });
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      website,
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: pageTitle,
        description,
        isPartOf: { "@id": `${home}#website` },
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: NAME, item: home },
            { "@type": "ListItem", position: 2, name: title, item: url },
          ],
        },
      },
    ],
  };
  const content = [
    `<main><h1>${esc(pageTitle)}</h1><p>${esc(description)}</p>`,
    ...groups.map(
      (g) =>
        `<h2>${esc(betasTitle(g.release))}</h2><ul>${g.icons.map(item).join("")}</ul>`
    ),
    `<nav><a href="/">All apps</a></nav></main>`,
  ].join("");
  await write(
    `${slug}/index.html`,
    page(
      head({
        title: pageTitle,
        description,
        url,
        image: `${SITE}/og/${slug}.png`,
        imageAlt: `${pages.homeAppName} icons only seen in betas`,
        ld,
      }),
      content
    )
  );
  return {
    url,
    images: icons.map(
      ({ app, version }) => `${SITE}/${app.icons[version.key].thumb}`
    ),
  };
}
