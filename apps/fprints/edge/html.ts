export const SITE = "https://fprints.xyz";

export const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Markdown as plain text, on one line, cut to `max` characters. */
export const plainText = (markdown: string, max: number) => {
  const text = markdown
    .replaceAll(/!\[[^\]]*\]\([^)]*\)/gu, "")
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/gu, "$1")
    .replaceAll(/[#>*_`~|-]+/gu, " ")
    .replaceAll(/\s+/gu, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

/**
 * What a page says, for crawlers. Unseen until the app replaces it with the same
 * content, so it never flashes up as an unstyled page.
 */
export const offscreen = (body: string) =>
  `<div style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">${body}</div>`;

export interface PageHead {
  title: string;
  description: string;
  url: string;
  type: "article" | "profile";
  image?: string | null;
  structuredData: object;
}

export const renderHead = (head: PageHead) => {
  const meta = (attribute: string, key: string, content: string) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;
  const image = head.image ?? "";

  return [
    `<title>${escapeHtml(head.title)}</title>`,
    meta("name", "description", head.description),
    meta("property", "og:title", head.title),
    meta("property", "og:description", head.description),
    ...(image === "" ? [] : [meta("property", "og:image", image)]),
    meta("property", "og:url", head.url),
    meta("property", "og:site_name", "Fprints"),
    meta("property", "og:type", head.type),
    meta("name", "twitter:card", "summary_large_image"),
    `<link rel="canonical" href="${head.url}" />`,
    `<script id="page-data" type="application/ld+json">${JSON.stringify(head.structuredData).replaceAll("<", String.raw`\u003c`)}</script>`,
  ].join("\n");
};
