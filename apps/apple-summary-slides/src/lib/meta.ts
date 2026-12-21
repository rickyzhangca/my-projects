import type { MetaDescriptor } from "react-router";

import { CDN_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

const KEYWORDS =
  "apple, summary, slides, products, events, wwdc, tiles, cards, iphone, ipad, mac, macbook, vision, bento, wrapped, keynote, announcements, archive";

// React Router renders only the deepest route's meta, so every page repeats these.
const SHARED: MetaDescriptor[] = [
  { content: KEYWORDS, name: "keywords" },
  { content: "Ricky Zhang", name: "author" },
  { content: "index, follow, max-image-preview:large", name: "robots" },
  { content: "website", property: "og:type" },
  { content: "en_US", property: "og:locale" },
  { content: SITE_NAME, property: "og:site_name" },
  { content: `${CDN_URL}/og.webp`, property: "og:image" },
  { content: "1200", property: "og:image:width" },
  { content: "630", property: "og:image:height" },
  { content: "summary_large_image", name: "twitter:card" },
  { content: "@rickyrickyriri", name: "twitter:creator" },
];

// Title, description and canonical address of a page, for crawlers and shares.
export const pageMeta = (
  name: string | null,
  description: string,
  path: string
): MetaDescriptor[] => {
  const title = name === null ? SITE_NAME : `${name} - ${SITE_NAME}`;
  return [
    { title },
    { content: description, name: "description" },
    { content: title, property: "og:title" },
    { content: description, property: "og:description" },
    { content: `${SITE_URL}${path}`, property: "og:url" },
    { content: title, name: "twitter:title" },
    { content: description, name: "twitter:description" },
    { href: `${SITE_URL}${path}`, rel: "canonical", tagName: "link" },
    ...SHARED,
  ];
};

export const siteMeta = () => pageMeta(null, SITE_DESCRIPTION, "/");
