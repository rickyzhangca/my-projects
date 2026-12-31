import { events, products } from "@/data/slides";
import { SITE_URL } from "@/lib/site";

const entry = (path: string, priority: number) =>
  `<url><loc>${SITE_URL}${path}</loc><changefreq>monthly</changefreq><priority>${priority}</priority></url>`;

// Prerendered to dist/client/sitemap.xml.
export const loader = () => {
  const urls = [
    // The home page only leads here.
    entry("/all", 1),
    ...events.map((event) => entry(`/events/${event.slug}`, 0.9)),
    ...products.map((product) => entry(`/products/${product.slug}`, 0.6)),
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } }
  );
};
