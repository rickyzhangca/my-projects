// One release's page: its head, hidden content and link-preview image.
import { releaseNote, releaseTitle } from "../../src/lib/names.ts";
import {
  changeIn,
  releasePageTitle,
  releaseSlug,
  releaseSummary,
} from "../../src/lib/releases.ts";
import { apps, versions } from "./history.mjs";
import { head, page } from "./html.mjs";
import { ogImage } from "./og-image.mjs";
import { esc, home, NAME, SITE, website, write } from "./paths.mjs";

const NOTE = { new: "new", updated: "updated" };
const FAMOUS = [
  "com.apple.finder",
  "com.apple.Safari",
  "com.apple.mail",
  "com.apple.systempreferences",
  "com.apple.iTunes",
  "com.apple.Music",
  "com.apple.Photos",
  "com.apple.iPhoto",
  "com.apple.iCal",
  "com.apple.Preview",
  "com.apple.TextEdit",
  "com.apple.Terminal",
  "com.apple.calculator",
  "com.apple.dock",
];
const rank = (a) => {
  const i = FAMOUS.indexOf(a.bundleId);
  return i < 0 ? FAMOUS.length : i;
};

/** Writes the page of the release at `at` in `versions`, linked to its neighbours; returns its sitemap entry. */
export async function writeReleasePage(at) {
  const v = versions[at];
  const slug = releaseSlug(v);
  if (apps.some((a) => a.slug === slug))
    throw new Error(`release page /${slug}/ would take an app's address`);
  const url = `${SITE}/${slug}/`;
  const title = releasePageTitle(v);
  const shipped = apps
    .filter((a) => a.icons[v.key])
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((a) => ({
      a,
      icon: a.icons[v.key],
      change: changeIn(a, versions, at),
    }));
  const count = (c) => shipped.filter((s) => s.change === c).length;
  const summary = releaseSummary(
    shipped.length,
    count("new"),
    count("updated")
  );
  const description = `Every app icon in ${releaseTitle(v)} (${releaseNote(v)}), as Apple shipped it: ${summary}.`;
  // The preview shows the best-known apps it has, in FAMOUS's order, then any others.
  const strip = [...shipped]
    .sort((x, y) => rank(x.a) - rank(y.a))
    .slice(0, 7)
    .map(({ icon }) => ({ thumb: icon.thumb, label: "" }));
  await ogImage(`${slug}.png`, {
    title: releaseTitle(v),
    subtitle: releaseNote(v),
    strip,
  });
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      website,
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: title,
        description,
        isPartOf: { "@id": `${home}#website` },
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: NAME, item: home },
            {
              "@type": "ListItem",
              position: 2,
              name: releaseTitle(v),
              item: url,
            },
          ],
        },
      },
    ],
  };
  const prev = versions[at - 1],
    next = versions[at + 1];
  const content = [
    `<main><h1>${esc(title)}</h1><p>${esc(description)}</p><ul>`,
    ...shipped.map(
      ({ a, icon, change }) =>
        `<li><a href="/${a.slug}/"><img src="/${icon.thumb}" alt="${esc(`${a.name} icon in ${releaseTitle(v)}`)}" width="96" height="96" loading="lazy" /> ${esc(a.name)}</a>${change ? ` (${NOTE[change]})` : ""}</li>`
    ),
    `</ul><nav><a href="/">All apps</a>`,
    prev
      ? `, <a href="/${releaseSlug(prev)}/">${esc(releaseTitle(prev))}</a>`
      : "",
    next
      ? `, <a href="/${releaseSlug(next)}/">${esc(releaseTitle(next))}</a>`
      : "",
    `</nav></main>`,
  ].join("");
  await write(
    `${slug}/index.html`,
    page(
      head({
        title,
        description,
        url,
        image: `${SITE}/og/${slug}.png`,
        imageAlt: `App icons in ${releaseTitle(v)}`,
        ld,
      }),
      content
    )
  );
  return { url, images: shipped.map(({ icon }) => `${SITE}/${icon.thumb}`) };
}
