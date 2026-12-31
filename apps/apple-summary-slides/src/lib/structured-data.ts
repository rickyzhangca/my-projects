import type { MetaDescriptor } from "react-router";

import type { Slide } from "@/data/slides";

import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

const WEBSITE = {
  "@id": `${SITE_URL}/#website`,
  "@type": "WebSite",
  author: {
    "@type": "Person",
    name: "Ricky Zhang",
    url: "https://rickyzhang.me/",
  },
  description: SITE_DESCRIPTION,
  inLanguage: "en",
  name: SITE_NAME,
  url: `${SITE_URL}/`,
};

const image = (slide: Slide) => ({
  "@type": "ImageObject",
  caption: slide.alt,
  contentUrl: `${SITE_URL}${slide.imageUrl}`,
  creator: { "@type": "Organization", name: "Apple" },
  name: `${slide.event}: ${slide.title}`,
});

/** What a page of slides is, for search engines; nothing of it is drawn. */
export const pageData = (page: {
  description: string;
  name: string;
  path: string;
  slides?: Slide[];
}): MetaDescriptor => ({
  "script:ld+json": {
    "@context": "https://schema.org",
    "@graph": [
      WEBSITE,
      {
        "@type": "CollectionPage",
        description: page.description,
        ...(page.slides && { hasPart: page.slides.map(image) }),
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE["@id"] },
        name: page.name,
        url: `${SITE_URL}${page.path}`,
      },
    ],
  },
});
